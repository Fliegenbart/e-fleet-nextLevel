import { Router, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth.js';

export const poolVehiclesRouter = Router();

// GET /api/v1/pool-vehicles - Alle Pool-Fahrzeuge der Organisation
poolVehiclesRouter.get('/', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    const poolVehicles = await prisma.poolVehicle.findMany({
      where: { vehicle: { organizationId: orgId } },
      include: {
        vehicle: {
          select: {
            id: true,
            make: true,
            model: true,
            licensePlate: true
          }
        },
        bookings: {
          where: {
            endTime: { gte: new Date() },
            status: { in: ['PENDING', 'CONFIRMED', 'ACTIVE'] }
          },
          orderBy: { startTime: 'asc' },
          take: 5
        }
      }
    });

    res.json({
      success: true,
      data: poolVehicles.map(pv => ({
        ...pv,
        nextBooking: pv.bookings[0] || null,
        upcomingBookingsCount: pv.bookings.length
      }))
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/pool-vehicles/:id - Einzelnes Pool-Fahrzeug mit Buchungen
poolVehiclesRouter.get('/:id', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const orgId = req.user!.organizationId;

    const poolVehicle = await prisma.poolVehicle.findFirst({
      where: { id, vehicle: { organizationId: orgId } },
      include: {
        vehicle: true,
        bookings: {
          where: { endTime: { gte: new Date() } },
          orderBy: { startTime: 'asc' },
          include: {
            poolVehicle: false
          }
        }
      }
    });

    if (!poolVehicle) {
      return res.status(404).json({ success: false, error: 'Pool-Fahrzeug nicht gefunden' });
    }

    // Nutzer-Namen zu Buchungen hinzufuegen
    const bookingsWithUsers = await Promise.all(
      poolVehicle.bookings.map(async (booking) => {
        const user = await prisma.user.findUnique({
          where: { id: booking.userId },
          select: { firstName: true, lastName: true }
        });
        return {
          ...booking,
          userName: user ? `${user.firstName} ${user.lastName}` : 'Unbekannt'
        };
      })
    );

    res.json({
      success: true,
      data: {
        ...poolVehicle,
        bookings: bookingsWithUsers
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/pool-vehicles - Neues Pool-Fahrzeug anlegen (Fleet Manager)
poolVehiclesRouter.post('/', authenticate, requireRole('ADMIN', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { vehicleId, name, location, minBookingHours, maxBookingHours } = req.body;
    const orgId = req.user!.organizationId;

    // Pruefen ob Fahrzeug existiert und zur Organisation gehoert
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, organizationId: orgId }
    });

    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Fahrzeug nicht gefunden' });
    }

    // Pruefen ob schon Pool-Fahrzeug
    const existing = await prisma.poolVehicle.findUnique({
      where: { vehicleId }
    });

    if (existing) {
      return res.status(400).json({ success: false, error: 'Fahrzeug ist bereits ein Pool-Fahrzeug' });
    }

    const poolVehicle = await prisma.poolVehicle.create({
      data: {
        vehicleId,
        name: name || `Pool ${vehicle.make} ${vehicle.model}`,
        location: location || 'Hauptstandort',
        minBookingHours: minBookingHours || 1,
        maxBookingHours: maxBookingHours || 24
      },
      include: { vehicle: true }
    });

    res.status(201).json({
      success: true,
      data: poolVehicle
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/v1/pool-vehicles/:id - Pool-Fahrzeug entfernen
poolVehiclesRouter.delete('/:id', authenticate, requireRole('ADMIN', 'FLEET_MANAGER'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const orgId = req.user!.organizationId;

    const poolVehicle = await prisma.poolVehicle.findFirst({
      where: { id, vehicle: { organizationId: orgId } }
    });

    if (!poolVehicle) {
      return res.status(404).json({ success: false, error: 'Pool-Fahrzeug nicht gefunden' });
    }

    // Aktive Buchungen pruefen
    const activeBookings = await prisma.poolBooking.count({
      where: {
        poolVehicleId: id,
        status: { in: ['CONFIRMED', 'ACTIVE'] },
        endTime: { gte: new Date() }
      }
    });

    if (activeBookings > 0) {
      return res.status(400).json({
        success: false,
        error: `Kann nicht geloescht werden: ${activeBookings} aktive Buchungen vorhanden`
      });
    }

    await prisma.poolVehicle.delete({ where: { id } });

    res.json({ success: true, message: 'Pool-Fahrzeug entfernt' });
  } catch (error) {
    next(error);
  }
});

// ============================================
// BUCHUNGEN
// ============================================

// GET /api/v1/pool-vehicles/bookings/my - Eigene Buchungen
poolVehiclesRouter.get('/bookings/my', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    const bookings = await prisma.poolBooking.findMany({
      where: { userId },
      include: {
        poolVehicle: {
          include: {
            vehicle: {
              select: { make: true, model: true, licensePlate: true }
            }
          }
        }
      },
      orderBy: { startTime: 'desc' }
    });

    res.json({
      success: true,
      data: {
        upcoming: bookings.filter(b => new Date(b.startTime) > new Date() && b.status !== 'CANCELLED'),
        active: bookings.filter(b => b.status === 'ACTIVE'),
        past: bookings.filter(b => new Date(b.endTime) < new Date() || b.status === 'COMPLETED')
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/pool-vehicles/:id/book - Buchung erstellen
poolVehiclesRouter.post('/:id/book', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const poolVehicleId = req.params.id as string;
    const userId = req.user!.id;
    const orgId = req.user!.organizationId;
    const { startTime, endTime, purpose } = req.body;

    // Pool-Fahrzeug pruefen
    const poolVehicle = await prisma.poolVehicle.findFirst({
      where: { id: poolVehicleId, vehicle: { organizationId: orgId } }
    });

    if (!poolVehicle) {
      return res.status(404).json({ success: false, error: 'Pool-Fahrzeug nicht gefunden' });
    }

    if (!poolVehicle.isAvailable) {
      return res.status(400).json({ success: false, error: 'Fahrzeug ist derzeit nicht verfuegbar' });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    const durationHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);

    // Buchungsdauer pruefen
    if (durationHours < poolVehicle.minBookingHours) {
      return res.status(400).json({
        success: false,
        error: `Mindestbuchungsdauer: ${poolVehicle.minBookingHours} Stunden`
      });
    }

    if (durationHours > poolVehicle.maxBookingHours) {
      return res.status(400).json({
        success: false,
        error: `Maximale Buchungsdauer: ${poolVehicle.maxBookingHours} Stunden`
      });
    }

    // Ueberschneidungen pruefen
    const conflicting = await prisma.poolBooking.findFirst({
      where: {
        poolVehicleId,
        status: { in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
        OR: [
          { startTime: { lt: end }, endTime: { gt: start } }
        ]
      }
    });

    if (conflicting) {
      return res.status(400).json({
        success: false,
        error: 'Zeitraum bereits gebucht'
      });
    }

    const booking = await prisma.poolBooking.create({
      data: {
        poolVehicleId,
        userId,
        startTime: start,
        endTime: end,
        purpose,
        status: 'CONFIRMED'
      },
      include: {
        poolVehicle: {
          include: {
            vehicle: { select: { make: true, model: true, licensePlate: true } }
          }
        }
      }
    });

    res.status(201).json({
      success: true,
      data: booking
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/v1/pool-vehicles/bookings/:bookingId/cancel - Buchung stornieren
poolVehiclesRouter.patch('/bookings/:bookingId/cancel', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const bookingId = req.params.bookingId as string;
    const userId = req.user!.id;

    const booking = await prisma.poolBooking.findUnique({
      where: { id: bookingId }
    });

    if (!booking) {
      return res.status(404).json({ success: false, error: 'Buchung nicht gefunden' });
    }

    // Nur eigene Buchungen oder Admins
    if (booking.userId !== userId && !['ADMIN', 'FLEET_MANAGER'].includes(req.user!.role)) {
      return res.status(403).json({ success: false, error: 'Keine Berechtigung' });
    }

    if (booking.status === 'ACTIVE') {
      return res.status(400).json({ success: false, error: 'Aktive Buchung kann nicht storniert werden' });
    }

    if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
      return res.status(400).json({ success: false, error: 'Buchung bereits abgeschlossen oder storniert' });
    }

    const updated = await prisma.poolBooking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' }
    });

    res.json({
      success: true,
      data: updated
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/v1/pool-vehicles/bookings/:bookingId/start - Buchung starten
poolVehiclesRouter.patch('/bookings/:bookingId/start', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const bookingId = req.params.bookingId as string;
    const userId = req.user!.id;
    const { startMileage, startSoC } = req.body;

    const booking = await prisma.poolBooking.findUnique({
      where: { id: bookingId }
    });

    if (!booking || booking.userId !== userId) {
      return res.status(404).json({ success: false, error: 'Buchung nicht gefunden' });
    }

    if (booking.status !== 'CONFIRMED') {
      return res.status(400).json({ success: false, error: 'Buchung kann nicht gestartet werden' });
    }

    const updated = await prisma.poolBooking.update({
      where: { id: bookingId },
      data: {
        status: 'ACTIVE',
        startMileage,
        startSoC
      }
    });

    res.json({
      success: true,
      data: updated
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/v1/pool-vehicles/bookings/:bookingId/end - Buchung beenden
poolVehiclesRouter.patch('/bookings/:bookingId/end', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const bookingId = req.params.bookingId as string;
    const userId = req.user!.id;
    const { endMileage, endSoC } = req.body;

    const booking = await prisma.poolBooking.findUnique({
      where: { id: bookingId }
    });

    if (!booking || booking.userId !== userId) {
      return res.status(404).json({ success: false, error: 'Buchung nicht gefunden' });
    }

    if (booking.status !== 'ACTIVE') {
      return res.status(400).json({ success: false, error: 'Buchung ist nicht aktiv' });
    }

    const updated = await prisma.poolBooking.update({
      where: { id: bookingId },
      data: {
        status: 'COMPLETED',
        endMileage,
        endSoC
      }
    });

    res.json({
      success: true,
      data: updated,
      summary: {
        distanceKm: (endMileage && booking.startMileage) ? endMileage - booking.startMileage : null,
        energyUsedPercent: (booking.startSoC && endSoC) ? booking.startSoC - endSoC : null
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/pool-vehicles/bookings/calendar - Kalenderansicht
poolVehiclesRouter.get('/bookings/calendar', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const { start, end } = req.query;

    const startDate = start ? new Date(start as string) : new Date();
    const endDate = end ? new Date(end as string) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const bookings = await prisma.poolBooking.findMany({
      where: {
        poolVehicle: { vehicle: { organizationId: orgId } },
        startTime: { lte: endDate },
        endTime: { gte: startDate },
        status: { in: ['PENDING', 'CONFIRMED', 'ACTIVE'] }
      },
      include: {
        poolVehicle: {
          include: {
            vehicle: { select: { make: true, model: true, licensePlate: true } }
          }
        }
      }
    });

    // Nutzer-Namen hinzufuegen
    const bookingsWithUsers = await Promise.all(
      bookings.map(async (booking) => {
        const user = await prisma.user.findUnique({
          where: { id: booking.userId },
          select: { firstName: true, lastName: true }
        });
        return {
          id: booking.id,
          title: `${booking.poolVehicle.name} - ${user?.firstName || 'N/A'}`,
          start: booking.startTime,
          end: booking.endTime,
          status: booking.status,
          vehicleId: booking.poolVehicle.vehicleId,
          vehicleName: booking.poolVehicle.name,
          userName: user ? `${user.firstName} ${user.lastName}` : 'Unbekannt',
          purpose: booking.purpose
        };
      })
    );

    res.json({
      success: true,
      data: bookingsWithUsers
    });
  } catch (error) {
    next(error);
  }
});
