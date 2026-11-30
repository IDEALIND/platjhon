import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { DecodedIdToken } from "firebase-admin/auth";
import { canVerifyAdminTokens, getAdminAuth } from "@/lib/firebase/admin";
import type { AppRole } from "@/lib/auth/types";

export class ServerActionError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function jsonRouteError(err: unknown) {
  if (err instanceof ServerActionError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message =
    err instanceof Error ? err.message : "Erro interno ao processar operação.";
  return NextResponse.json({ error: message }, { status: 500 });
}

export interface AuthenticatedCaller {
  uid: string;
  email: string;
  name: string;
  orgId: string;
  role: AppRole | null;
  tutorId: string | null;
  decoded: DecodedIdToken;
}

export async function requireBearerCaller(
  request: NextRequest
): Promise<AuthenticatedCaller> {
  if (!canVerifyAdminTokens()) {
    throw new ServerActionError(
      503,
      "Credenciais Firebase Admin não configuradas no servidor (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY)."
    );
  }

  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    throw new ServerActionError(401, "Autenticação obrigatória.");
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await getAdminAuth().verifyIdToken(match[1], true);
  } catch {
    throw new ServerActionError(401, "Sessão inválida ou expirada.");
  }

  const rawRole = decoded.role;
  const role: AppRole | null =
    rawRole === "owner" || rawRole === "trainer" || rawRole === "tutor"
      ? rawRole
      : null;

  return {
    uid: decoded.uid,
    email: typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "",
    name: typeof decoded.name === "string" ? decoded.name : "",
    orgId: typeof decoded.orgId === "string" ? decoded.orgId : "",
    role,
    tutorId: typeof decoded.tutorId === "string" ? decoded.tutorId : null,
    decoded,
  };
}
