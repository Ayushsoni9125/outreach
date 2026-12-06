import type { ExtractedEmailEvidence } from "../types";

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const MAILTO_RE = /href=["']mailto:([^"'?#\s]+)(?:\?[^"']*)?["']/gi;

const NOISE_FRAGMENTS = [
  "example.com",
  "domain.com",
  "company.com",
  "sentry.io",
  "wixpress.com",
  "w3.org",
  "schema.org",
  "googleapis.com",
  ".png",
  ".jpg",
  ".jpeg",
  ".svg",
  ".webp",
  ".css",
  ".js",
  "noreply",
  "no-reply",
  "donotreply",
  "do-not-reply",
  "unsubscribe",
];

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function isNoiseEmail(email: string): boolean {
  const lower = email.toLowerCase();
  if (lower.length > 80) return true;
  return NOISE_FRAGMENTS.some((frag) => lower.includes(frag));
}

export function extractHtmlMetadataAndEmails(
  html: string,
  sourceUrl: string,
  sourceType: ExtractedEmailEvidence["sourceType"] = "official_website"
): { title: string; description: string; emails: ExtractedEmailEvidence[] } {
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : sourceUrl;

  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const description = descMatch ? descMatch[1].replace(/\s+/g, " ").trim() : "";

  const plainText = stripHtml(html);
  const seen = new Map<string, ExtractedEmailEvidence>();

  // 1. Extract explicit mailto: links
  for (const m of html.matchAll(MAILTO_RE)) {
    const email = (m[1] || "").trim().toLowerCase();
    if (!email || isNoiseEmail(email) || !EMAIL_RE.test(email)) continue;
    EMAIL_RE.lastIndex = 0;

    const idx = plainText.toLowerCase().indexOf(email);
    const context =
      idx >= 0
        ? plainText.slice(Math.max(0, idx - 120), Math.min(plainText.length, idx + 120))
        : title;

    seen.set(email, {
      email,
      sourceUrl,
      sourceTitle: title,
      sourceType,
      surroundingText: context,
      extractionMethod: "html_mailto",
    });
  }

  // 2. Extract visible emails from plain text
  EMAIL_RE.lastIndex = 0;
  for (const m of plainText.matchAll(EMAIL_RE)) {
    const email = m[0].trim().toLowerCase();
    if (isNoiseEmail(email) || seen.has(email)) continue;
    const idx = m.index ?? 0;
    const context = plainText.slice(Math.max(0, idx - 120), Math.min(plainText.length, idx + 120));

    seen.set(email, {
      email,
      sourceUrl,
      sourceTitle: title,
      sourceType,
      surroundingText: context,
      extractionMethod: "html_visible",
    });
  }

  return {
    title,
    description,
    emails: [...seen.values()],
  };
}
