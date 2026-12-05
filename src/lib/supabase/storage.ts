import crypto from "node:crypto";
import { getServerEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ["application/pdf"];

export function validateResumeFileMeta(fileName: string, mimeType: string, sizeBytes: number) {
  if (!fileName.toLowerCase().endsWith(".pdf")) {
    return "Only PDF files (.pdf) are supported for resume upload.";
  }
  if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
    return "Invalid file MIME type. Please upload a valid PDF document.";
  }
  if (sizeBytes <= 0) {
    return "Uploaded file is empty.";
  }
  if (sizeBytes > MAX_RESUME_BYTES) {
    return "Resume file exceeds the 5 MB size limit.";
  }
  return null;
}

export async function ensurePrivateResumeBucket() {
  const env = getServerEnv();
  const bucketName = env.SUPABASE_STORAGE_BUCKET;
  const admin = createSupabaseAdminClient();

  const { data: buckets, error: listError } = await admin.storage.listBuckets();
  if (listError) {
    throw new Error(`Unable to inspect storage buckets: ${listError.message}`);
  }

  const existing = buckets?.find((b) => b.name === bucketName);
  if (!existing) {
    const { error: createError } = await admin.storage.createBucket(bucketName, {
      public: false,
      fileSizeLimit: MAX_RESUME_BYTES,
      allowedMimeTypes: ALLOWED_MIME_TYPES,
    });
    if (createError) {
      throw new Error(`Failed to create private storage bucket: ${createError.message}`);
    }
  } else if (existing.public) {
    await admin.storage.updateBucket(bucketName, {
      public: false,
      fileSizeLimit: MAX_RESUME_BYTES,
      allowedMimeTypes: ALLOWED_MIME_TYPES,
    });
  }

  return bucketName;
}

export async function uploadPrivateResume(params: {
  userId: string;
  fileName: string;
  buffer: Buffer;
  mimeType: string;
}) {
  const bucketName = await ensurePrivateResumeBucket();
  const admin = createSupabaseAdminClient();

  const safeBaseName = params.fileName
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const storagePath = `${params.userId}/${crypto.randomUUID()}-${safeBaseName || "resume.pdf"}`;

  const { error } = await admin.storage
    .from(bucketName)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Resume upload to private storage failed: ${error.message}`);
  }

  return { bucketName, storagePath };
}

export async function createPrivateResumeSignedUrl(
  bucketName: string,
  storagePath: string,
  userId: string
) {
  if (!storagePath.startsWith(`${userId}/`)) {
    throw new Error("Forbidden: cannot access another user's private resume.");
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from(bucketName)
    .createSignedUrl(storagePath, 60);

  if (error || !data?.signedUrl) {
    throw new Error(`Failed to create signed resume URL: ${error?.message || "unknown error"}`);
  }

  return data.signedUrl;
}

export async function deletePrivateResume(
  bucketName: string,
  storagePath: string,
  userId: string
) {
  if (!storagePath.startsWith(`${userId}/`)) {
    throw new Error("Forbidden: cannot delete another user's private resume.");
  }
  const admin = createSupabaseAdminClient();
  const { error } = await admin.storage.from(bucketName).remove([storagePath]);
  if (error) {
    throw new Error(`Failed to remove resume from storage: ${error.message}`);
  }
}
