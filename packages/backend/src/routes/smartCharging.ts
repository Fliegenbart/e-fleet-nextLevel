import { Router, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import {
  getChargingRecommendation,
  get24HourPrices,
  calculateMonthlySavings
} from '../services/smartCharging.js';

export const smartChargingRouter = Router();

// GET /api/v1/smart-charging/recommendation - Ladeempfehlung fuer aktuelles Fahrzeug
smartChargingRouter.get('/recommendation', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { vehicleId, currentSoC, targetSoC, departureHour } = req.query;

    // Fahrzeug-Daten (mit Defaults)
    const batteryCapacityKwh = 75; // kWh (typisch fuer E-Auto)
    const chargingPowerKw = 11; // kW (typische Wallbox)

    const recommendation = getChargingRecommendation(
      Number(currentSoC) || 30,
      Number(targetSoC) || 80,
      batteryCapacityKwh,
      chargingPowerKw,
      departureHour ? Number(departureHour) : undefined
    );

    res.json({
      success: true,
      data: recommendation
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/smart-charging/prices - Strompreise der naechsten 24h
smartChargingRouter.get('/prices', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const prices = get24HourPrices();
    const currentHour = new Date().getHours();

    res.json({
      success: true,
      data: {
        currentHour,
        prices,
        cheapestHours: prices
          .map((p, i) => ({ ...p, index: i }))
          .sort((a, b) => a.price - b.price)
          .slice(0, 6)
          .map(p => p.hour),
        greenHours: prices.filter(p => p.isGreen).map(p => p.hour)
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/smart-charging/savings - Einsparungen durch Smart Charging
smartChargingRouter.get('/savings', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    // Durchschnittlicher taeglicher Verbrauch der Flotte
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const chargingStats = await prisma.chargingEvent.aggregate({
      where: {
        vehicle: { organizationId: orgId },
        locationType: 'HOME',
        startedAt: { gte: thirtyDaysAgo }
      },
      _sum: { energyKwh: true },
      _count: true
    });

    const totalKwh = chargingStats._sum.energyKwh || 0;
    const avgDailyKwh = totalKwh / 30;

    // Annahme: 60% der Fahrer nutzen Smart Charging
    const smartChargingAdoption = 60;
    const avgPricePerKwh = 0.32;

    const savings = calculateMonthlySavings(avgDailyKwh, avgPricePerKwh, smartChargingAdoption);

    res.json({
      success: true,
      data: {
        monthlyStats: {
          totalKwh,
          avgDailyKwh: Math.round(avgDailyKwh * 10) / 10,
          chargingEvents: chargingStats._count
        },
        smartChargingAdoption,
        potentialSavings: savings,
        tips: [
          'Laden Sie bevorzugt zwischen 22:00 und 06:00 Uhr',
          'Nutzen Sie die Mittagszeit (11-14 Uhr) fuer Solarstrom',
          'Vermeiden Sie Laden waehrend der Spitzenzeiten (17-21 Uhr)',
          'Planen Sie Ihre Abfahrtszeit im Voraus'
        ]
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/smart-charging/schedule - Optimaler Ladeplan fuer die Woche
smartChargingRouter.get('/schedule', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const weekSchedule = [];
    const days = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

    for (let d = 0; d < 7; d++) {
      const date = new Date();
      date.setDate(date.getDate() + d);
      const dayOfWeek = date.getDay();

      weekSchedule.push({
        date: date.toISOString().split('T')[0],
        dayName: days[dayOfWeek],
        recommendedWindows: [
          { start: '23:00', end: '06:00', savings: 'Hoch', reason: 'Nachttarif' },
          { start: '11:00', end: '14:00', savings: 'Mittel', reason: 'Solarstrom' }
        ],
        avoidWindows: [
          { start: '07:00', end: '09:00', reason: 'Morgen-Spitze' },
          { start: '17:00', end: '20:00', reason: 'Abend-Spitze' }
        ]
      });
    }

    res.json({
      success: true,
      data: weekSchedule
    });
  } catch (error) {
    next(error);
  }
});
