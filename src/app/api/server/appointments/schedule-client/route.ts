import { NextResponse, type NextRequest } from "next/server";
import { jsonRouteError, requireBearerCaller } from "@/lib/server/auth-guard";
import { createRecurringScheduleServer } from "@/lib/server/firebase-operations";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    const body = (await request.json().catch(() => ({}))) as {
      tutorId?: string;
      dogId?: string;
      modality?: "in_person" | "online";
      startTime?: string;
      durationMinutes?: number;
      daysOfWeek?: number[];
      startDateStr?: string;
      untilDateStr?: string;
      locationNotes?: string | null;
      staffNotes?: string | null;
    };

    const result = await createRecurringScheduleServer(caller, body);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return jsonRouteError(err);
  }
}
