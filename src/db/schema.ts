import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const TRANSMISSION_TYPES = ['Automatic', 'Manual'] as const;
export type TransmissionType = (typeof TRANSMISSION_TYPES)[number];

export const BODY_TYPES = [
  'SUV',
  'Saloon',
  'Hatchback',
  'Pickup',
  'Van',
  'Station wagon',
] as const;
export type BodyType = (typeof BODY_TYPES)[number];

export const DRIVE_TYPES = ['2WD', '4WD', 'AWD'] as const;
export type DriveType = (typeof DRIVE_TYPES)[number];

export const CONDITION_TYPES = ['Foreign used', 'Locally used', 'New'] as const;
export type ConditionType = (typeof CONDITION_TYPES)[number];

export const CAR_STATUSES = ['available', 'reserved', 'sold', 'arriving'] as const;
export type CarListingStatus = (typeof CAR_STATUSES)[number];

export const ENQUIRY_SOURCES = ['enquiry', 'contact', 'finance'] as const;
export type EnquirySource = (typeof ENQUIRY_SOURCES)[number];

export const ENQUIRY_STATUSES = ['new', 'contacted', 'closed'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const TEST_DRIVE_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'] as const;
export type TestDriveStatus = (typeof TEST_DRIVE_STATUSES)[number];

export const TRADE_IN_STATUSES = ['new', 'reviewed', 'quoted', 'closed'] as const;
export type TradeInStatus = (typeof TRADE_IN_STATUSES)[number];

export const ADMIN_ROLES = ['owner', 'staff'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface CarInspection {
  engineAndGearbox: boolean;
  suspensionAndBrakes: boolean;
  tyresAndSpare: boolean;
  airConditioning: boolean;
  electricalAndLights: boolean;
  bodyAndPaint: boolean;
  logbookAndChassisMatch: boolean;
  nakuruRoadTest: boolean;
  engine?: boolean;
  gearbox?: boolean;
  brakes?: boolean;
  suspension?: boolean;
  tyres?: boolean;
  electrics?: boolean;
  accidentHistory?: boolean;
  ownershipDocuments?: boolean;
  inspectedBy?: string;
  inspectedAt?: string;
}

export const cars = sqliteTable(
  'cars',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull().unique(),
    make: text('make').notNull(),
    model: text('model').notNull(),
    year: integer('year').notNull(),
    price: integer('price').notNull(),
    previousPrice: integer('previous_price'),
    mileageKm: integer('mileage_km').notNull(),
    fuel: text('fuel', { enum: FUEL_TYPES }).notNull(),
    transmission: text('transmission', { enum: TRANSMISSION_TYPES }).notNull(),
    bodyType: text('body_type', { enum: BODY_TYPES }).notNull(),
    engineCc: integer('engine_cc').notNull(),
    drive: text('drive', { enum: DRIVE_TYPES }).notNull(),
    colour: text('colour').notNull(),
    condition: text('condition', { enum: CONDITION_TYPES }).notNull(),
    registrationStatus: text('registration_status').notNull(),
    description: text('description').notNull(),
    features: text('features', { mode: 'json' }).$type<string[]>().notNull(),
    inspection: text('inspection', { mode: 'json' }).$type<CarInspection>().notNull(),
    status: text('status', { enum: CAR_STATUSES }).notNull().default('available'),
    featured: integer('featured', { mode: 'boolean' }).notNull().default(false),
    arrivalDate: text('arrival_date'),
    views: integer('views').notNull().default(0),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
    soldAt: text('sold_at'),
  },
  (table) => [
    index('idx_cars_status').on(table.status),
    index('idx_cars_featured_status').on(table.featured, table.status),
    index('idx_cars_make_body').on(table.make, table.bodyType),
    index('idx_cars_price').on(table.price),
    index('idx_cars_year').on(table.year),
    index('idx_cars_created_at').on(table.createdAt),
  ],
);

export const carImages = sqliteTable(
  'car_images',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    carId: integer('car_id')
      .notNull()
      .references(() => cars.id, { onDelete: 'cascade' }),
    r2Key: text('r2_key').notNull(),
    position: integer('position').notNull().default(0),
    altText: text('alt_text').notNull(),
  },
  (table) => [index('idx_car_images_car_pos').on(table.carId, table.position)],
);

export const enquiries = sqliteTable(
  'enquiries',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    carId: integer('car_id').references(() => cars.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    message: text('message').notNull(),
    source: text('source', { enum: ENQUIRY_SOURCES }).notNull().default('enquiry'),
    status: text('status', { enum: ENQUIRY_STATUSES }).notNull().default('new'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index('idx_enquiries_status').on(table.status),
    index('idx_enquiries_car_id').on(table.carId),
  ],
);

export const testDrives = sqliteTable(
  'test_drives',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    carId: integer('car_id')
      .notNull()
      .references(() => cars.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    preferredDate: text('preferred_date').notNull(),
    preferredTime: text('preferred_time').notNull(),
    status: text('status', { enum: TEST_DRIVE_STATUSES }).notNull().default('pending'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index('idx_test_drives_car_id').on(table.carId),
    index('idx_test_drives_status').on(table.status),
  ],
);

export const tradeIns = sqliteTable(
  'trade_ins',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    make: text('make').notNull(),
    model: text('model').notNull(),
    year: integer('year').notNull(),
    mileageKm: integer('mileage_km').notNull(),
    askingPrice: integer('asking_price'),
    notes: text('notes'),
    photoKeys: text('photo_keys', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    status: text('status', { enum: TRADE_IN_STATUSES }).notNull().default('new'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [index('idx_trade_ins_status').on(table.status)],
);

export const adminUsers = sqliteTable('admin_users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ADMIN_ROLES }).notNull().default('staff'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
});

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => adminUsers.id, { onDelete: 'cascade' }),
    expiresAt: text('expires_at').notNull(),
  },
  (table) => [
    index('idx_sessions_user_id').on(table.userId),
    index('idx_sessions_expires_at').on(table.expiresAt),
  ],
);

export type CarRow = typeof cars.$inferSelect;
export type NewCarRow = typeof cars.$inferInsert;
export type CarImageRow = typeof carImages.$inferSelect;
export type NewCarImageRow = typeof carImages.$inferInsert;
export type EnquiryRow = typeof enquiries.$inferSelect;
export type TestDriveRow = typeof testDrives.$inferSelect;
export type TradeInRow = typeof tradeIns.$inferSelect;
export type AdminUserRow = typeof adminUsers.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
