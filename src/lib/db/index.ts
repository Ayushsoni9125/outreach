import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

type DbType = PostgresJsDatabase<typeof schema>;

declare global {
  var __outreachPgClient: postgres.Sql | undefined;
  var __outreachDb: DbType | undefined;
}

export function getDb(): DbType {
  if (typeof window !== "undefined") {
    throw new Error("Database client cannot be initialized in the browser.");
  }

  if (globalThis.__outreachDb) {
    return globalThis.__outreachDb;
  }

  const env = getServerEnv();
  const client =
    globalThis.__outreachPgClient ??
    postgres(env.DATABASE_URL, {
      prepare: false, // Required for Supabase PgBouncer transaction mode
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
    });

  globalThis.__outreachPgClient = client;
  globalThis.__outreachDb = drizzle(client, { schema });
  return globalThis.__outreachDb;
}

export { schema };
