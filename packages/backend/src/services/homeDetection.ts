import { prisma } from '../utils/prisma.js';

interface HomeDetectionResult {
  isHomeCharging: boolean;
  confidenceScore: number;
  reasons: string[];
}

interface ChargingEventInput {
  latitude?: number;
  longitude?: number;
  startedAt: Date;
  energyKwh: number;
  durationMinutes?: number;
}

interface UserWithHome {
  homeLatitude: number | null;
  homeLongitude: number | null;
}

/**
 * Berechnet die Distanz zwischen zwei Koordinaten in Kilometern (Haversine-Formel)
 */
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Erdradius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Erkennt automatisch, ob ein Ladevorgang zuhause stattgefunden hat
 */
export async function detectHomeCharging(
  event: ChargingEventInput,
  user: UserWithHome,
  vehicleId: string
): Promise<HomeDetectionResult> {
  const reasons: string[] = [];
  let score = 0;

  // 1. Standort-Check (50% Gewichtung)
  if (user.homeLatitude && user.homeLongitude && event.latitude && event.longitude) {
    const distance = calculateDistance(
      event.latitude,
      event.longitude,
      user.homeLatitude,
      user.homeLongitude
    );

    if (distance <= 0.05) { // <50m
      score += 0.5;
      reasons.push('Standort exakt an Heimadresse');
    } else if (distance <= 0.1) { // <100m
      score += 0.4;
      reasons.push('Standort nahe Heimadresse (< 100m)');
    } else if (distance <= 0.2) { // <200m
      score += 0.2;
      reasons.push('Standort im Umkreis der Heimadresse (< 200m)');
    }
  }

  // 2. Ladezeit-Check (25% Gewichtung)
  const hour = event.startedAt.getHours();
  if (hour >= 18 || hour <= 7) {
    score += 0.25;
    reasons.push('Typische Home-Charging Zeit (abends/nachts)');
  } else if (hour >= 7 && hour <= 9) {
    score += 0.15;
    reasons.push('Morgendliche Ladezeit');
  }

  // 3. Ladegeschwindigkeit-Check (15% Gewichtung)
  if (event.durationMinutes && event.durationMinutes > 0) {
    const chargingPower = event.energyKwh / (event.durationMinutes / 60);
    if (chargingPower <= 11) { // Typisch fuer Wallbox
      score += 0.15;
      reasons.push('Ladeleistung entspricht Wallbox (< 11 kW)');
    } else if (chargingPower <= 22) {
      score += 0.1;
      reasons.push('Ladeleistung bis 22 kW');
    }
  }

  // 4. Historisches Pattern (10% Gewichtung)
  if (event.latitude && event.longitude) {
    const similarEvents = await prisma.chargingEvent.count({
      where: {
        vehicleId,
        locationType: 'HOME',
        latitude: { gte: event.latitude - 0.001, lte: event.latitude + 0.001 },
        longitude: { gte: event.longitude - 0.001, lte: event.longitude + 0.001 },
      }
    });

    if (similarEvents >= 5) {
      score += 0.1;
      reasons.push('Bekannter Ladeort (>= 5 vorherige Ladevorgaenge)');
    } else if (similarEvents >= 2) {
      score += 0.05;
      reasons.push('Wiederholter Ladeort');
    }
  }

  return {
    isHomeCharging: score >= 0.6,
    confidenceScore: Math.min(score, 1.0),
    reasons
  };
}

/**
 * Prueft auf Anomalien im Ladevorgang
 */
export function detectAnomalies(
  event: ChargingEventInput,
  dailyTotal: number,
  organizationRules?: { maxDailyKwh: number; maxChargingSpeed: number }
): string[] {
  const anomalies: string[] = [];
  const rules = organizationRules || { maxDailyKwh: 100, maxChargingSpeed: 50 };

  // Zu viel Energie an einem Tag
  if (dailyTotal + event.energyKwh > rules.maxDailyKwh) {
    anomalies.push('HIGH_DAILY_CONSUMPTION');
  }

  // Unrealistisch schnelles Laden
  if (event.durationMinutes && event.durationMinutes > 0) {
    const chargingPower = event.energyKwh / (event.durationMinutes / 60);
    if (chargingPower > rules.maxChargingSpeed) {
      anomalies.push('UNREALISTIC_CHARGING_SPEED');
    }
  }

  // Sehr kurze Ladezeit fuer hohe Energie (DC-Lader als Home getarnt?)
  if (event.durationMinutes && event.durationMinutes < 30 && event.energyKwh > 30) {
    anomalies.push('FAST_CHARGE_AS_HOME');
  }

  return anomalies;
}

/**
 * Berechnet den Erstattungsbetrag
 */
export function calculateReimbursement(
  energyKwh: number,
  electricityTariff: number
): number {
  return Math.round(energyKwh * electricityTariff * 100) / 100;
}
