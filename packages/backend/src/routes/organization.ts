import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma.js';
import { createError } from '../middleware/errorHandler.js';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth.js';

export const organizationRouter = Router();

const updateOrgSchema = z.object({
  name: z.string().min(1).optional(),
  logoUrl: z.string().url().optional(),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional()
});

// GET /api/v1/organizations/current - Get current organization
organizationRouter.get('/current', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const org = await prisma.organization.findUnique({
      where: { id: req.user!.organizationId },
      include: {
        _count: {
          select: {
            users: true,
            vehicles: true
          }
        }
      }
    });

    if (!org) {
      throw createError('Organization not found', 404, 'ORG_NOT_FOUND');
    }

    res.json({
      success: true,
      data: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logoUrl: org.logoUrl,
        primaryColor: org.primaryColor,
        stats: {
          totalUsers: org._count.users,
          totalVehicles: org._count.vehicles
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/v1/organizations/current - Update organization (Admin only)
organizationRouter.patch('/current', authenticate, requireRole('ADMIN'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = updateOrgSchema.parse(req.body);

    const org = await prisma.organization.update({
      where: { id: req.user!.organizationId },
      data
    });

    res.json({
      success: true,
      data: org
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/organizations/current/users - List users (Admin/HR)
organizationRouter.get('/current/users', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const users = await prisma.user.findMany({
      where: { organizationId: req.user!.organizationId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        personnelNumber: true,
        createdAt: true,
        vehicles: {
          select: {
            id: true,
            make: true,
            model: true,
            licensePlate: true
          }
        }
      },
      orderBy: { lastName: 'asc' }
    });

    res.json({
      success: true,
      data: users
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/organizations/current/dashboard - Dashboard stats
organizationRouter.get('/current/dashboard', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    const [userCount, vehicleCount, pendingInvites, completedOnboardings] = await Promise.all([
      prisma.user.count({ where: { organizationId: orgId } }),
      prisma.vehicle.count({ where: { user: { organizationId: orgId } } }),
      prisma.onboardingInvite.count({
        where: {
          organizationId: orgId,
          status: { in: ['PENDING', 'CLICKED'] }
        }
      }),
      prisma.onboardingInvite.count({
        where: {
          organizationId: orgId,
          status: 'COMPLETED',
          completedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        totalUsers: userCount,
        totalVehicles: vehicleCount,
        pendingInvites,
        completedOnboardingsLast30Days: completedOnboardings
      }
    });
  } catch (error) {
    next(error);
  }
});
