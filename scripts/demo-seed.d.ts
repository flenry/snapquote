import type postgres from 'postgres';

export declare const DEMO_CHECKOUT_KEYS: string[];
export declare function seedDemoBookings(
  sql: postgres.Sql,
  options?: { photosDir?: string; now?: Date },
): Promise<{ inserted: number; skipped: number }>;
