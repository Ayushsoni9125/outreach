import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

const CSV_HEADERS = [
  "startup_name",
  "startup_website",
  "industry",
  "headquarters",
  "founder_name",
  "founder_designation",
  "founder_email",
  "email_type",
  "email_status",
  "email_source_url",
  "founder_source_url",
  "supporting_evidence",
  "source_type",
  "confidence",
  "last_verified_at",
];

function csvEscape(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function main() {
  const db = getDb();
  const startups = await db.query.startups.findMany({
    orderBy: [asc(schema.startups.name)],
    with: {
      founders: {
        orderBy: [asc(schema.founders.fullName)],
        with: {
          emailVerifications: true,
        },
      },
      researchSources: true,
    },
  });

  const rows: string[] = [CSV_HEADERS.join(",")];
  let exportedStartups = 0;

  for (const s of startups) {
    // Only include startups with at least one eligible founder email
    const hasEligibleFounderEmail = s.founders.some((f) => Boolean(f.publicEmail));
    if (!hasEligibleFounderEmail) continue;
    exportedStartups++;

    const primarySourceType = s.researchSources[0]?.sourceType || "public_directory";

    for (const f of s.founders) {
      if (!f.publicEmail) continue;

      const primaryEmailRecord =
        f.emailVerifications.find(
          (e) =>
            e.emailType === "founder_direct" ||
            e.emailType === "founder_personal_public" ||
            e.emailType === "company_founder_contact" ||
            e.emailType === "historical"
        ) ||
        f.emailVerifications[0] ||
        null;

      const emailType = primaryEmailRecord?.emailType || "founder_direct";
      const emailStatus = primaryEmailRecord?.emailStatusDetail || "directory_listed";
      const emailSourceUrl = primaryEmailRecord?.source || f.emailSource || "";
      const supportingEvidence =
        primaryEmailRecord?.supportingEvidence ||
        primaryEmailRecord?.sourceDescription ||
        "Publicly documented founder email";

      rows.push(
        [
          s.name,
          s.website,
          s.industry,
          s.headquarters,
          f.fullName,
          f.role,
          f.publicEmail,
          emailType,
          emailStatus,
          emailSourceUrl,
          f.sourceUrl || "",
          supportingEvidence,
          primarySourceType,
          f.sourceConfidence || s.sourceConfidence || "high",
          (f.lastVerifiedAt || s.lastVerifiedAt || new Date()).toISOString(),
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }

  const outPath = path.join(process.cwd(), "data/research/indian-startups-export.csv");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, rows.join("\n"), "utf8");
  console.log(
    `Exported ${rows.length - 1} eligible founder email rows across ${exportedStartups} startups to ${outPath}`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("CSV export failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
