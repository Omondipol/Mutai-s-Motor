import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import type { D1Database } from '@cloudflare/workers-types';
import * as schema from './schema.ts';

export type MutaiDb = DrizzleD1Database<typeof schema>;

export function createDb(d1: D1Database): MutaiDb {
  return drizzle(d1, { schema });
}

export * from './schema.ts';
