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
