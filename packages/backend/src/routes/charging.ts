import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma.js';
import { createError } from '../middleware/errorHandler.js';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth.js';
import { detectHomeCharging, detectAnomalies, calculateReimbursement } from '../services/homeDetection.js';
import { generateDATEVExport, getExportPreview } from '../services/datevExport.js';

export const chargingRouter = Router();

const createChargingEventSchema = z.object({
  vehicleId: z.string(),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime().optional(),
  energyKwh: z.number().positive(),
  durationMinutes: z.number().int().positive().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locationName: z.string().optional()
});

const approveRejectSchema = z.object({
  eventIds: z.array(z.string()),
  reason: z.string().optional()
});

// POST /api/v1/charging/events - Neuen Ladevorgang erfassen (z.B. von Enode Webhook)
chargingRouter.post('/events', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = createChargingEventSchema.parse(req.body);

    // Pruefe ob Fahrzeug existiert und zum User gehoert
    const vehicle = await prisma.vehicle.findFirst({
      where: {
        id: data.vehicleId,
        user: { organizationId: req.user!.organizationId }
      },
      include: { user: true }
    });

    if (!vehicle) {
      throw createError('Vehicle not found', 404, 'VEHICLE_NOT_FOUND');
    }

    // Home-Detection
    const eventInput = {
      latitude: data.latitude,
      longitude: data.longitude,
      startedAt: new Date(data.startedAt),
      energyKwh: data.energyKwh,
      durationMinutes: data.durationMinutes
    };

    const homeDetection = await detectHomeCharging(eventInput, vehicle.user, vehicle.id);

    // Tages-Summe fuer Anomalie-Check
    const startOfDay = new Date(data.startedAt);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(data.startedAt);
    endOfDay.setHours(23, 59, 59, 999);

    const dailyEvents = await prisma.chargingEvent.aggregate({
      where: {
        vehicleId: vehicle.id,
        startedAt: { gte: startOfDay, lte: endOfDay }
      },
      _sum: { energyKwh: true }
    });

    const anomalies = detectAnomalies(eventInput, dailyEvents._sum.energyKwh || 0);

    // Erstattungsbetrag berechnen
    const reimbursementAmount = homeDetection.isHomeCharging && vehicle.user.electricityTariff
      ? calculateReimbursement(data.energyKwh, vehicle.user.electricityTariff)
      : null;

    // Event erstellen
    const event = await prisma.chargingEvent.create({
      data: {
        vehicleId: vehicle.id,
        startedAt: new Date(data.startedAt),
        endedAt: data.endedAt ? new Date(data.endedAt) : null,
        energyKwh: data.energyKwh,
        durationMinutes: data.durationMinutes,
        latitude: data.latitude,
        longitude: data.longitude,
        locationName: data.locationName,
        locationType: homeDetection.isHomeCharging ? 'HOME' : 'UNKNOWN',
        autoDetected: true,
        confidenceScore: homeDetection.confidenceScore,
        anomalyFlags: anomalies.length > 0 ? anomalies.join(',') : null,
        estimatedCostEur: reimbursementAmount,
        reimbursementAmountEur: reimbursementAmount,
        reimbursementStatus: anomalies.length > 0 ? 'PENDING' : (homeDetection.isHomeCharging ? 'APPROVED' : 'PENDING')
      }
    });

    res.status(201).json({
      success: true,
      data: {
        event,
        homeDetection,
        anomalies
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/charging/events - Ladevorgaenge abrufen
chargingRouter.get('/events', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { status, locationType, startDate, endDate } = req.query;

    const where: any = {
      vehicle: { organizationId: req.user!.organizationId }
    };

    if (status) where.reimbursementStatus = status;
    if (locationType) where.locationType = locationType;
    if (startDate) where.startedAt = { ...where.startedAt, gte: new Date(startDate as string) };
    if (endDate) where.startedAt = { ...where.startedAt, lte: new Date(endDate as string) };

    const events = await prisma.chargingEvent.findMany({
      where,
      include: {
        vehicle: {
          include: {
            user: {
              select: { firstName: true, lastName: true, email: true, personnelNumber: true }
            }
          }
        }
      },
      orderBy: { startedAt: 'desc' },
      take: 100
    });

    res.json({
      success: true,
      data: events
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/charging/pending - Offene Erstattungen (mit Anomalien)
chargingRouter.get('/pending', authenticate, requireRole('ADMIN', 'HR', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const events = await prisma.chargingEvent.findMany({
      where: {
        vehicle: { organizationId: req.user!.organizationId },
        reimbursementStatus: 'PENDING',
        locationType: 'HOME'
      },
      include: {
        vehicle: {
          include: {
            user: {
              select: { firstName: true, lastName: true, email: true, personnelNumber: true, homeAddress: true }
            }
          }
        }
      },
      orderBy: { startedAt: 'desc' }
    });

    // Trenne nach mit/ohne Anomalien
    const withAnomalies = events.filter(e => e.anomalyFlags && e.anomalyFlags.length > 0);
    const withoutAnomalies = events.filter(e => !e.anomalyFlags || e.anomalyFlags.length === 0);

    res.json({
      success: true,
      data: {
        withAnomalies,
        withoutAnomalies,
        stats: {
          totalPending: events.length,
          withAnomalies: withAnomalies.length,
          totalAmount: events.reduce((sum, e) => sum + (e.reimbursementAmountEur || 0), 0)
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/charging/approve - Erstattungen freigeben
chargingRouter.post('/approve', authenticate, requireRole('ADMIN', 'HR', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { eventIds } = approveRejectSchema.parse(req.body);

    const result = await prisma.chargingEvent.updateMany({
      where: {
        id: { in: eventIds },
        vehicle: { organizationId: req.user!.organizationId },
        reimbursementStatus: 'PENDING'
      },
      data: {
        reimbursementStatus: 'APPROVED',
        processedAt: new Date()
      }
    });

    res.json({
      success: true,
      data: { approvedCount: result.count }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/charging/reject - Erstattungen ablehnen
chargingRouter.post('/reject', authenticate, requireRole('ADMIN', 'HR', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { eventIds, reason } = approveRejectSchema.parse(req.body);

    const result = await prisma.chargingEvent.updateMany({
      where: {
        id: { in: eventIds },
        vehicle: { organizationId: req.user!.organizationId },
        reimbursementStatus: 'PENDING'
      },
      data: {
        reimbursementStatus: 'REJECTED',
        processedAt: new Date()
      }
    });

    res.json({
      success: true,
      data: { rejectedCount: result.count }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/charging/export/preview - Vorschau des Exports
chargingRouter.get('/export/preview', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { month, year } = req.query;

    const periodStart = new Date(Number(year) || new Date().getFullYear(), Number(month) || new Date().getMonth(), 1);
    const periodEnd = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0, 23, 59, 59);

    const preview = await getExportPreview(req.user!.organizationId, periodStart, periodEnd);

    res.json({
      success: true,
      data: {
        ...preview,
        periodStart,
        periodEnd
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/charging/export/generate - DATEV Export generieren
chargingRouter.post('/export/generate', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { month, year } = req.body;

    const periodStart = new Date(Number(year) || new Date().getFullYear(), Number(month) || new Date().getMonth(), 1);
    const periodEnd = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0, 23, 59, 59);

    // Default DATEV Config (sollte spaeter konfigurierbar sein)
    const config = {
      beraterNummer: '12345',
      mandantenNummer: '67890',
      lohnartHomeCharging: '1234',
      buchungstext: 'Home-Charging Erstattung'
    };

    const { csv, summary } = await generateDATEVExport(
      req.user!.organizationId,
      periodStart,
      periodEnd,
      config
    );

    if (summary.eventCount === 0) {
      return res.json({
        success: true,
        data: {
          message: 'Keine Erstattungen fuer diesen Zeitraum',
          summary
        }
      });
    }

    // Erstelle Export-Batch
    const batch = await prisma.exportBatch.create({
      data: {
        organizationId: req.user!.organizationId,
        format: 'DATEV_ASCII',
        periodStart,
        periodEnd,
        totalAmount: summary.totalAmount,
        eventCount: summary.eventCount,
        exportedAt: new Date()
      }
    });

    // Markiere Events als exportiert
    await prisma.chargingEvent.updateMany({
      where: { id: { in: summary.eventIds } },
      data: {
        exportBatchId: batch.id,
        reimbursementStatus: 'EXPORTED'
      }
    });

    res.json({
      success: true,
      data: {
        batch,
        csv,
        summary
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/charging/export/history - Export-Historie
chargingRouter.get('/export/history', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const batches = await prisma.exportBatch.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 20
    });

    res.json({
      success: true,
      data: batches
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/charging/stats - Dashboard-Statistiken
chargingRouter.get('/stats', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    // Aktueller Monat
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      totalThisMonth,
      homeChargingThisMonth,
      pendingApproval,
      totalReimbursed
    ] = await Promise.all([
      prisma.chargingEvent.aggregate({
        where: {
          vehicle: { organizationId: orgId },
          startedAt: { gte: startOfMonth }
        },
        _sum: { energyKwh: true },
        _count: true
      }),
      prisma.chargingEvent.aggregate({
        where: {
          vehicle: { organizationId: orgId },
          locationType: 'HOME',
          startedAt: { gte: startOfMonth }
        },
        _sum: { energyKwh: true, reimbursementAmountEur: true },
        _count: true
      }),
      prisma.chargingEvent.count({
        where: {
          vehicle: { organizationId: orgId },
          reimbursementStatus: 'PENDING',
          locationType: 'HOME'
        }
      }),
      prisma.chargingEvent.aggregate({
        where: {
          vehicle: { organizationId: orgId },
          reimbursementStatus: { in: ['APPROVED', 'EXPORTED'] }
        },
        _sum: { reimbursementAmountEur: true }
      })
    ]);

    res.json({
      success: true,
      data: {
        thisMonth: {
          totalEvents: totalThisMonth._count,
          totalKwh: totalThisMonth._sum.energyKwh || 0,
          homeChargingEvents: homeChargingThisMonth._count,
          homeChargingKwh: homeChargingThisMonth._sum.energyKwh || 0,
          homeChargingAmount: homeChargingThisMonth._sum.reimbursementAmountEur || 0
        },
        pendingApproval,
        totalReimbursedAllTime: totalReimbursed._sum.reimbursementAmountEur || 0
      }
    });
  } catch (error) {
    next(error);
  }
});
