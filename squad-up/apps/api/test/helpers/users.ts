import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../src/prisma/prisma.service';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

let counter = 0;
export const uniqueEmail = (prefix: string) =>
  `${prefix}-${Date.now()}-${counter++}@test.squadup`;

export async function createUser(
  prisma: PrismaService,
  opts: { email: string; role?: string; name?: string },
) {
  return prisma.user.create({
    data: {
      email: opts.email.toLowerCase(),
      name: opts.name ?? 'Test User',
      role: opts.role ?? 'PLAYER',
      password: await bcrypt.hash('Passw0rd!test', 10),
      firebaseUid: `test_${opts.email}`,
    },
  });
}

// Today the guard accepts the email as the bearer token.
// After the auth fix, change ONLY this function to return a real JWT.
export const tokenFor = (app: INestApplication, user: { id: string }) =>
  app.get(JwtService).sign({ sub: user.id });