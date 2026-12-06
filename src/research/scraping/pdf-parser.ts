import pdfParse from "pdf-parse";
import type { ExtractedEmailEvidence } from "../types";

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

export async function extractPdfTextAndEmails(
  pdfBuffer: Buffer,
  sourceUrl: string,
  sourceTitle: string,
  sourceType: ExtractedEmailEvidence["sourceType"] = "public_directory"
): Promise<{ text: string; numPages: number; emails: ExtractedEmailEvidence[] }> {
  const parsed = await pdfParse(pdfBuffer);
  const text = parsed.text || "";
  const lines = text.split(/\r?\n/);
  const seen = new Map<string, ExtractedEmailEvidence>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    EMAIL_RE.lastIndex = 0;
    for (const m of line.matchAll(EMAIL_RE)) {
      const email = m[0].trim().toLowerCase();
      if (seen.has(email)) continue;
      const context = lines
        .slice(Math.max(0, i - 2), Math.min(lines.length, i + 3))
        .map((l) => l.trim())
        .filter(Boolean)
        .join(" | ");

      seen.set(email, {
        email,
        sourceUrl,
        sourceTitle,
        sourceType,
        surroundingText: context.slice(0, 350),
        extractionMethod: "pdf_text",
      });
    }
  }

  return {
    text,
    numPages: parsed.numpages,
    emails: [...seen.values()],
  };
}
