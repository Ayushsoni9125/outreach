import "dotenv/config";
import { runCuratedSeed } from "@/lib/seed/seed-service";

async function main() {
  console.log("Seeding curated Indian startups and founders...");
  const result = await runCuratedSeed();
  console.log(
    `Seed completed: ${result.startupsUpserted} startups and ${result.foundersUpserted} founders upserted.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
