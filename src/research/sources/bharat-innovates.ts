import { extractPdfTextAndEmails } from "../scraping/pdf-parser";
import { rateLimitedFetch } from "../scraping/rate-limiter";
import type { ExtractedEmailEvidence, ResearchLogEntry, StartupCandidate } from "../types";

export const BHARAT_INNOVATES_PDF_URL =
  "https://www.ugc.gov.in/pdfnews/9774173_Bharat-Innovates-2026.pdf";

export async function discoverFromBharatInnovates(options?: {
  fetcher?: typeof fetch;
}): Promise<{
  candidates: StartupCandidate[];
  logs: ResearchLogEntry[];
  sourcesSearched: number;
  failedRequests: number;
}> {
  const logs: ResearchLogEntry[] = [];
  const res = await rateLimitedFetch(BHARAT_INNOVATES_PDF_URL, {
    fetcher: options?.fetcher,
    timeoutMs: 15000,
    maxRetries: 1,
  });

  if (!res.ok || !res.bodyBuffer) {
    logs.push({
      level: "error",
      sourceAdapter: "bharat-innovates",
      targetUrl: BHARAT_INNOVATES_PDF_URL,
      httpStatus: res.status,
      message: res.error || "Failed to fetch Bharat Innovates 2026 PDF",
    });
    return { candidates: [], logs, sourcesSearched: 1, failedRequests: 1 };
  }

  const parsed = await extractPdfTextAndEmails(
    res.bodyBuffer,
    BHARAT_INNOVATES_PDF_URL,
    "Ministry of Education / UGC — Bharat Innovates 2026 Directory",
    "public_directory"
  );

  const lines = parsed.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const headerIdx = lines.findIndex((l) => l.includes("Registered Startup Name"));
  const tableLines = headerIdx >= 0 ? lines.slice(headerIdx + 1) : [];

  const candidates: StartupCandidate[] = [];

  for (const row of tableLines) {
    const urlMatch = row.match(
      /(https?:\/\/[^\s]+|www\.[^\s]+|[a-z0-9-]+\.(com|in|co\.in|space|aero|bio|energy|tech|ai|life|co|health))/i
    );
    if (!urlMatch) continue;

    const urlIdx = row.indexOf(urlMatch[0]);
    const startupName = row.slice(0, urlIdx).trim();
    if (!startupName || startupName.length < 2) continue;

    let rawSite = urlMatch[0];
    // Trim any concatenated delegate name glued after trailing slash
    rawSite = rawSite.replace(/\/[A-Z][a-z]+.*$/, "");
    if (!/^https?:\/\//i.test(rawSite)) rawSite = `https://${rawSite}`;

    let canonicalDomain = "";
    try {
      canonicalDomain = new URL(rawSite).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      continue;
    }

    const rest = row.slice(urlIdx + urlMatch[0].length);
    const emailMatches = [
      ...rest.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g),
    ];

    const founders: StartupCandidate["founders"] = [];
    const extractedEmails: ExtractedEmailEvidence[] = [];

    for (let i = 0; i < emailMatches.length; i++) {
      const m = emailMatches[i];
      const prevEnd = i === 0 ? 0 : (emailMatches[i - 1].index ?? 0) + emailMatches[i - 1][0].length;
      const chunk = rest
        .slice(prevEnd, m.index)
        .replace(/^(?:\+?\d[\d\s-]{6,15})/, "")
        .trim();

      const roleMatch = chunk.match(
        /(Co[-\s]?[Ff]ounder[^0-9]*|Founder[^0-9]*|CEO[^0-9]*|CTO[^0-9]*|COO[^0-9]*|Director[^0-9]*)$/i
      );
      const role = roleMatch ? roleMatch[0].trim() : "Delegate";
      const fullName = (roleMatch ? chunk.slice(0, roleMatch.index) : chunk).trim();

      let cleanEmail = m[0];
      const prefixFix = cleanEmail.match(
        /^(Founder|Cofounder|Co-Founder|CEO|COO|CTO|CFO|CMO|Director)([A-Za-z][a-z0-9._%+-]*@.+)$/
      );
      if (prefixFix) {
        cleanEmail = prefixFix[2];
      }

      if (/founder/i.test(role) && fullName.length >= 3) {
        founders.push({
          fullName,
          designation: role,
          founderType: /co[-\s]?founder/i.test(role) ? "co_founder" : "founder",
          sourceUrl: BHARAT_INNOVATES_PDF_URL,
        });
      }

      extractedEmails.push({
        email: cleanEmail.toLowerCase(),
        sourceUrl: BHARAT_INNOVATES_PDF_URL,
        sourceTitle: "Ministry of Education / UGC — Bharat Innovates 2026 Directory",
        sourceType: "public_directory",
        surroundingText: `${startupName} | ${fullName} | ${role} | ${cleanEmail}`,
        extractionMethod: "pdf_text",
      });
    }

    const slug = startupName
      .toLowerCase()
      .replace(/\b(private|limited|pvt|ltd|inc)\b/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    if (!slug) continue;

    candidates.push({
      slug,
      name: startupName,
      website: rawSite,
      canonicalDomain,
      description: `${startupName} is an Indian deep-tech startup featured in the Ministry of Education Bharat Innovates 2026 showcase.`,
      industry: "Deeptech",
      headquarters: "India",
      sourceUrl: BHARAT_INNOVATES_PDF_URL,
      sourceType: "public_directory",
      founders,
      extractedEmails,
    });
  }

  logs.push({
    level: "info",
    sourceAdapter: "bharat-innovates",
    targetUrl: BHARAT_INNOVATES_PDF_URL,
    httpStatus: res.status,
    message: `Parsed ${candidates.length} startup candidates from ${parsed.numPages} PDF pages`,
  });

  return { candidates, logs, sourcesSearched: 1, failedRequests: 0 };
}
