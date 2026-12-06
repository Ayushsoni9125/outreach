import { extractPdfTextAndEmails } from "../scraping/pdf-parser";
import { rateLimitedFetch } from "../scraping/rate-limiter";
import type { ResearchLogEntry, StartupCandidate } from "../types";

export const AIM_SDG_PDF_URL = "https://aim.gov.in/pdf/sdg-coffee-table-book.pdf";

export async function discoverFromAimSdg(options?: {
  fetcher?: typeof fetch;
}): Promise<{
  candidates: StartupCandidate[];
  logs: ResearchLogEntry[];
  sourcesSearched: number;
  failedRequests: number;
}> {
  const logs: ResearchLogEntry[] = [];
  const res = await rateLimitedFetch(AIM_SDG_PDF_URL, {
    fetcher: options?.fetcher,
    timeoutMs: 15000,
    maxRetries: 1,
  });

  if (!res.ok || !res.bodyBuffer) {
    logs.push({
      level: "error",
      sourceAdapter: "aim-sdg",
      targetUrl: AIM_SDG_PDF_URL,
      httpStatus: res.status,
      message: res.error || "Failed to fetch NITI Aayog AIM SDG Coffee Table Book PDF",
    });
    return { candidates: [], logs, sourcesSearched: 1, failedRequests: 1 };
  }

  const parsed = await extractPdfTextAndEmails(
    res.bodyBuffer,
    AIM_SDG_PDF_URL,
    "NITI Aayog / Atal Innovation Mission — SDG Entrepreneurs of India",
    "public_directory"
  );

  const lines = parsed.text.split(/\r?\n/).map((l) => l.trim());
  const candidates: StartupCandidate[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== "Startup Description") continue;
    const block = lines.slice(i, i + 70);
    const blockText = block.join("\n");
    const emailMatch = blockText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const webMatch = blockText.match(/https?:\/\/[^\s]+|www\.[^\s]+/);

    const descLines: string[] = [];
    let j = 1;
    while (j < block.length && block[j] !== "AIC Name" && j < 20) {
      if (block[j]) descLines.push(block[j]);
      j++;
    }
    const startupName = descLines.length > 1 ? descLines.pop()! : "";
    if (!startupName || startupName.length < 2) continue;

    const website = webMatch ? (webMatch[0].startsWith("http") ? webMatch[0] : `https://${webMatch[0]}`) : "";
    let canonicalDomain = "";
    try {
      canonicalDomain = website ? new URL(website).hostname.replace(/^www\./, "").toLowerCase() : "";
    } catch {
      canonicalDomain = "";
    }
    if (!canonicalDomain && emailMatch) {
      canonicalDomain = emailMatch[0].split("@")[1]?.toLowerCase() || "";
    }
    if (!canonicalDomain) continue;

    const fIdx = block.findIndex((l) => l === "Founder Name" || l === "Founders" || l === "Founder");
    const founderName = fIdx >= 0 ? (block[fIdx + 1] || "").trim() : "";

    const slug = startupName
      .toLowerCase()
      .replace(/\b(private|limited|pvt|ltd)\b/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    candidates.push({
      slug,
      name: startupName,
      website: website || `https://${canonicalDomain}`,
      canonicalDomain,
      description: descLines.join(" ").slice(0, 350),
      industry: "Climate Tech",
      headquarters: "India",
      sourceUrl: AIM_SDG_PDF_URL,
      sourceType: "public_directory",
      founders: founderName
        ? [
            {
              fullName: founderName,
              designation: "Founder",
              founderType: "founder",
              sourceUrl: AIM_SDG_PDF_URL,
            },
          ]
        : [],
      extractedEmails: emailMatch
        ? [
            {
              email: emailMatch[0].toLowerCase(),
              sourceUrl: AIM_SDG_PDF_URL,
              sourceTitle: "NITI Aayog / AIM SDG Entrepreneurs of India",
              sourceType: "public_directory",
              surroundingText: `${startupName} | Founder: ${founderName || "Unknown"} | ${emailMatch[0]}`,
              extractionMethod: "pdf_text",
            },
          ]
        : [],
    });
  }

  logs.push({
    level: "info",
    sourceAdapter: "aim-sdg",
    targetUrl: AIM_SDG_PDF_URL,
    httpStatus: res.status,
    message: `Parsed ${candidates.length} candidates from AIM SDG Coffee Table Book`,
  });

  return { candidates, logs, sourcesSearched: 1, failedRequests: 0 };
}
