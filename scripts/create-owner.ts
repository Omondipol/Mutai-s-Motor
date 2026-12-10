import 'dotenv/config';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createAdminAccount, countAdminUsersByRole } from '../src/server/admin-auth';
import { createLocalD1Handle } from '../src/server/local-d1';

/**
 * CLI script to create the first Owner account for Mutai Motors Admin.
 *
 * Usage:
 *   npm run admin:create-owner
 * or with environment variables / flags:
 *   SEED_ADMIN_NAME="Joseph Mutai" SEED_ADMIN_EMAIL="joseph@mutaimotors.co.ke" SEED_ADMIN_PASSWORD="..." npm run admin:create-owner
 */
async function main() {
  const dataDir = path.resolve(process.cwd(), '.local-data');
  const dbPath = path.join(dataDir, 'mutai-motors.sqlite');
  const { db } = await createLocalD1Handle(dbPath);

  const counts = await countAdminUsersByRole(db);
  if (counts.owners >= 1) {
    console.log('An owner account already exists in the database. Nothing to change.');
    process.exit(0);
  }

  let name = (process.env.SEED_ADMIN_NAME ?? '').trim();
  let email = (process.env.SEED_ADMIN_EMAIL ?? '').trim();
  let password = process.env.SEED_ADMIN_PASSWORD ?? '';

  if (!name || !email || !password) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!name) {
        name = (await rl.question('Owner full name (e.g. Joseph Mutai): ')).trim();
      }
      if (!email) {
        email = (await rl.question('Owner email address: ')).trim();
      }
      if (!password) {
        password = (await rl.question('Password (minimum 8 characters): ')).trim();
      }
    } finally {
      rl.close();
    }
  }

  const result = await createAdminAccount(db, {
    name,
    email,
    password,
    role: 'owner',
  });

  if (!result.ok) {
    console.error(`Could not create owner account: ${result.error}`);
    process.exit(1);
  }

  console.log(`Owner account created for ${result.user.name} (${result.user.email}).`);
  console.log('You can now sign in at /admin.');
}

main().catch((err) => {
  console.error('Failed to create owner account:', err);
  process.exit(1);
});
