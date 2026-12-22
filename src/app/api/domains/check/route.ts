import { NextRequest, NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/domains/classifier";
import { classifyDomainFromDb } from "@/lib/domains/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const emailParam = req.nextUrl.searchParams.get("email") || "";
  const parsed = normalizeEmail(emailParam);
  if (!parsed.valid) {
    return NextResponse.json(
      { error: parsed.error || "Invalid email address." },
      { status: 400 }
    );
  }

  try {
    const classification = await classifyDomainFromDb(parsed.domain);
    return NextResponse.json({
      email: parsed.email,
      ...classification,
    });
  } catch (err) {
    console.error("Domain check error:", err);
    return NextResponse.json(
      { error: "Unable to classify domain right now." },
      { status: 500 }
    );
  }
}
