import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import {
  countAdminUsersByRole,
  createAdminAccount,
  hashPasswordPbkdf2,
} from '../src/server/admin-auth';
import { createLocalD1Handle } from '../src/server/local-d1';

function sqlQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function parseSqlOutArg(argv: string[]): string | null {
  const idx = argv.indexOf('--sql');
  if (idx === -1) return null;
  return argv[idx + 1] ? path.resolve(process.cwd(), argv[idx + 1]) : path.resolve(process.cwd(), 'create-owner.sql');
}

/**
 * CLI script to create the first Owner account for Mutai Motors Admin.
 *
 * Local dev database:
 *   npm run admin:create-owner
 *
 * Production Cloudflare D1 (generates a one-time SQL file with a PBKDF2 password hash):
 *   npx tsx scripts/create-owner.ts --sql ./create-owner.sql
 *   npx wrangler d1 execute mutai-motors-db --remote --file=./create-owner.sql
 *   rm ./create-owner.sql
 */
async function main() {
  const sqlOutPath = parseSqlOutArg(process.argv.slice(2));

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

  const cleanEmail = email.toLowerCase();
  if (name.length < 2) {
    console.error('Owner name must be at least 2 letters.');
    process.exit(1);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    console.error('Please enter a valid email address.');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters long.');
    process.exit(1);
  }

  // Production D1 SQL output mode
  if (sqlOutPath) {
    const passwordHash = await hashPasswordPbkdf2(password);
    const sql = [
      '-- One-time SQL to create the first Mutai Motors owner account in Cloudflare D1.',
      '-- Delete this file immediately after running `wrangler d1 execute`.',
      `INSERT INTO admin_users (email, password_hash, name, role)`,
      `SELECT ${sqlQuote(cleanEmail)}, ${sqlQuote(passwordHash)}, ${sqlQuote(name)}, 'owner'`,
      `WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE role = 'owner');`,
      '',
    ].join('\n');

    fs.writeFileSync(sqlOutPath, sql, { encoding: 'utf8', mode: 0o600 });
    console.log(`Wrote one-time owner SQL to ${sqlOutPath}`);
    console.log('Run this command next to create the owner in Cloudflare D1:');
    console.log(`  npx wrangler d1 execute mutai-motors-db --remote --file="${sqlOutPath}"`);
    console.log(`Then delete the temporary SQL file: rm "${sqlOutPath}"`);
    return;
  }

  // Default local SQLite mode
  const dataDir = path.resolve(process.cwd(), '.local-data');
  const dbPath = path.join(dataDir, 'mutai-motors.sqlite');
  const { db } = await createLocalD1Handle(dbPath);

  const counts = await countAdminUsersByRole(db);
  if (counts.owners >= 1) {
    console.log('An owner account already exists in the database. Nothing to change.');
    process.exit(0);
  }

  const result = await createAdminAccount(db, {
    name,
    email: cleanEmail,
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
