import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { syncAuthUserRecord } from "@/lib/auth/session";

const registerSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(120),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(128, "Password is too long"),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid registration details.",
      },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const fullName = parsed.data.fullName;
  const password = parsed.data.password;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
    },
  });

  if (error) {
    const isDuplicate =
      error.message.toLowerCase().includes("already") ||
      error.message.toLowerCase().includes("registered") ||
      error.status === 422;

    return NextResponse.json(
      {
        error: isDuplicate
          ? "An account with this email already exists. Please sign in instead."
          : error.message,
      },
      { status: isDuplicate ? 409 : 400 }
    );
  }

  if (!data.user) {
    return NextResponse.json(
      { error: "Unable to create user account." },
      { status: 500 }
    );
  }

  try {
    await syncAuthUserRecord(data.user);
  } catch (err) {
    console.error("Failed syncing newly registered user:", err);
  }

  return NextResponse.json(
    {
      ok: true,
      userId: data.user.id,
      email: data.user.email,
    },
    { status: 201 }
  );
}
