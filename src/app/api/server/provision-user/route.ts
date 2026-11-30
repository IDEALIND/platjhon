import { NextResponse, type NextRequest } from "next/server";
import type { AppRole } from "@/lib/auth/types";
import { jsonRouteError, requireBearerCaller } from "@/lib/server/auth-guard";
import { provisionOrganizationUserServer } from "@/lib/server/firebase-operations";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    const body = (await request.json().catch(() => ({}))) as {
      role?: AppRole;
      email?: string;
      displayName?: string;
      temporaryPassword?: string;
      tutorId?: string;
    };
    const result = await provisionOrganizationUserServer(caller, body);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return jsonRouteError(err);
  }
}
