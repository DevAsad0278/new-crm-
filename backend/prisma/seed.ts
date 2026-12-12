import { PrismaClient } from '@prisma/client';
import { existsSync } from 'fs';
import { join } from 'path';

/**
 * Seeds demo data (derived from the frontend fixtures in prisma/seed-data/*.json).
 * Each file in prisma/seeds/<name>.ts must `export default async function seed(prisma: PrismaClient)` and be idempotent.
 * Order matters: core first (users/orgs/roles/plans/subscriptions), then modules.
 */
const ORDER = ['core', 'hr', 'payroll', 'crm', 'recruitment', 'lms', 'equipment', 'finance', 'reception', 'staff-tasks'];

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const name of ORDER) {
      const file = join(__dirname, 'seeds', `${name}.ts`);
      if (!existsSync(file)) {
        console.log(`- skip ${name} (no seed file)`);
        continue;
      }
      const mod = await import(file);
      console.log(`> seeding ${name}`);
      await mod.default(prisma);
    }
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
