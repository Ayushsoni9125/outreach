import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  const rawMigrationUrl = process.env.MIGRATION_DATABASE_URL?.replace(/^=+/, "");
  const rawDatabaseUrl = process.env.DATABASE_URL?.replace(/^=+/, "");
  const connectionString = rawMigrationUrl || rawDatabaseUrl;

  if (!connectionString) {
    throw new Error("MIGRATION_DATABASE_URL or DATABASE_URL must be set.");
  }

  console.log("Connecting to PostgreSQL for migrations...");
  let sql = postgres(connectionString, { max: 1, prepare: false, connect_timeout: 10 });
  try {
    await sql`SELECT 1`;
  } catch (err) {
    await sql.end();
    if (rawMigrationUrl && rawDatabaseUrl && rawMigrationUrl !== rawDatabaseUrl) {
      console.log("Primary migration endpoint unreachable, falling back to DATABASE_URL...");
      sql = postgres(rawDatabaseUrl, { max: 1, prepare: false, connect_timeout: 10 });
    } else {
      throw err;
    }
  }
  const db = drizzle(sql);

  try {
    await migrate(db, {
      migrationsFolder: path.resolve(process.cwd(), "drizzle"),
    });
    console.log("Drizzle migrations applied successfully.");

    const rlsPath = path.resolve(process.cwd(), "scripts/rls.sql");
    if (fs.existsSync(rlsPath)) {
      const rlsSql = fs.readFileSync(rlsPath, "utf-8");
      await sql.unsafe(rlsSql);
      console.log("Row Level Security policies applied successfully.");
    }
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
