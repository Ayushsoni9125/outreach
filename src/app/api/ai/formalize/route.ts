import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { formalizeProfileTextWithAi } from "@/lib/ai/ai.service";

const FormalizeSchema = z.object({
  text: z.string().trim().min(3, "Please enter a few words to formalize.").max(2000),
  field: z.enum(["headline", "bio", "experience", "project"]).default("bio"),
});

export async function POST(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = FormalizeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const result = await formalizeProfileTextWithAi(parsed.data.text, parsed.data.field);
  return NextResponse.json(result);
}
