import "dotenv/config";
import { runLiveResearchPipeline } from "@/research/pipeline/research-runner";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  console.log(
    dryRun
      ? "Running multi-source Founder Email Discovery Engine (DRY RUN)..."
      : "Running multi-source Founder Email Discovery Engine..."
  );

  const summary = await runLiveResearchPipeline({
    dryRun,
    crawlLimit: 20,
    checkMx: true,
  });

  console.log(
    JSON.stringify(
      {
        jobId: summary.jobId,
        dryRun: summary.dryRun,
        candidatesDiscovered: summary.candidatesDiscovered,
        foundersIdentified: summary.foundersIdentified,
        emailsExtracted: summary.emailsExtracted,
        eligibleMatches: summary.eligibleMatches,
        rejectedCount: summary.rejectedCount,
        duplicatesSkipped: summary.duplicatesSkipped,
        sourcesSearched: summary.sourcesSearched,
        failedRequests: summary.failedRequests,
      },
      null,
      2
    )
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Discovery failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
