import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const rawUrl = (process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL || "").replace(/^=+/, "");

export default defineConfig({
  schema: "./src/lib/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: rawUrl,
  },
  verbose: true,
  strict: true,
});
