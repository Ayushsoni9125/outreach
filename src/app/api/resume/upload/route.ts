import { NextResponse } from "next/server";

export const maxDuration = 60;
import { eq } from "drizzle-orm";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { extractStructuredResumeWithAi } from "@/lib/ai/ai.service";
import { getDb, schema } from "@/lib/db";
import { extractTextFromPdfBuffer } from "@/lib/resume/pdf-parser";
import {
  uploadPrivateResume,
  validateResumeFileMeta,
} from "@/lib/supabase/storage";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;
  const userId = auth.context.appUser.id;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please attach a PDF resume file." },
      { status: 400 }
    );
  }

  const validationError = validateResumeFileMeta(
    file.name,
    file.type || "application/pdf",
    file.size
  );
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  let storageMeta: { bucketName: string; storagePath: string };
  try {
    storageMeta = await uploadPrivateResume({
      userId,
      fileName: file.name,
      buffer,
      mimeType: file.type || "application/pdf",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to store resume securely.",
      },
      { status: 500 }
    );
  }

  const db = getDb();
  const [resumeFile] = await db
    .insert(schema.resumeFiles)
    .values({
      userId,
      fileName: file.name,
      storageBucket: storageMeta.bucketName,
      storagePath: storageMeta.storagePath,
      mimeType: file.type || "application/pdf",
      fileSizeBytes: file.size,
      parseStatus: "uploaded",
    })
    .returning();

  let extractedText = "";
  try {
    const parsedPdf = await extractTextFromPdfBuffer(buffer);
    extractedText = parsedPdf.text;

    await db
      .update(schema.resumeFiles)
      .set({
        extractedText,
        parseStatus: "parsed",
        updatedAt: new Date(),
      })
      .where(eq(schema.resumeFiles.id, resumeFile.id));
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to extract text from PDF.";
    await db
      .update(schema.resumeFiles)
      .set({
        parseStatus: "failed",
        parseError: message,
        updatedAt: new Date(),
      })
      .where(eq(schema.resumeFiles.id, resumeFile.id));

    return NextResponse.json(
      {
        error: message,
        resumeFile: { ...resumeFile, parseStatus: "failed", parseError: message },
        canEnterManually: true,
      },
      { status: 422 }
    );
  }

  try {
    const aiResult = await extractStructuredResumeWithAi(extractedText);
    const [extraction] = await db
      .insert(schema.resumeExtractions)
      .values({
        userId,
        resumeFileId: resumeFile.id,
        provider: aiResult.provider,
        model: aiResult.model,
        extractedData: aiResult.data,
        status: "pending_review",
      })
      .returning();

    return NextResponse.json({
      resumeFile: { ...resumeFile, parseStatus: "parsed" },
      extraction,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "AI extraction failed. Your resume is saved, and you can enter your profile details manually.";

    const [failedExtraction] = await db
      .insert(schema.resumeExtractions)
      .values({
        userId,
        resumeFileId: resumeFile.id,
        provider: process.env.AI_PROVIDER || "ollama",
        model: process.env.OLLAMA_MODEL || "qwen2.5:3b",
        status: "failed",
        errorMessage: message,
      })
      .returning();

    return NextResponse.json(
      {
        error: message,
        resumeFile: { ...resumeFile, parseStatus: "parsed" },
        extraction: failedExtraction,
        canEnterManually: true,
      },
      { status: 207 }
    );
  }
}
