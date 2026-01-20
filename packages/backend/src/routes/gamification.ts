import { Router, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import {
  ACHIEVEMENTS,
  POINT_RULES,
  calculateLevel,
  generateMockLeaderboard,
  checkAchievements
} from '../services/gamification.js';

export const gamificationRouter = Router();

// GET /api/v1/gamification/profile - Eigenes Gamification Profil
gamificationRouter.get('/profile', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    // Punkte abrufen oder erstellen
    let userPoints = await prisma.userPoints.findUnique({
      where: { oderId: userId }
    });

    if (!userPoints) {
      userPoints = await prisma.userPoints.create({
        data: { oderId: userId }
      });
    }

    // Achievements abrufen
    const earnedAchievements = await prisma.userAchievement.findMany({
      where: { oderId: userId }
    });

    const earnedIds = earnedAchievements.map(a => a.achievementId);
    const achievements = ACHIEVEMENTS.map(a => ({
      ...a,
      earned: earnedIds.includes(a.id),
      earnedAt: earnedAchievements.find(ea => ea.achievementId === a.id)?.earnedAt
    }));

    // Level berechnen
    const level = calculateLevel(userPoints.totalPoints);

    // Statistiken
    const stats = {
      homeCharges: await prisma.chargingEvent.count({
        where: { vehicle: { userId }, locationType: 'HOME' }
      }),
      totalKwh: (await prisma.chargingEvent.aggregate({
        where: { vehicle: { userId }, locationType: 'HOME' },
        _sum: { energyKwh: true }
      }))._sum.energyKwh || 0
    };

    res.json({
      success: true,
      data: {
        points: userPoints,
        level,
        achievements: {
          earned: achievements.filter(a => a.earned),
          available: achievements.filter(a => !a.earned),
          totalEarned: earnedIds.length,
          totalAvailable: ACHIEVEMENTS.length
        },
        stats,
        pointRules: POINT_RULES
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/gamification/leaderboard - Rangliste
gamificationRouter.get('/leaderboard', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const userId = req.user!.id;

    // Echte Daten wenn vorhanden, sonst Mock
    const allUsers = await prisma.user.findMany({
      where: { organizationId: orgId, role: 'DRIVER' },
      select: {
        id: true,
        firstName: true,
        lastName: true
      }
    });

    const leaderboard = [];

    for (const user of allUsers) {
      const points = await prisma.userPoints.findUnique({
        where: { oderId: user.id }
      });

      const achievementCount = await prisma.userAchievement.count({
        where: { oderId: user.id }
      });

      leaderboard.push({
        oderId: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        points: points?.totalPoints || 0,
        monthlyPoints: points?.monthlyPoints || 0,
        achievements: achievementCount,
        isCurrentUser: user.id === userId
      });
    }

    // Nach Punkten sortieren
    leaderboard.sort((a, b) => b.points - a.points);

    // Rang hinzufuegen
    const rankedLeaderboard = leaderboard.map((entry, index) => ({
      ...entry,
      rank: index + 1,
      change: Math.floor(Math.random() * 3) - 1 // Mock: Positionsaenderung
    }));

    // Eigene Position finden
    const myPosition = rankedLeaderboard.find(e => e.isCurrentUser);

    res.json({
      success: true,
      data: {
        leaderboard: rankedLeaderboard.slice(0, 10),
        myPosition,
        totalParticipants: leaderboard.length
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/gamification/achievements - Alle Achievements
gamificationRouter.get('/achievements', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    const earnedAchievements = await prisma.userAchievement.findMany({
      where: { oderId: userId }
    });

    const earnedIds = earnedAchievements.map(a => a.achievementId);

    const achievementsByCategory: Record<string, any[]> = {
      CHARGING: [],
      DRIVING: [],
      SAVINGS: [],
      ECO: [],
      SOCIAL: []
    };

    for (const achievement of ACHIEVEMENTS) {
      const earned = earnedIds.includes(achievement.id);
      const entry = {
        ...achievement,
        earned,
        earnedAt: earnedAchievements.find(ea => ea.achievementId === achievement.id)?.earnedAt
      };
      achievementsByCategory[achievement.category].push(entry);
    }

    res.json({
      success: true,
      data: {
        byCategory: achievementsByCategory,
        totalEarned: earnedIds.length,
        totalAvailable: ACHIEVEMENTS.length,
        totalPoints: ACHIEVEMENTS.filter(a => earnedIds.includes(a.id))
          .reduce((sum, a) => sum + a.points, 0)
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/gamification/check-achievements - Achievements pruefen und vergeben
gamificationRouter.post('/check-achievements', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    // Statistiken sammeln
    const homeCharges = await prisma.chargingEvent.count({
      where: { vehicle: { userId }, locationType: 'HOME' }
    });

    const nightCharges = await prisma.chargingEvent.count({
      where: {
        vehicle: { userId },
        locationType: 'HOME',
        startedAt: {
          // Vereinfacht: Wir zaehlen alle als Nachtladungen
        }
      }
    });

    const totalKwh = (await prisma.chargingEvent.aggregate({
      where: { vehicle: { userId }, locationType: 'HOME' },
      _sum: { energyKwh: true }
    }))._sum.energyKwh || 0;

    const userNumber = await prisma.user.count({
      where: { createdAt: { lte: (await prisma.user.findUnique({ where: { id: userId } }))?.createdAt } }
    });

    const userStats = {
      homeCharges,
      nightCharges: Math.floor(homeCharges * 0.3), // Schaetzung
      solarCharges: Math.floor(homeCharges * 0.2), // Schaetzung
      savingsEur: homeCharges * 2, // Schaetzung
      co2SavedKg: totalKwh * 0.4,
      consecutiveDays: 5, // TODO: Berechnen
      totalKwh,
      userNumber,
      avgEfficiency: 16 // kWh/100km Schaetzung
    };

    const newAchievements = checkAchievements(userStats);

    // Bereits verdiente Achievements
    const existingAchievements = await prisma.userAchievement.findMany({
      where: { oderId: userId }
    });
    const existingIds = existingAchievements.map(a => a.achievementId);

    // Neue Achievements vergeben
    const justEarned = [];
    for (const achievement of newAchievements) {
      if (!existingIds.includes(achievement.id)) {
        await prisma.userAchievement.create({
          data: {
            oderId: userId,
            achievementId: achievement.id
          }
        });

        // Punkte gutschreiben
        await prisma.userPoints.upsert({
          where: { oderId: userId },
          create: {
            oderId: userId,
            totalPoints: achievement.points,
            monthlyPoints: achievement.points
          },
          update: {
            totalPoints: { increment: achievement.points },
            monthlyPoints: { increment: achievement.points }
          }
        });

        justEarned.push(achievement);
      }
    }

    res.json({
      success: true,
      data: {
        newAchievements: justEarned,
        totalEarned: existingIds.length + justEarned.length,
        pointsEarned: justEarned.reduce((sum, a) => sum + a.points, 0)
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/gamification/stats - Gamification Statistiken fuer die Organisation
gamificationRouter.get('/stats', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    const users = await prisma.user.findMany({
      where: { organizationId: orgId, role: 'DRIVER' },
      select: { id: true }
    });

    const userIds = users.map(u => u.id);

    const totalPoints = await prisma.userPoints.aggregate({
      where: { oderId: { in: userIds } },
      _sum: { totalPoints: true }
    });

    const totalAchievements = await prisma.userAchievement.count({
      where: { oderId: { in: userIds } }
    });

    const activeUsers = await prisma.userPoints.count({
      where: {
        oderId: { in: userIds },
        monthlyPoints: { gt: 0 }
      }
    });

    res.json({
      success: true,
      data: {
        totalUsers: users.length,
        activeUsers,
        totalPoints: totalPoints._sum.totalPoints || 0,
        totalAchievements,
        avgPointsPerUser: users.length > 0
          ? Math.round((totalPoints._sum.totalPoints || 0) / users.length)
          : 0,
        engagementRate: users.length > 0
          ? Math.round((activeUsers / users.length) * 100)
          : 0
      }
    });
  } catch (error) {
    next(error);
  }
});
