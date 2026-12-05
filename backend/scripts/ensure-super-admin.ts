import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;

  // This script can change production credentials. Require an explicit,
  // deliberate opt-in in addition to the credentials.
  if (process.env.SUPER_ADMIN_BOOTSTRAP_CONFIRM !== 'true') {
    throw new Error(
      'Set SUPER_ADMIN_BOOTSTRAP_CONFIRM=true to explicitly authorize Super Admin bootstrap.',
    );
  }
  if (!email || !password) {
    throw new Error('Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD before running this script.');
  }
  if (password.length < 12) {
    throw new Error('SUPER_ADMIN_PASSWORD must be at least 12 characters.');
  }

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    // Never convert a school/staff account into a platform owner account.
    // Recovery may reset only an existing, active-or-inactive SUPER_ADMIN
    // identity that is already detached from every school.
    if (existing.role !== 'SUPER_ADMIN') {
      throw new Error(
        'The configured email already belongs to a non-Super-Admin account. No account was changed. Use the original Super Admin email.',
      );
    }
    if (existing.schoolId) {
      throw new Error(
        'The existing Super Admin account is linked to a school. No account was changed; review the account manually.',
      );
    }
    if (existing.deletedAt) {
      throw new Error(
        'The existing Super Admin account is soft-deleted. No account was changed; restore it through an audited recovery process.',
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash,
        isActive: true,
        emailVerified: true,
      },
    });
    console.log(`Existing Super Admin credentials refreshed: ${email}`);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({
      data: {
        name: 'Super Administrator',
        email,
        passwordHash,
        role: 'SUPER_ADMIN',
        schoolId: null,
        isActive: true,
        emailVerified: true,
      },
    });
    console.log(`Super Admin created: ${email}`);
  }
}

main()
  .catch((error) => {
    console.error('Failed to ensure Super Admin:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
