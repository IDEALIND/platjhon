import { NextResponse, type NextRequest } from "next/server";
import { jsonRouteError, requireBearerCaller } from "@/lib/server/auth-guard";
import { syncSessionClaimsServer } from "@/lib/server/firebase-operations";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    const result = await syncSessionClaimsServer(caller);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return jsonRouteError(err);
  }
}
