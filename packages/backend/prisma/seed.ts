import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create demo organization
  const org = await prisma.organization.upsert({
    where: { slug: 'acme-gmbh' },
    update: {},
    create: {
      name: 'ACME GmbH',
      slug: 'acme-gmbh',
      primaryColor: '#10B981'
    }
  });

  console.log('Created organization:', org.name);

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@acme.de' },
    update: {},
    create: {
      email: 'admin@acme.de',
      password: adminPassword,
      firstName: 'Admin',
      lastName: 'User',
      role: 'ADMIN',
      organizationId: org.id
    }
  });

  console.log('Created admin user:', admin.email);

  // Create HR user
  const hrPassword = await bcrypt.hash('hr123456', 12);
  const hr = await prisma.user.upsert({
    where: { email: 'hr@acme.de' },
    update: {},
    create: {
      email: 'hr@acme.de',
      password: hrPassword,
      firstName: 'Hannah',
      lastName: 'HR',
      role: 'HR',
      organizationId: org.id
    }
  });

  console.log('Created HR user:', hr.email);

  // Create demo driver
  const driverPassword = await bcrypt.hash('driver123', 12);
  const driver = await prisma.user.upsert({
    where: { email: 'max.mueller@acme.de' },
    update: {},
    create: {
      email: 'max.mueller@acme.de',
      password: driverPassword,
      firstName: 'Max',
      lastName: 'Mueller',
      role: 'DRIVER',
      personnelNumber: 'P-001',
      homeAddress: 'Musterstr. 123, 80331 Muenchen',
      homeLatitude: 48.1351,
      homeLongitude: 11.5820,
      electricityTariff: 0.32,
      organizationId: org.id
    }
  });

  console.log('Created driver:', driver.email);

  // Create vehicle for driver
  const vehicle = await prisma.vehicle.upsert({
    where: { id: 'demo-vehicle-1' },
    update: {},
    create: {
      id: 'demo-vehicle-1',
      userId: driver.id,
      organizationId: org.id,
      make: 'TESLA',
      model: 'Model 3',
      licensePlate: 'M-EV 1234'
    }
  });

  console.log('Created vehicle:', vehicle.make, vehicle.model);

  // Create pending onboarding invite
  const invite = await prisma.onboardingInvite.upsert({
    where: { token: 'demo-invite-token' },
    update: {},
    create: {
      token: 'demo-invite-token',
      email: 'anna.schmidt@acme.de',
      firstName: 'Anna',
      lastName: 'Schmidt',
      personnelNumber: 'P-002',
      vehicleMake: 'VW',
      vehicleModel: 'ID.4',
      organizationId: org.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: hr.id
    }
  });

  console.log('Created onboarding invite for:', invite.email);

  // Create demo charging events
  const now = new Date();
  const chargingEvents = [
    {
      vehicleId: vehicle.id,
      startedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      endedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000),
      energyKwh: 42.5,
      durationMinutes: 360,
      latitude: 48.1351,
      longitude: 11.582,
      locationType: 'HOME' as const,
      autoDetected: true,
      confidenceScore: 0.95,
      reimbursementAmountEur: 13.60,
      reimbursementStatus: 'PENDING' as const,
    },
    {
      vehicleId: vehicle.id,
      startedAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
      endedAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000),
      energyKwh: 58.2,
      durationMinutes: 480,
      latitude: 48.1352,
      longitude: 11.5821,
      locationType: 'HOME' as const,
      autoDetected: true,
      confidenceScore: 0.92,
      reimbursementAmountEur: 18.62,
      reimbursementStatus: 'APPROVED' as const,
    },
    {
      vehicleId: vehicle.id,
      startedAt: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000),
      endedAt: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000),
      energyKwh: 35.0,
      durationMinutes: 240,
      latitude: 48.1350,
      longitude: 11.5819,
      locationType: 'HOME' as const,
      autoDetected: true,
      confidenceScore: 0.88,
      reimbursementAmountEur: 11.20,
      reimbursementStatus: 'PENDING' as const,
    },
    {
      vehicleId: vehicle.id,
      startedAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      endedAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000 + 0.5 * 60 * 60 * 1000),
      energyKwh: 65.0,
      durationMinutes: 30,
      latitude: 48.2000,
      longitude: 11.6000,
      locationType: 'HOME' as const,
      autoDetected: true,
      confidenceScore: 0.65,
      anomalyFlags: 'FAST_CHARGE_AS_HOME',
      reimbursementAmountEur: 20.80,
      reimbursementStatus: 'PENDING' as const,
    },
  ];

  for (const event of chargingEvents) {
    await prisma.chargingEvent.create({ data: event });
  }

  console.log('Created', chargingEvents.length, 'demo charging events');

  console.log('\nSeed completed!');
  console.log('\nDemo accounts:');
  console.log('  Admin: admin@acme.de / admin123');
  console.log('  HR: hr@acme.de / hr123456');
  console.log('  Driver: max.mueller@acme.de / driver123');
  console.log('\nOnboarding test link: /start/demo-invite-token');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
