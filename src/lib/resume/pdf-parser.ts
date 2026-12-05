// Import internal parser directly to avoid pdf-parse's top-level test-file check
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error pdf-parse/lib/pdf-parse.js has no separate type declaration
import pdfParse from "pdf-parse/lib/pdf-parse.js";

export interface PdfParseResult {
  text: string;
  pageCount: number;
}

export function isPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

export async function extractTextFromPdfBuffer(
  buffer: Buffer
): Promise<PdfParseResult> {
  if (!isPdfBuffer(buffer)) {
    throw new Error("The uploaded file does not appear to be a valid PDF document.");
  }

  const parsed = (await pdfParse(buffer)) as {
    text?: string;
    numpages?: number;
  };

  const normalizedText = (parsed.text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalizedText || normalizedText.length < 30) {
    throw new Error(
      "Could not extract readable text from this PDF (it may be a scanned image). Please enter your profile manually."
    );
  }

  return {
    text: normalizedText,
    pageCount: parsed.numpages ?? 1,
  };
}
