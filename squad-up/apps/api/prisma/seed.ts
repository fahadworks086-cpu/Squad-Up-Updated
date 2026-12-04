import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in apps/api/.env first.');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  }

  const hash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { password: hash, role: 'SUPER_ADMIN', isSuspended: false },
    create: {
      email,
      password: hash,
      name: process.env.ADMIN_NAME?.trim() || 'Super Admin',
      role: 'SUPER_ADMIN',
    },
  });
  console.log(`Super admin ready: ${email}`);

  // Development only: demo player for the "1-Tap Demo Player" button
  if (process.env.NODE_ENV !== 'production') {
    await prisma.user.upsert({
      where: { email: 'player@squadup.pk' },
      update: {},
      create: {
        email: 'player@squadup.pk',
        password: await bcrypt.hash('player123', 10),
        name: 'Daniyal Ahmed',
        role: 'PLAYER',
        position: 'PIVOT',
        jerseyNumber: 10,
        city: 'Lahore',
      },
    });
    console.log('Demo player ready (development only).');
  }
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());