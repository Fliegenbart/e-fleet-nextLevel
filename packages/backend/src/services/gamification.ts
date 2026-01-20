/**
 * Gamification Service
 * Punkte, Achievements und Leaderboard fuer Fahrer
 */

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  points: number;
  category: 'CHARGING' | 'DRIVING' | 'SAVINGS' | 'ECO' | 'SOCIAL';
  requirement: {
    type: string;
    threshold: number;
  };
}

export interface UserPoints {
  total: number;
  thisMonth: number;
  breakdown: {
    homeCharging: number;
    smartCharging: number;
    ecodriving: number;
    achievements: number;
  };
}

export interface LeaderboardEntry {
  rank: number;
  oderId: string;
  firstName: string;
  lastName: string;
  points: number;
  achievements: number;
  change: number; // Positionsaenderung seit letztem Monat
}

// Definierte Achievements
export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_charge',
    name: 'Erste Ladung',
    description: 'Erster Home-Charging Vorgang erfasst',
    icon: '⚡',
    points: 50,
    category: 'CHARGING',
    requirement: { type: 'HOME_CHARGES', threshold: 1 }
  },
  {
    id: 'charge_master',
    name: 'Lade-Meister',
    description: '50 Home-Charging Vorgaenge',
    icon: '🔌',
    points: 200,
    category: 'CHARGING',
    requirement: { type: 'HOME_CHARGES', threshold: 50 }
  },
  {
    id: 'night_owl',
    name: 'Nachteule',
    description: '10 Ladevorgaenge zwischen 22-6 Uhr',
    icon: '🦉',
    points: 100,
    category: 'CHARGING',
    requirement: { type: 'NIGHT_CHARGES', threshold: 10 }
  },
  {
    id: 'solar_lover',
    name: 'Sonnenanbeter',
    description: '20 Ladevorgaenge zur Mittagszeit (11-14 Uhr)',
    icon: '☀️',
    points: 150,
    category: 'ECO',
    requirement: { type: 'SOLAR_CHARGES', threshold: 20 }
  },
  {
    id: 'money_saver',
    name: 'Sparfuchs',
    description: '100 EUR durch Smart Charging gespart',
    icon: '💰',
    points: 300,
    category: 'SAVINGS',
    requirement: { type: 'SAVINGS_EUR', threshold: 100 }
  },
  {
    id: 'green_warrior',
    name: 'Klima-Held',
    description: '100 kg CO2 eingespart',
    icon: '🌱',
    points: 250,
    category: 'ECO',
    requirement: { type: 'CO2_SAVED_KG', threshold: 100 }
  },
  {
    id: 'consistent',
    name: 'Bestaendigkeit',
    description: '30 Tage in Folge Home-Charging',
    icon: '📅',
    points: 400,
    category: 'CHARGING',
    requirement: { type: 'CONSECUTIVE_DAYS', threshold: 30 }
  },
  {
    id: 'efficiency_king',
    name: 'Effizienz-Koenig',
    description: 'Durchschnittlich unter 15 kWh/100km',
    icon: '👑',
    points: 350,
    category: 'DRIVING',
    requirement: { type: 'EFFICIENCY', threshold: 15 }
  },
  {
    id: 'megawatt',
    name: 'Megawatt-Club',
    description: '1000 kWh zuhause geladen',
    icon: '🔋',
    points: 500,
    category: 'CHARGING',
    requirement: { type: 'TOTAL_KWH', threshold: 1000 }
  },
  {
    id: 'early_adopter',
    name: 'Early Adopter',
    description: 'Einer der ersten 10 Nutzer',
    icon: '🚀',
    points: 100,
    category: 'SOCIAL',
    requirement: { type: 'USER_NUMBER', threshold: 10 }
  }
];

// Punkte-Regeln
export const POINT_RULES = {
  HOME_CHARGE: 10,           // Pro Home-Charging Vorgang
  NIGHT_CHARGE_BONUS: 5,     // Bonus fuer Nachtladen
  SOLAR_CHARGE_BONUS: 8,     // Bonus fuer Solarladen
  SMART_CHARGE_SAVINGS: 2,   // Pro EUR gespart durch Smart Charging
  CO2_SAVED: 1,              // Pro kg CO2 eingespart
  REFERRAL: 100,             // Neuen Nutzer geworben
  STREAK_DAY: 3,             // Pro Tag einer Streak
};

/**
 * Berechnet Punkte fuer einen Ladevorgang
 */
export function calculateChargingPoints(
  energyKwh: number,
  startHour: number,
  isSmartCharged: boolean,
  savingsEur: number
): { points: number; breakdown: string[] } {
  let points = 0;
  const breakdown: string[] = [];

  // Basis-Punkte
  points += POINT_RULES.HOME_CHARGE;
  breakdown.push(`Home-Charging: +${POINT_RULES.HOME_CHARGE}`);

  // Nacht-Bonus (22-6 Uhr)
  if (startHour >= 22 || startHour < 6) {
    points += POINT_RULES.NIGHT_CHARGE_BONUS;
    breakdown.push(`Nachtladen Bonus: +${POINT_RULES.NIGHT_CHARGE_BONUS}`);
  }

  // Solar-Bonus (11-14 Uhr)
  if (startHour >= 11 && startHour < 14) {
    points += POINT_RULES.SOLAR_CHARGE_BONUS;
    breakdown.push(`Solarladen Bonus: +${POINT_RULES.SOLAR_CHARGE_BONUS}`);
  }

  // Smart Charging Bonus
  if (isSmartCharged && savingsEur > 0) {
    const smartPoints = Math.round(savingsEur * POINT_RULES.SMART_CHARGE_SAVINGS);
    points += smartPoints;
    breakdown.push(`Smart Charging: +${smartPoints}`);
  }

  return { points, breakdown };
}

/**
 * Prueft welche Achievements ein Nutzer erreicht hat
 */
export function checkAchievements(userStats: {
  homeCharges: number;
  nightCharges: number;
  solarCharges: number;
  savingsEur: number;
  co2SavedKg: number;
  consecutiveDays: number;
  totalKwh: number;
  userNumber: number;
  avgEfficiency: number;
}): Achievement[] {
  const earned: Achievement[] = [];

  for (const achievement of ACHIEVEMENTS) {
    const { type, threshold } = achievement.requirement;
    let value = 0;

    switch (type) {
      case 'HOME_CHARGES': value = userStats.homeCharges; break;
      case 'NIGHT_CHARGES': value = userStats.nightCharges; break;
      case 'SOLAR_CHARGES': value = userStats.solarCharges; break;
      case 'SAVINGS_EUR': value = userStats.savingsEur; break;
      case 'CO2_SAVED_KG': value = userStats.co2SavedKg; break;
      case 'CONSECUTIVE_DAYS': value = userStats.consecutiveDays; break;
      case 'TOTAL_KWH': value = userStats.totalKwh; break;
      case 'USER_NUMBER': value = userStats.userNumber; break;
      case 'EFFICIENCY': value = threshold + 1 - userStats.avgEfficiency; break; // Invertiert
    }

    if (value >= threshold) {
      earned.push(achievement);
    }
  }

  return earned;
}

/**
 * Berechnet den Level basierend auf Gesamtpunkten
 */
export function calculateLevel(totalPoints: number): { level: number; title: string; nextLevelPoints: number; progress: number } {
  const levels = [
    { threshold: 0, title: 'Einsteiger' },
    { threshold: 100, title: 'Anfaenger' },
    { threshold: 300, title: 'Fortgeschritten' },
    { threshold: 600, title: 'Experte' },
    { threshold: 1000, title: 'Meister' },
    { threshold: 1500, title: 'Grossmeister' },
    { threshold: 2500, title: 'Legende' },
    { threshold: 4000, title: 'E-Mobility Champion' },
  ];

  let currentLevel = 0;
  let currentTitle = levels[0].title;
  let nextLevelPoints = levels[1]?.threshold || Infinity;

  for (let i = levels.length - 1; i >= 0; i--) {
    if (totalPoints >= levels[i].threshold) {
      currentLevel = i + 1;
      currentTitle = levels[i].title;
      nextLevelPoints = levels[i + 1]?.threshold || levels[i].threshold;
      break;
    }
  }

  const prevThreshold = levels[currentLevel - 1]?.threshold || 0;
  const progress = nextLevelPoints === prevThreshold
    ? 100
    : ((totalPoints - prevThreshold) / (nextLevelPoints - prevThreshold)) * 100;

  return {
    level: currentLevel,
    title: currentTitle,
    nextLevelPoints,
    progress: Math.min(100, Math.round(progress))
  };
}

/**
 * Generiert Mock-Leaderboard Daten
 */
export function generateMockLeaderboard(currentUserId: string): LeaderboardEntry[] {
  const names = [
    { firstName: 'Max', lastName: 'Mueller' },
    { firstName: 'Anna', lastName: 'Schmidt' },
    { firstName: 'Thomas', lastName: 'Weber' },
    { firstName: 'Julia', lastName: 'Fischer' },
    { firstName: 'Michael', lastName: 'Wagner' },
    { firstName: 'Sarah', lastName: 'Becker' },
    { firstName: 'Daniel', lastName: 'Hoffmann' },
    { firstName: 'Lisa', lastName: 'Koch' },
  ];

  return names.map((name, i) => ({
    rank: i + 1,
    oderId: i === 0 ? currentUserId : `user-${i}`,
    firstName: name.firstName,
    lastName: name.lastName,
    points: 1500 - (i * 150) + Math.floor(Math.random() * 50),
    achievements: 8 - i,
    change: Math.floor(Math.random() * 5) - 2
  })).sort((a, b) => b.points - a.points).map((entry, i) => ({ ...entry, rank: i + 1 }));
}
