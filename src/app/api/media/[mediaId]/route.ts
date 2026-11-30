import { NextResponse, type NextRequest } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ mediaId: string }> }
) {
  const session = await getServerSession();
  if (!session || !session.orgId) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { mediaId } = await context.params;
  if (!mediaId || mediaId.includes("/")) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }

  const snap = await getAdminDb().collection("mediaBlobs").doc(mediaId).get();
  const data = snap.data();
  if (!snap.exists || !data) {
    return NextResponse.json({ error: "Mídia não encontrada." }, { status: 404 });
  }

  if (data.organizationId !== session.orgId) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const isStaff = session.role === "owner" || session.role === "trainer";
  const scopedTutorId = typeof data.tutorId === "string" ? data.tutorId : null;
  if (
    scopedTutorId &&
    !isStaff &&
    !(session.role === "tutor" && session.tutorId === scopedTutorId)
  ) {
    return NextResponse.json({ error: "Acesso negado ao arquivo do tutor." }, { status: 403 });
  }

  const bytes = Buffer.from(String(data.dataBase64 ?? ""), "base64");
  const mimeType = typeof data.mimeType === "string" ? data.mimeType : "image/webp";

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=86400",
    },
  });
}
