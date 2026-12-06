import "dotenv/config";
import { runCuratedSeed } from "@/lib/seed/seed-service";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  console.log(
    dryRun
      ? "Running staged Indian startup seed DRY RUN..."
      : "Seeding staged Indian startups, founders, emails, and research sources..."
  );
  const result = await runCuratedSeed({ dryRun });
  console.log(
    `${dryRun ? "[DRY RUN] " : ""}Completed: ${result.startupsTotal} startups (${result.startupsInserted} inserted, ${result.startupsUpdated} updated, ${result.rejectedCount} rejected), ${result.foundersTotal} founders (${result.foundersInserted} inserted, ${result.foundersUpdated} updated), ${result.emailVerificationsWritten} email verification rows, ${result.researchSourcesWritten} research source rows.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
