import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma.js';
import { createError } from '../middleware/errorHandler.js';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth.js';

export const thgRouter = Router();

// Geschaetzte THG-Praemie pro Jahr (basierend auf Marktpreisen)
const THG_PREMIUM_2024 = 85; // EUR
const THG_PREMIUM_2025 = 90; // EUR (geschaetzt)
const THG_PREMIUM_2026 = 95; // EUR (geschaetzt)

function getEstimatedPremium(year: number): number {
  switch (year) {
    case 2024: return THG_PREMIUM_2024;
    case 2025: return THG_PREMIUM_2025;
    case 2026: return THG_PREMIUM_2026;
    default: return THG_PREMIUM_2025;
  }
}

// GET /api/v1/thg/overview - Uebersicht aller THG-Quotes
thgRouter.get('/overview', authenticate, requireRole('ADMIN', 'HR', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const currentYear = new Date().getFullYear();

    // Alle Fahrzeuge der Organisation
    const vehicles = await prisma.vehicle.findMany({
      where: { organizationId: orgId, isActive: true },
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        thgQuotes: {
          where: { year: currentYear }
        }
      }
    });

    // Statistiken berechnen
    const stats = {
      totalVehicles: vehicles.length,
      eligible: 0,
      submitted: 0,
      approved: 0,
      paid: 0,
      pending: 0,
      estimatedTotal: 0,
      paidTotal: 0
    };

    const vehiclesWithStatus = vehicles.map(v => {
      const quote = v.thgQuotes[0];
      const estimatedAmount = getEstimatedPremium(currentYear);

      if (!quote) {
        stats.eligible++;
        stats.estimatedTotal += estimatedAmount;
        return {
          ...v,
          thgStatus: 'ELIGIBLE' as const,
          estimatedAmount,
          actualAmount: null
        };
      }

      switch (quote.status) {
        case 'PENDING':
          stats.pending++;
          stats.estimatedTotal += estimatedAmount;
          break;
        case 'SUBMITTED':
          stats.submitted++;
          stats.estimatedTotal += estimatedAmount;
          break;
        case 'APPROVED':
          stats.approved++;
          stats.estimatedTotal += quote.actualAmount || estimatedAmount;
          break;
        case 'PAID':
          stats.paid++;
          stats.paidTotal += quote.actualAmount || 0;
          break;
      }

      return {
        ...v,
        thgStatus: quote.status,
        estimatedAmount,
        actualAmount: quote.actualAmount
      };
    });

    res.json({
      success: true,
      data: {
        year: currentYear,
        stats,
        vehicles: vehiclesWithStatus
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/thg/submit - THG-Quote fuer Fahrzeuge einreichen
thgRouter.post('/submit', authenticate, requireRole('ADMIN', 'HR', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { vehicleIds, year } = z.object({
      vehicleIds: z.array(z.string()),
      year: z.number().int().min(2024).max(2030).optional()
    }).parse(req.body);

    const targetYear = year || new Date().getFullYear();
    const orgId = req.user!.organizationId;

    // Pruefe ob Fahrzeuge zur Organisation gehoeren
    const vehicles = await prisma.vehicle.findMany({
      where: {
        id: { in: vehicleIds },
        organizationId: orgId
      }
    });

    if (vehicles.length !== vehicleIds.length) {
      throw createError('Some vehicles not found or not in your organization', 400, 'INVALID_VEHICLES');
    }

    const results = {
      submitted: [] as string[],
      alreadyExists: [] as string[],
      errors: [] as { vehicleId: string; error: string }[]
    };

    for (const vehicle of vehicles) {
      // Pruefe ob schon ein Quote existiert
      const existing = await prisma.tHGQuote.findUnique({
        where: {
          vehicleId_year: {
            vehicleId: vehicle.id,
            year: targetYear
          }
        }
      });

      if (existing) {
        results.alreadyExists.push(vehicle.id);
        continue;
      }

      // Erstelle neuen THG-Quote Antrag
      await prisma.tHGQuote.create({
        data: {
          vehicleId: vehicle.id,
          year: targetYear,
          status: 'SUBMITTED',
          estimatedAmount: getEstimatedPremium(targetYear),
          submittedAt: new Date()
        }
      });

      results.submitted.push(vehicle.id);
    }

    res.json({
      success: true,
      data: {
        ...results,
        totalSubmitted: results.submitted.length
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/thg/submit-all - Alle berechtigten Fahrzeuge einreichen
thgRouter.post('/submit-all', authenticate, requireRole('ADMIN', 'HR', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const currentYear = new Date().getFullYear();

    // Alle aktiven Fahrzeuge ohne THG-Quote fuer dieses Jahr
    const eligibleVehicles = await prisma.vehicle.findMany({
      where: {
        organizationId: orgId,
        isActive: true,
        thgQuotes: {
          none: { year: currentYear }
        }
      }
    });

    const createdQuotes = await prisma.tHGQuote.createMany({
      data: eligibleVehicles.map(v => ({
        vehicleId: v.id,
        year: currentYear,
        status: 'SUBMITTED' as const,
        estimatedAmount: getEstimatedPremium(currentYear),
        submittedAt: new Date()
      }))
    });

    res.json({
      success: true,
      data: {
        submittedCount: createdQuotes.count,
        year: currentYear
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/thg/history - Historie aller THG-Quotes
thgRouter.get('/history', authenticate, requireRole('ADMIN', 'HR', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    const quotes = await prisma.tHGQuote.findMany({
      where: {
        vehicle: { organizationId: orgId }
      },
      include: {
        vehicle: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        }
      },
      orderBy: [
        { year: 'desc' },
        { createdAt: 'desc' }
      ]
    });

    // Gruppiere nach Jahr
    const byYear: Record<number, typeof quotes> = {};
    for (const quote of quotes) {
      if (!byYear[quote.year]) byYear[quote.year] = [];
      byYear[quote.year].push(quote);
    }

    res.json({
      success: true,
      data: {
        quotes,
        byYear
      }
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/v1/thg/:id/status - Status aktualisieren (Admin)
thgRouter.patch('/:id/status', authenticate, requireRole('ADMIN'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const { status, actualAmount, rejectionReason } = z.object({
      status: z.enum(['PENDING', 'SUBMITTED', 'APPROVED', 'PAID', 'REJECTED']),
      actualAmount: z.number().optional(),
      rejectionReason: z.string().optional()
    }).parse(req.body);

    const quote = await prisma.tHGQuote.findFirst({
      where: {
        id,
        vehicle: { organizationId: req.user!.organizationId }
      }
    });

    if (!quote) {
      throw createError('THG Quote not found', 404, 'NOT_FOUND');
    }

    const updateData: any = { status };

    if (status === 'APPROVED') {
      updateData.approvedAt = new Date();
      if (actualAmount) updateData.actualAmount = actualAmount;
    } else if (status === 'PAID') {
      updateData.paidAt = new Date();
      if (actualAmount) updateData.actualAmount = actualAmount;
    } else if (status === 'REJECTED') {
      updateData.rejectedAt = new Date();
      updateData.rejectionReason = rejectionReason;
    }

    const updated = await prisma.tHGQuote.update({
      where: { id },
      data: updateData
    });

    res.json({
      success: true,
      data: updated
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/thg/stats - Statistiken
thgRouter.get('/stats', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const currentYear = new Date().getFullYear();

    const [totalVehicles, quotesThisYear, paidTotal] = await Promise.all([
      prisma.vehicle.count({
        where: { organizationId: orgId, isActive: true }
      }),
      prisma.tHGQuote.groupBy({
        by: ['status'],
        where: {
          vehicle: { organizationId: orgId },
          year: currentYear
        },
        _count: true
      }),
      prisma.tHGQuote.aggregate({
        where: {
          vehicle: { organizationId: orgId },
          status: 'PAID'
        },
        _sum: { actualAmount: true }
      })
    ]);

    const statusCounts: Record<string, number> = {};
    for (const group of quotesThisYear) {
      statusCounts[group.status] = group._count;
    }

    const submitted = (statusCounts.SUBMITTED || 0) + (statusCounts.APPROVED || 0) + (statusCounts.PAID || 0);
    const eligible = totalVehicles - submitted - (statusCounts.PENDING || 0);

    res.json({
      success: true,
      data: {
        year: currentYear,
        totalVehicles,
        eligible: Math.max(0, eligible),
        submitted: statusCounts.SUBMITTED || 0,
        approved: statusCounts.APPROVED || 0,
        paid: statusCounts.PAID || 0,
        rejected: statusCounts.REJECTED || 0,
        totalPaidAllTime: paidTotal._sum.actualAmount || 0,
        estimatedPremium: getEstimatedPremium(currentYear)
      }
    });
  } catch (error) {
    next(error);
  }
});
