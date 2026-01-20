import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { prisma } from '../utils/prisma.js';
import { generateToken } from '../utils/jwt.js';
import { createError } from '../middleware/errorHandler.js';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth.js';

export const onboardingRouter = Router();

const createInviteSchema = z.object({
  email: z.string().email(),
  phone: z.string().optional(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  personnelNumber: z.string().optional(),
  vehicleMake: z.string().optional(),
  vehicleModel: z.string().optional(),
  licensePlate: z.string().optional()
});

const completeOnboardingSchema = z.object({
  token: z.string(),
  password: z.string().min(6),
  homeAddress: z.string(),
  homeLatitude: z.number(),
  homeLongitude: z.number(),
  electricityTariff: z.number().positive(),
  vehicleMake: z.string(),
  vehicleModel: z.string(),
  licensePlate: z.string().optional(),
  enodeVehicleId: z.string().optional()
});

// POST /api/v1/onboarding/invite - Create invitation (HR)
onboardingRouter.post('/invite', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = createInviteSchema.parse(req.body);

    const existingUser = await prisma.user.findUnique({
      where: { email: data.email }
    });
    if (existingUser) {
      throw createError('User with this email already exists', 400, 'EMAIL_EXISTS');
    }

    const existingInvite = await prisma.onboardingInvite.findFirst({
      where: {
        email: data.email,
        status: { in: ['PENDING', 'CLICKED'] }
      }
    });
    if (existingInvite) {
      throw createError('Active invitation already exists for this email', 400, 'INVITE_EXISTS');
    }

    const invite = await prisma.onboardingInvite.create({
      data: {
        ...data,
        organizationId: req.user!.organizationId,
        token: uuidv4(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        createdBy: req.user!.id
      }
    });

    // TODO: Send email/SMS with invite link
    const inviteLink = `${process.env.FRONTEND_URL}/start/${invite.token}`;

    res.status(201).json({
      success: true,
      data: {
        id: invite.id,
        email: invite.email,
        firstName: invite.firstName,
        lastName: invite.lastName,
        status: invite.status,
        expiresAt: invite.expiresAt,
        inviteLink
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/onboarding/invite/bulk - Bulk import (HR)
onboardingRouter.post('/invite/bulk', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const invites = z.array(createInviteSchema).parse(req.body.invites);

    const results = {
      created: [] as string[],
      skipped: [] as { email: string; reason: string }[]
    };

    for (const inviteData of invites) {
      const existingUser = await prisma.user.findUnique({
        where: { email: inviteData.email }
      });
      if (existingUser) {
        results.skipped.push({ email: inviteData.email, reason: 'User already exists' });
        continue;
      }

      const existingInvite = await prisma.onboardingInvite.findFirst({
        where: {
          email: inviteData.email,
          status: { in: ['PENDING', 'CLICKED'] }
        }
      });
      if (existingInvite) {
        results.skipped.push({ email: inviteData.email, reason: 'Active invitation exists' });
        continue;
      }

      await prisma.onboardingInvite.create({
        data: {
          ...inviteData,
          organizationId: req.user!.organizationId,
          token: uuidv4(),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          createdBy: req.user!.id
        }
      });

      results.created.push(inviteData.email);
    }

    res.status(201).json({
      success: true,
      data: results
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/onboarding/start/:token - Validate invitation (Public)
onboardingRouter.get('/start/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.params.token as string;

    const invite = await prisma.onboardingInvite.findUnique({
      where: { token },
      include: { organization: true }
    });

    if (!invite) {
      throw createError('Invalid invitation link', 404, 'INVITE_NOT_FOUND');
    }

    if (invite.status === 'COMPLETED') {
      throw createError('This invitation has already been used', 400, 'INVITE_COMPLETED');
    }

    if (invite.status === 'EXPIRED' || invite.expiresAt < new Date()) {
      await prisma.onboardingInvite.update({
        where: { id: invite.id },
        data: { status: 'EXPIRED' }
      });
      throw createError('This invitation has expired', 400, 'INVITE_EXPIRED');
    }

    // Mark as clicked if first time
    if (invite.status === 'PENDING') {
      await prisma.onboardingInvite.update({
        where: { id: invite.id },
        data: {
          status: 'CLICKED',
          clickedAt: new Date()
        }
      });
    }

    res.json({
      success: true,
      data: {
        firstName: invite.firstName,
        lastName: invite.lastName,
        email: invite.email,
        vehicleMake: invite.vehicleMake,
        vehicleModel: invite.vehicleModel,
        organization: {
          name: invite.organization.name,
          logoUrl: invite.organization.logoUrl,
          primaryColor: invite.organization.primaryColor
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/onboarding/complete - Complete onboarding (Public)
onboardingRouter.post('/complete', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = completeOnboardingSchema.parse(req.body);

    const invite = await prisma.onboardingInvite.findUnique({
      where: { token: data.token },
      include: { organization: true }
    });

    if (!invite) {
      throw createError('Invalid invitation', 404, 'INVITE_NOT_FOUND');
    }

    if (invite.status === 'COMPLETED') {
      throw createError('Onboarding already completed', 400, 'ALREADY_COMPLETED');
    }

    if (invite.expiresAt < new Date()) {
      throw createError('Invitation expired', 400, 'INVITE_EXPIRED');
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);

    // Create user and vehicle in transaction
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: invite.email,
          password: hashedPassword,
          firstName: invite.firstName,
          lastName: invite.lastName,
          personnelNumber: invite.personnelNumber,
          organizationId: invite.organizationId,
          role: 'DRIVER',
          homeAddress: data.homeAddress,
          homeLatitude: data.homeLatitude,
          homeLongitude: data.homeLongitude,
          electricityTariff: data.electricityTariff
        }
      });

      const vehicle = await tx.vehicle.create({
        data: {
          userId: user.id,
          organizationId: invite.organizationId,
          make: data.vehicleMake,
          model: data.vehicleModel,
          licensePlate: data.licensePlate || invite.licensePlate || undefined,
          enodeVehicleId: data.enodeVehicleId
        }
      });

      await tx.onboardingInvite.update({
        where: { id: invite.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          userId: user.id
        }
      });

      return { user, vehicle };
    });

    const token = generateToken({
      userId: result.user.id,
      email: result.user.email,
      role: result.user.role,
      organizationId: result.user.organizationId
    });

    res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          role: result.user.role
        },
        vehicle: result.vehicle
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/onboarding/status - Get all invitations status (HR)
onboardingRouter.get('/status', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const invites = await prisma.onboardingInvite.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        createdAt: true,
        clickedAt: true,
        completedAt: true,
        expiresAt: true,
        vehicleMake: true
      }
    });

    const stats = {
      total: invites.length,
      pending: invites.filter(i => i.status === 'PENDING').length,
      clicked: invites.filter(i => i.status === 'CLICKED').length,
      completed: invites.filter(i => i.status === 'COMPLETED').length,
      expired: invites.filter(i => i.status === 'EXPIRED').length
    };

    res.json({
      success: true,
      data: {
        invites,
        stats
      }
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/v1/onboarding/invite/:id - Cancel invitation (HR)
onboardingRouter.delete('/invite/:id', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;

    const invite = await prisma.onboardingInvite.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId
      }
    });

    if (!invite) {
      throw createError('Invitation not found', 404, 'INVITE_NOT_FOUND');
    }

    if (invite.status === 'COMPLETED') {
      throw createError('Cannot delete completed invitation', 400, 'CANNOT_DELETE');
    }

    await prisma.onboardingInvite.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Invitation deleted'
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/onboarding/resend/:id - Resend invitation (HR)
onboardingRouter.post('/resend/:id', authenticate, requireRole('ADMIN', 'HR'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;

    const invite = await prisma.onboardingInvite.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId
      }
    });

    if (!invite) {
      throw createError('Invitation not found', 404, 'INVITE_NOT_FOUND');
    }

    if (invite.status === 'COMPLETED') {
      throw createError('Cannot resend completed invitation', 400, 'ALREADY_COMPLETED');
    }

    // Generate new token and extend expiry
    const updatedInvite = await prisma.onboardingInvite.update({
      where: { id },
      data: {
        token: uuidv4(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'PENDING'
      }
    });

    // TODO: Resend email/SMS
    const inviteLink = `${process.env.FRONTEND_URL}/start/${updatedInvite.token}`;

    res.json({
      success: true,
      data: {
        id: updatedInvite.id,
        inviteLink,
        expiresAt: updatedInvite.expiresAt
      }
    });
  } catch (error) {
    next(error);
  }
});
