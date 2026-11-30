import { NextResponse, type NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  jsonRouteError,
  requireBearerCaller,
  ServerActionError,
} from "@/lib/server/auth-guard";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

const ALLOWED_SCOPES = new Set([
  "brand",
  "dogs",
  "evaluations",
  "exercises",
  "services",
  "tasks",
  "videos",
]);

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    if (!caller.orgId || !caller.role) {
      throw new ServerActionError(403, "Sessão sem organização ou perfil ativo.");
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const scope = String(formData.get("scope") ?? "");
    const rawStoragePath = String(formData.get("storagePath") ?? "");
    const tutorIdRaw = formData.get("tutorId");
    const tutorId =
      typeof tutorIdRaw === "string" && tutorIdRaw.trim() ? tutorIdRaw.trim() : null;

    if (!(file instanceof Blob)) {
      throw new ServerActionError(400, "Arquivo obrigatório.");
    }
    if (!ALLOWED_SCOPES.has(scope)) {
      throw new ServerActionError(400, "Escopo de arquivo inválido.");
    }
    if (!ALLOWED_MIMES.has(file.type)) {
      throw new ServerActionError(400, "Tipo de arquivo não permitido.");
    }
    if (file.size <= 0 || file.size > 700 * 1024) {
      throw new ServerActionError(
        400,
        "Arquivo deve ter até 700 KB no modo gratuito Spark."
      );
    }

    const isStaff = caller.role === "owner" || caller.role === "trainer";
    if (scope === "brand" && caller.role !== "owner") {
      throw new ServerActionError(403, "Apenas o proprietário pode enviar logomarca.");
    }
    if (
      (scope === "dogs" ||
        scope === "evaluations" ||
        scope === "exercises" ||
        scope === "services") &&
      !isStaff
    ) {
      throw new ServerActionError(403, "Permissão exclusiva para equipe técnica.");
    }
    if (
      (scope === "tasks" || scope === "videos") &&
      !isStaff &&
      !(caller.role === "tutor" && tutorId && caller.tutorId === tutorId)
    ) {
      throw new ServerActionError(403, "Permissão negada para este tutor.");
    }

    const expectedPrefix = `organizations/${caller.orgId}/`;
    const storagePath = rawStoragePath.startsWith(expectedPrefix)
      ? rawStoragePath
      : `${expectedPrefix}${scope}/${Date.now()}`;

    const bytes = Buffer.from(await file.arrayBuffer());
    const db = getAdminDb();
    const docRef = await db.collection("mediaBlobs").add({
      organizationId: caller.orgId,
      tutorId,
      scope,
      storagePath,
      mimeType: file.type,
      sizeBytes: bytes.length,
      dataBase64: bytes.toString("base64"),
      createdByUid: caller.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    const forwardedHost = request.headers.get("x-forwarded-host");
    const host = (forwardedHost || request.headers.get("host") || request.nextUrl.host).split(",")[0].trim();
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const proto = (forwardedProto || request.nextUrl.protocol.replace(":", "") || "https").split(",")[0].trim();
    const origin = `${proto}://${host}`;
    return NextResponse.json(
      {
        id: docRef.id,
        url: `${origin}/api/media/${docRef.id}`,
        storagePath,
      },
      { status: 200 }
    );
  } catch (err) {
    return jsonRouteError(err);
  }
}
