import { extractHtmlMetadataAndEmails } from "../scraping/html-parser";
import { rateLimitedFetch } from "../scraping/rate-limiter";
import { isUrlAllowedByRobots } from "../scraping/robots-check";
import type { ExtractedEmailEvidence, ResearchLogEntry } from "../types";

const OFFICIAL_PATHS = ["", "/about", "/about-us", "/team", "/founders", "/contact", "/press"];

export async function crawlOfficialStartupWebsite(
  website: string,
  options?: { fetcher?: typeof fetch; paths?: string[] }
): Promise<{
  reachable: boolean;
  description: string;
  emails: ExtractedEmailEvidence[];
  logs: ResearchLogEntry[];
  failedRequests: number;
  sourcesChecked: number;
}> {
  const base = website.replace(/\/$/, "");
  const paths = options?.paths ?? OFFICIAL_PATHS;
  const emails: ExtractedEmailEvidence[] = [];
  const logs: ResearchLogEntry[] = [];
  let description = "";
  let reachable = false;
  let failedRequests = 0;
  let sourcesChecked = 0;

  for (const p of paths) {
    const targetUrl = `${base}${p}`;
    const robots = await isUrlAllowedByRobots(targetUrl, options?.fetcher);
    if (!robots.allowed) {
      logs.push({
        level: "warn",
        sourceAdapter: "official-websites",
        targetUrl,
        message: robots.reason || "Blocked by robots.txt",
      });
      continue;
    }

    sourcesChecked++;
    const res = await rateLimitedFetch(targetUrl, {
      fetcher: options?.fetcher,
      timeoutMs: 6500,
      maxRetries: 1,
      minIntervalMs: 150,
    });

    if (!res.ok || !res.bodyText) {
      failedRequests++;
      logs.push({
        level: "warn",
        sourceAdapter: "official-websites",
        targetUrl,
        httpStatus: res.status,
        message: res.error || `HTTP ${res.status}`,
      });
      continue;
    }

    reachable = true;
    const parsed = extractHtmlMetadataAndEmails(res.bodyText, res.finalUrl, "official_website");
    if (!description && parsed.description) {
      description = parsed.description;
    }
    emails.push(...parsed.emails);
  }

  return { reachable, description, emails, logs, failedRequests, sourcesChecked };
}
