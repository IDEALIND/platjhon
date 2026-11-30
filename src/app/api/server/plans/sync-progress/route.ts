import { NextResponse, type NextRequest } from "next/server";
import { jsonRouteError, requireBearerCaller } from "@/lib/server/auth-guard";
import { syncExerciseCompletionProgressServer } from "@/lib/server/firebase-operations";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    const body = (await request.json().catch(() => ({}))) as {
      planId?: string;
      planExerciseId?: string;
    };
    const result = await syncExerciseCompletionProgressServer(caller, body);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return jsonRouteError(err);
  }
}
