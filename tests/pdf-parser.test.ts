import { describe, expect, it } from "vitest";
import {
  extractTextFromPdfBuffer,
  isPdfBuffer,
} from "@/lib/resume/pdf-parser";

function createMinimalPdfBuffer(text: string): Buffer {
  const escaped = text.replace(/[()\\]/g, "\\$&");
  const streamContent = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

describe("PDF Resume Text Extraction", () => {
  it("rejects non-PDF files via magic bytes check", async () => {
    const fakePdf = Buffer.from("<html><body>not a pdf</body></html>");
    expect(isPdfBuffer(fakePdf)).toBe(false);
    await expect(extractTextFromPdfBuffer(fakePdf)).rejects.toThrow(
      /valid PDF document/
    );
  });

  it("extracts readable text from a valid PDF buffer", async () => {
    const samplePdf = createMinimalPdfBuffer(
      "Ayush Soni Full Stack Engineer TypeScript Next.js PostgreSQL Bengaluru"
    );
    expect(isPdfBuffer(samplePdf)).toBe(true);
    const parsed = await extractTextFromPdfBuffer(samplePdf);
    expect(parsed.pageCount).toBe(1);
    expect(parsed.text).toContain("Ayush Soni");
    expect(parsed.text).toContain("TypeScript");
  });
});
