import "dotenv/config";
import dns from "node:dns/promises";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

interface DiscoveryOutcome {
  startup: string;
  domain: string;
  mxProvider: string;
  robotsAllowed: boolean;
  foundEmails: string[];
  githubPatternClues: string[];
  notes: string;
}

const SAMPLE_SLUGS_AND_GITHUB_ORGS: Array<{
  slug: string;
  githubOrg?: string;
}> = [
  { slug: "razorpay", githubOrg: "razorpay" },
  { slug: "zerodha", githubOrg: "zerodha" },
  { slug: "postman", githubOrg: "postmanlabs" },
  { slug: "hasura", githubOrg: "hasura" },
  { slug: "appsmith", githubOrg: "appsmithorg" },
  { slug: "setu", githubOrg: "SetuHQ" },
  { slug: "juspay", githubOrg: "juspay" },
  { slug: "composio", githubOrg: "ComposioHQ" },
  { slug: "sarvam-ai" },
  { slug: "browserstack", githubOrg: "browserstack" },
  { slug: "cashfree-payments", githubOrg: "cashfree" },
  { slug: "smallcase", githubOrg: "smallcase" },
  { slug: "atlan", githubOrg: "atlanhq" },
  { slug: "sprinto" },
  { slug: "pixxel" },
];

function classifyMx(records: Array<{ exchange: string; priority: number }>): string {
  if (records.length === 0) return "No MX record";
  const top = records.sort((a, b) => a.priority - b.priority)[0].exchange.toLowerCase();
  if (top.includes("google") || top.includes("aspmx")) return "Google Workspace";
  if (top.includes("outlook") || top.includes("protection.outlook"))
    return "Microsoft 365";
  if (top.includes("zoho")) return "Zoho Mail";
  if (top.includes("mimecast") || top.includes("pphosted"))
    return `Enterprise Gateway (${top})`;
  return top;
}

async function isRobotsAllowed(baseUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/robots.txt`, {
      signal: AbortSignal.timeout(4000),
      headers: { "User-Agent": "OutreachResearchBot/1.0 (+educational)" },
    });
    if (!res.ok) return true;
    const text = await res.text();
    const disallowAll = /User-agent:\s*\*\s*[\r\n]+Disallow:\s*\/\s*$/im.test(text);
    return !disallowAll;
  } catch {
    return true;
  }
}

async function fetchPublicPageEmails(
  baseUrl: string,
  domain: string
): Promise<string[]> {
  const paths = ["", "/contact", "/contact-us", "/about", "/about-us", "/press"];
  const found = new Set<string>();
  const emailRegex = new RegExp(
    `[a-zA-Z0-9._%+-]+@${domain.replace(/\./g, "\\.")}`,
    "gi"
  );

  for (const p of paths) {
    try {
      const res = await fetch(`${baseUrl}${p}`, {
        signal: AbortSignal.timeout(4500),
        headers: { "User-Agent": "OutreachResearchBot/1.0 (+educational)" },
      });
      if (!res.ok) continue;
      const html = await res.text();
      const matches = html.match(emailRegex) ?? [];
      for (const m of matches) {
        const clean = m.toLowerCase();
        if (!clean.endsWith(".png") && !clean.endsWith(".jpg")) {
          found.add(clean);
        }
      }
    } catch {
      // Ignore unreachable subpaths
    }
  }
  return Array.from(found);
}

async function checkGithubOrgEmails(
  org: string,
  domain: string
): Promise<string[]> {
  const found = new Set<string>();
  try {
    const reposRes = await fetch(
      `https://api.github.com/orgs/${org}/repos?sort=updated&per_page=3`,
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "OutreachResearchBot/1.0",
        },
      }
    );
    if (!reposRes.ok) return [];
    const repos = (await reposRes.json()) as Array<{ name: string }>;
    for (const repo of repos.slice(0, 2)) {
      const commitsRes = await fetch(
        `https://api.github.com/repos/${org}/${repo.name}/commits?per_page=10`,
        {
          signal: AbortSignal.timeout(5000),
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "OutreachResearchBot/1.0",
          },
        }
      );
      if (!commitsRes.ok) continue;
      const commits = (await commitsRes.json()) as Array<{
        commit?: { author?: { name?: string; email?: string } };
      }>;
      for (const c of commits) {
        const email = c.commit?.author?.email?.toLowerCase() ?? "";
        if (
          email.endsWith(`@${domain}`) &&
          !email.includes("noreply") &&
          !email.includes("users.noreply")
        ) {
          found.add(`${c.commit?.author?.name || "Contributor"} <${email}>`);
        }
      }
    }
  } catch {
    // Ignore GitHub rate limits or network timeouts
  }
  return Array.from(found).slice(0, 5);
}

async function main() {
  const db = getDb();
  const outcomes: DiscoveryOutcome[] = [];

  for (const target of SAMPLE_SLUGS_AND_GITHUB_ORGS) {
    const startup = await db.query.startups.findFirst({
      where: eq(schema.startups.slug, target.slug),
    });
    if (!startup) continue;

    const urlObj = new URL(startup.website);
    const domain = urlObj.hostname.replace(/^www\./, "");
    const baseUrl = `${urlObj.protocol}//${urlObj.host}`;

    let mxProvider = "Lookup failed";
    try {
      const mx = await dns.resolveMx(domain);
      mxProvider = classifyMx(mx);
    } catch {
      mxProvider = "No MX / DNS error";
    }

    const robotsAllowed = await isRobotsAllowed(baseUrl);
    const foundEmails = robotsAllowed
      ? await fetchPublicPageEmails(baseUrl, domain)
      : [];
    const githubClues = target.githubOrg
      ? await checkGithubOrgEmails(target.githubOrg, domain)
      : [];

    outcomes.push({
      startup: startup.name,
      domain,
      mxProvider,
      robotsAllowed,
      foundEmails,
      githubPatternClues: githubClues,
      notes:
        foundEmails.length > 0 || githubClues.length > 0
          ? "Public domain email / pattern clues found"
          : "No direct public founder email; requires paid B2B verifier",
    });
  }

  console.log(JSON.stringify(outcomes, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
