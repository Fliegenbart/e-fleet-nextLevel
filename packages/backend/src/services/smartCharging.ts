/**
 * Smart Charging Service
 * Empfiehlt optimale Ladezeiten basierend auf:
 * - Strompreisen (Day-Ahead)
 * - Netzauslastung
 * - Nutzerpraeferenzen
 */

interface ElectricityPrice {
  hour: number;
  priceEurMwh: number;
  isGreen: boolean;
}

interface ChargingRecommendation {
  recommendedStartHour: number;
  recommendedEndHour: number;
  estimatedSavingsPercent: number;
  reason: string;
  priceLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  co2Savings: number; // kg
}

// Simulierte Day-Ahead Preise (normalerweise von ENTSO-E API)
function getSimulatedPrices(date: Date): ElectricityPrice[] {
  const prices: ElectricityPrice[] = [];
  const basePrice = 80; // EUR/MWh

  for (let hour = 0; hour < 24; hour++) {
    let modifier = 0;

    // Nachtzeit guenstig (0-6 Uhr)
    if (hour >= 0 && hour < 6) {
      modifier = -30;
    }
    // Morgen-Peak (7-9 Uhr)
    else if (hour >= 7 && hour < 10) {
      modifier = 40;
    }
    // Mittagszeit mit Solar (11-14 Uhr)
    else if (hour >= 11 && hour < 15) {
      modifier = -20;
    }
    // Abend-Peak (17-21 Uhr)
    else if (hour >= 17 && hour < 21) {
      modifier = 50;
    }

    // Wochenende generell guenstiger
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      modifier -= 15;
    }

    // Random Variation
    const variation = (Math.random() - 0.5) * 20;

    prices.push({
      hour,
      priceEurMwh: Math.max(20, basePrice + modifier + variation),
      isGreen: hour >= 10 && hour < 16 // Solarstrom Mittags
    });
  }

  return prices;
}

/**
 * Findet die guenstigsten Stunden fuer eine bestimmte Ladedauer
 */
export function findCheapestChargingWindow(
  prices: ElectricityPrice[],
  durationHours: number,
  mustFinishByHour?: number
): { startHour: number; endHour: number; avgPrice: number } {
  const maxStart = mustFinishByHour
    ? Math.min(mustFinishByHour - durationHours, 24 - durationHours)
    : 24 - durationHours;

  let bestStart = 0;
  let bestAvgPrice = Infinity;

  for (let start = 0; start <= maxStart; start++) {
    let totalPrice = 0;
    for (let h = 0; h < durationHours; h++) {
      totalPrice += prices[(start + h) % 24].priceEurMwh;
    }
    const avgPrice = totalPrice / durationHours;

    if (avgPrice < bestAvgPrice) {
      bestAvgPrice = avgPrice;
      bestStart = start;
    }
  }

  return {
    startHour: bestStart,
    endHour: (bestStart + durationHours) % 24,
    avgPrice: bestAvgPrice
  };
}

/**
 * Generiert eine Ladeempfehlung fuer ein Fahrzeug
 */
export function getChargingRecommendation(
  currentSoC: number, // State of Charge in %
  targetSoC: number,
  batteryCapacityKwh: number,
  chargingPowerKw: number,
  departureHour?: number
): ChargingRecommendation {
  const today = new Date();
  const prices = getSimulatedPrices(today);

  // Benoetigte Energie und Zeit berechnen
  const neededKwh = (targetSoC - currentSoC) / 100 * batteryCapacityKwh;
  const chargingHours = Math.ceil(neededKwh / chargingPowerKw);

  // Aktuelle Stunde
  const currentHour = today.getHours();
  const currentPrice = prices[currentHour].priceEurMwh;

  // Guenstigstes Fenster finden
  const cheapest = findCheapestChargingWindow(prices, chargingHours, departureHour);

  // Vergleich mit sofortigem Laden
  let immediateAvgPrice = 0;
  for (let h = 0; h < chargingHours; h++) {
    immediateAvgPrice += prices[(currentHour + h) % 24].priceEurMwh;
  }
  immediateAvgPrice /= chargingHours;

  const savingsPercent = ((immediateAvgPrice - cheapest.avgPrice) / immediateAvgPrice) * 100;

  // CO2 Einsparung schaetzen (vereinfacht)
  const greenHours = prices.filter((p, i) =>
    i >= cheapest.startHour && i < cheapest.startHour + chargingHours && p.isGreen
  ).length;
  const co2Savings = greenHours * 0.4 * (neededKwh / chargingHours); // ~400g CO2/kWh Einsparung

  // Preis-Level bestimmen
  const avgPrice = prices.reduce((sum, p) => sum + p.priceEurMwh, 0) / 24;
  let priceLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  if (cheapest.avgPrice < avgPrice * 0.8) {
    priceLevel = 'LOW';
  } else if (cheapest.avgPrice > avgPrice * 1.2) {
    priceLevel = 'HIGH';
  } else {
    priceLevel = 'MEDIUM';
  }

  // Empfehlung formulieren
  let reason = '';
  if (savingsPercent > 20) {
    reason = `Laden zwischen ${cheapest.startHour}:00 und ${cheapest.endHour}:00 Uhr spart ${savingsPercent.toFixed(0)}% Stromkosten`;
  } else if (greenHours > chargingHours / 2) {
    reason = `Laden zur Mittagszeit nutzt mehr Solarstrom`;
  } else if (cheapest.startHour >= 22 || cheapest.startHour < 6) {
    reason = `Nachtladen ist guenstiger und schont das Stromnetz`;
  } else {
    reason = `Aktuell gute Ladezeit`;
  }

  return {
    recommendedStartHour: cheapest.startHour,
    recommendedEndHour: cheapest.endHour,
    estimatedSavingsPercent: Math.max(0, savingsPercent),
    reason,
    priceLevel,
    co2Savings: Math.round(co2Savings * 10) / 10
  };
}

/**
 * Holt simulierte Strompreise fuer die naechsten 24 Stunden
 */
export function get24HourPrices(): { hour: number; price: number; isGreen: boolean }[] {
  const prices = getSimulatedPrices(new Date());
  return prices.map(p => ({
    hour: p.hour,
    price: Math.round(p.priceEurMwh) / 10, // EUR/kWh (vereinfacht)
    isGreen: p.isGreen
  }));
}

/**
 * Berechnet Einsparungen durch Smart Charging im Monat
 */
export function calculateMonthlySavings(
  avgDailyKwh: number,
  avgPricePerKwh: number,
  smartChargingAdoptionPercent: number
): { savingsEur: number; co2SavedKg: number } {
  const daysPerMonth = 30;
  const potentialSavingsPercent = 0.15; // 15% durchschnittliche Einsparung
  const actualSavingsPercent = potentialSavingsPercent * (smartChargingAdoptionPercent / 100);

  const monthlyKwh = avgDailyKwh * daysPerMonth;
  const savingsEur = monthlyKwh * avgPricePerKwh * actualSavingsPercent;
  const co2SavedKg = monthlyKwh * 0.4 * actualSavingsPercent; // ~400g CO2/kWh

  return {
    savingsEur: Math.round(savingsEur * 100) / 100,
    co2SavedKg: Math.round(co2SavedKg * 10) / 10
  };
}
