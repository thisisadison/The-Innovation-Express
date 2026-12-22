import { NextResponse } from "next/server";
import { getDatabaseDriver } from "@/db";
import { getEmailProviderName } from "@/lib/email/provider";
import { getStorageProviderName } from "@/lib/storage/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "innovation-express",
    dbDriver: getDatabaseDriver(),
    emailProvider: getEmailProviderName(),
    storageProvider: getStorageProviderName(),
    timestamp: new Date().toISOString(),
  });
}
