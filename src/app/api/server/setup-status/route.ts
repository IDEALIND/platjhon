import { NextResponse } from "next/server";
import { isPlatformInitializedServer } from "@/lib/server/firebase-operations";

export async function GET() {
  const initialized = await isPlatformInitializedServer();
  return NextResponse.json(
    { initialized },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
