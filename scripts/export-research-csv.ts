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
  "founder_source_url",
  "email_source_url",
  "startup_source_url",
  "last_verified_at",
  "confidence",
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
    },
  });

  const rows: string[] = [CSV_HEADERS.join(",")];

  for (const s of startups) {
    for (const f of s.founders) {
      const primaryEmailRecord =
        f.emailVerifications.find((e) => e.emailType === "founder_direct") ||
        f.emailVerifications[0] ||
        null;

      const emailAddr = f.publicEmail || primaryEmailRecord?.emailAddress || "";
      const emailType = primaryEmailRecord?.emailType || (f.publicEmail ? "founder_direct" : "unknown");
      const emailStatus =
        primaryEmailRecord?.emailStatusDetail ||
        (f.publicEmail ? "publicly_published" : "unknown");
      const emailSourceUrl = primaryEmailRecord?.source || f.emailSource || "";

      rows.push(
        [
          s.name,
          s.website,
          s.industry,
          s.headquarters,
          f.fullName,
          f.role,
          emailAddr,
          emailType,
          emailStatus,
          f.sourceUrl || "",
          emailSourceUrl,
          s.sourceUrl || s.website,
          (f.lastVerifiedAt || s.lastVerifiedAt || new Date()).toISOString(),
          f.sourceConfidence || s.sourceConfidence || "high",
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }

  const outPath = path.join(process.cwd(), "data/research/indian-startups-export.csv");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, rows.join("\n"), "utf8");
  console.log(`Exported ${rows.length - 1} founder rows across ${startups.length} startups to ${outPath}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("CSV export failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
