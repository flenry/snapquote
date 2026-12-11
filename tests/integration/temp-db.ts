import { randomBytes } from 'node:crypto';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

export interface TempDb {
  dbName: string;
  client: postgres.Sql;
  db: PostgresJsDatabase<Record<string, unknown>>;
  cleanup: () => Promise<void>;
}

/**
 * Creates a fresh throwaway database on the PostgreSQL server named by DATABASE_URL,
 * applies all Drizzle migrations to it, and drops it on cleanup. Never reads or modifies
 * rows in the database DATABASE_URL points to.
 */
export async function createTempDb(baseUrl: string): Promise<TempDb> {
  const dbName = `sq_test_${process.pid}_${Date.now()}_${randomBytes(3).toString('hex')}`;
  if (!/^[a-z0-9_]{1,63}$/.test(dbName)) {
    throw new Error(`Invalid temp database name: ${dbName}`);
  }

  const admin = postgres(baseUrl, { max: 1, connect_timeout: 5 });
  await admin.unsafe(`create database "${dbName}"`);

  const target = new URL(baseUrl);
  target.pathname = `/${dbName}`;
  const client = postgres(target.toString(), { max: 4, connect_timeout: 5 });
  const db = drizzle(client);

  try {
    await migrate(db, { migrationsFolder: 'drizzle' });
  } catch (error) {
    await client.end({ timeout: 2 });
    await admin.unsafe(`drop database if exists "${dbName}" with (force)`);
    await admin.end({ timeout: 2 });
    throw error;
  }

  return {
    dbName,
    client,
    db,
    async cleanup() {
      try {
        await client.end({ timeout: 5 });
      } finally {
        try {
          await admin.unsafe(`drop database if exists "${dbName}" with (force)`);
        } finally {
          await admin.end({ timeout: 5 });
        }
      }
    },
  };
}
