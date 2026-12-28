import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { checkRateLimit } from "@/lib/email/quota";
import { translateText } from "@/lib/i18n/translate-text";

export const dynamic = "force-dynamic";

const translateSchema = z.object({
  text: z.string().trim().min(1, "Text is required.").max(5000),
  target: z.enum(["en", "zh"]),
  source: z.enum(["en", "zh", "auto"]).optional().default("auto"),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = translateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid translation request." },
      { status: 400 }
    );
  }

  try {
    const rate = await checkRateLimit(`tr:u:${auth.user.id}`, 30, 600);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Translation rate limit reached. Please retry in ${rate.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    const result = await translateText(
      parsed.data.text,
      parsed.data.target,
      parsed.data.source
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/translate error:", err);
    return NextResponse.json(
      { error: "Translation service temporarily unavailable." },
      { status: 502 }
    );
  }
}
