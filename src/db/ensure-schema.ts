import type { D1Database } from '@cloudflare/workers-types';

const CORE_SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS cars (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    slug text NOT NULL,
    make text NOT NULL,
    model text NOT NULL,
    year integer NOT NULL,
    price integer NOT NULL,
    previous_price integer,
    mileage_km integer NOT NULL,
    fuel text NOT NULL,
    transmission text NOT NULL,
    body_type text NOT NULL,
    engine_cc integer NOT NULL,
    drive text NOT NULL,
    colour text NOT NULL,
    condition text NOT NULL,
    registration_status text NOT NULL,
    description text NOT NULL,
    features text NOT NULL,
    inspection text NOT NULL,
    status text DEFAULT 'available' NOT NULL,
    featured integer DEFAULT false NOT NULL,
    arrival_date text,
    views integer DEFAULT 0 NOT NULL,
    created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
    updated_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
    sold_at text
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS cars_slug_unique ON cars (slug)`,
  `CREATE INDEX IF NOT EXISTS idx_cars_status ON cars (status)`,
  `CREATE INDEX IF NOT EXISTS idx_cars_featured_status ON cars (featured, status)`,
  `CREATE INDEX IF NOT EXISTS idx_cars_make_body ON cars (make, body_type)`,
  `CREATE INDEX IF NOT EXISTS idx_cars_price ON cars (price)`,
  `CREATE INDEX IF NOT EXISTS idx_cars_year ON cars (year)`,
  `CREATE INDEX IF NOT EXISTS idx_cars_created_at ON cars (created_at)`,
  `CREATE TABLE IF NOT EXISTS car_images (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    car_id integer NOT NULL,
    r2_key text NOT NULL,
    position integer DEFAULT 0 NOT NULL,
    alt_text text NOT NULL,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON UPDATE no action ON DELETE cascade
  )`,
  `CREATE INDEX IF NOT EXISTS idx_car_images_car_pos ON car_images (car_id, position)`,
  `CREATE TABLE IF NOT EXISTS enquiries (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    car_id integer,
    name text NOT NULL,
    phone text NOT NULL,
    email text,
    message text NOT NULL,
    source text DEFAULT 'enquiry' NOT NULL,
    status text DEFAULT 'new' NOT NULL,
    created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON UPDATE no action ON DELETE set null
  )`,
  `CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries (status)`,
  `CREATE INDEX IF NOT EXISTS idx_enquiries_car_id ON enquiries (car_id)`,
  `CREATE TABLE IF NOT EXISTS test_drives (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    car_id integer NOT NULL,
    name text NOT NULL,
    phone text NOT NULL,
    preferred_date text NOT NULL,
    preferred_time text NOT NULL,
    status text DEFAULT 'pending' NOT NULL,
    created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON UPDATE no action ON DELETE cascade
  )`,
  `CREATE INDEX IF NOT EXISTS idx_test_drives_car_id ON test_drives (car_id)`,
  `CREATE INDEX IF NOT EXISTS idx_test_drives_status ON test_drives (status)`,
  `CREATE TABLE IF NOT EXISTS trade_ins (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    name text NOT NULL,
    phone text NOT NULL,
    email text,
    make text NOT NULL,
    model text NOT NULL,
    year integer NOT NULL,
    mileage_km integer NOT NULL,
    asking_price integer,
    notes text,
    photo_keys text DEFAULT '[]' NOT NULL,
    status text DEFAULT 'new' NOT NULL,
    created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_trade_ins_status ON trade_ins (status)`,
  `CREATE TABLE IF NOT EXISTS admin_login_attempts (
    ip text PRIMARY KEY NOT NULL,
    failures integer DEFAULT 0 NOT NULL,
    window_started_at integer NOT NULL,
    updated_at integer NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_updated_at ON admin_login_attempts (updated_at)`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    key text PRIMARY KEY NOT NULL,
    value text NOT NULL,
    updated_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
  )`,
];

function collectErrorMessages(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth++) {
    if (current instanceof Error) {
      parts.push(current.message);
      current = (current as Error & { cause?: unknown }).cause;
    } else if (typeof current === 'object' && 'message' in current) {
      parts.push(String((current as { message?: unknown }).message ?? ''));
      current = (current as { cause?: unknown }).cause;
    } else {
      parts.push(String(current));
      break;
    }
  }
  return parts.join(' ').toLowerCase();
}

export function isMissingTableError(error: unknown): boolean {
  const text = collectErrorMessages(error);
  return text.includes('no such table') || text.includes('no such column');
}

/**
 * Ensures core showroom tables and indexes exist in D1 (idempotent) when a database
 * has not yet had SQL migrations applied.
 */
export async function ensureD1CoreSchema(d1: D1Database): Promise<void> {
  for (const sqlText of CORE_SCHEMA_STATEMENTS) {
    await d1.prepare(sqlText).run();
  }
}
