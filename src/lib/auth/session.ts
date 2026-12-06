import { cache } from "react";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { getDb, schema } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthenticatedContext {
  authUser: SupabaseUser;
  appUser: typeof schema.users.$inferSelect;
}

export function sanitizeRedirectPath(nextPath: string | null | undefined): string {
  if (!nextPath) return "/dashboard";
  if (!nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/dashboard";
  }
  return nextPath;
}

export async function syncAuthUserRecord(authUser: SupabaseUser) {
  const db = getDb();
  const email = authUser.email?.trim().toLowerCase();
  if (!email) {
    throw new Error("Authenticated user does not have a verified email address.");
  }

  const fullName =
    (authUser.user_metadata?.full_name as string | undefined) ??
    (authUser.user_metadata?.name as string | undefined) ??
    email.split("@")[0];
  const avatarUrl =
    (authUser.user_metadata?.avatar_url as string | undefined) ??
    (authUser.user_metadata?.picture as string | undefined) ??
    null;

  const existing = await db.query.users.findFirst({
    where: eq(schema.users.id, authUser.id),
  });

  if (!existing) {
    const [inserted] = await db
      .insert(schema.users)
      .values({
        id: authUser.id,
        email,
        fullName,
        avatarUrl,
        onboardingCompleted: false,
      })
      .onConflictDoUpdate({
        target: schema.users.id,
        set: {
          email,
          fullName,
          avatarUrl,
          updatedAt: new Date(),
        },
      })
      .returning();

    await db
      .insert(schema.userProfiles)
      .values({
        userId: authUser.id,
        fullName,
        email,
      })
      .onConflictDoNothing({ target: schema.userProfiles.userId });

    return inserted;
  }

  const nextFullName = existing.fullName || fullName;
  const nextAvatar = avatarUrl ?? existing.avatarUrl;
  const unchanged =
    existing.email === email &&
    existing.fullName === nextFullName &&
    existing.avatarUrl === nextAvatar;

  if (unchanged) {
    return existing;
  }

  const [updated] = await db
    .update(schema.users)
    .set({
      email,
      fullName: nextFullName,
      avatarUrl: nextAvatar,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, authUser.id))
    .returning();

  return updated;
}

export const getAuthenticatedContext = cache(
  async (): Promise<AuthenticatedContext | null> => {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    const appUser = await syncAuthUserRecord(user);
    return { authUser: user, appUser };
  }
);

export async function requireAuthenticatedPage(): Promise<AuthenticatedContext> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login?reason=session_expired");
  }
  return ctx;
}

export async function requireAuthenticatedApi(): Promise<
  | { ok: true; context: AuthenticatedContext }
  | { ok: false; response: NextResponse }
> {
  try {
    const ctx = await getAuthenticatedContext();
    if (!ctx) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Authentication required. Please sign in again." },
          { status: 401 }
        ),
      };
    }
    return { ok: true, context: ctx };
  } catch (err) {
    console.error("Auth check failed:", err instanceof Error ? err.message : err);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to verify authentication session." },
        { status: 401 }
      ),
    };
  }
}
