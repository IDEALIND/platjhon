import { NextResponse, type NextRequest } from "next/server";
import { jsonRouteError, requireBearerCaller } from "@/lib/server/auth-guard";
import {
  requestTutorRescheduleServer,
  resolveRescheduleRequestServer,
} from "@/lib/server/firebase-operations";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    const body = (await request.json().catch(() => ({}))) as {
      action?: "request" | "approve" | "reject";
      appointmentId?: string;
      requestedStartIso?: string;
      requestedEndIso?: string;
      reason?: string | null;
      staffNotes?: string | null;
    };

    if (body.action === "request") {
      const result = await requestTutorRescheduleServer(caller, {
        appointmentId: body.appointmentId,
        requestedStartIso: body.requestedStartIso,
        requestedEndIso: body.requestedEndIso,
        reason: body.reason,
      });
      return NextResponse.json(result, { status: 200 });
    }

    if (body.action === "approve" || body.action === "reject") {
      const result = await resolveRescheduleRequestServer(caller, {
        appointmentId: body.appointmentId,
        decision: body.action,
        staffNotes: body.staffNotes,
      });
      return NextResponse.json(result, { status: 200 });
    }

    return NextResponse.json(
      { error: "Ação inválida para reagendamento." },
      { status: 400 }
    );
  } catch (err) {
    return jsonRouteError(err);
  }
}
