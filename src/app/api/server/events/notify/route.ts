import { NextResponse, type NextRequest } from "next/server";
import { jsonRouteError, requireBearerCaller } from "@/lib/server/auth-guard";
import { dispatchDomainNotificationEvent } from "@/lib/server/firebase-operations";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    const body = (await request.json().catch(() => ({}))) as {
      eventType?: string;
      entityId?: string;
    };
    if (body.eventType && body.entityId) {
      await dispatchDomainNotificationEvent(caller, {
        eventType: body.eventType,
        entityId: body.entityId,
      });
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return jsonRouteError(err);
  }
}
