import { NextResponse, type NextRequest } from "next/server";
import { jsonRouteError, requireBearerCaller } from "@/lib/server/auth-guard";
import { confirmAppointmentServer } from "@/lib/server/firebase-operations";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    const body = (await request.json().catch(() => ({}))) as {
      appointmentId?: string;
      trainerUid?: string | null;
      meetingUrl?: string | null;
      locationNotes?: string | null;
      staffNotes?: string | null;
      recurrence?: {
        daysOfWeek?: number[];
        untilDateStr?: string;
      } | null;
    };
    const result = await confirmAppointmentServer(caller, body);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return jsonRouteError(err);
  }
}
