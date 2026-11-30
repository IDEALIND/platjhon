import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  canVerifyAdminTokens,
  getAdminAuth,
  hasServiceAccountCredentials,
} from "@/lib/firebase/admin";
import {
  getServerSession,
  mapDecodedTokenToSessionUser,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/session";

const createSessionSchema = z.object({
  idToken: z.string().min(20, "Token inválido."),
});

export async function GET() {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }
  return NextResponse.json({ authenticated: true, user }, { status: 200 });
}

function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
  }
  return request.nextUrl.protocol === "https:";
}

export async function POST(request: NextRequest) {
  if (!canVerifyAdminTokens()) {
    return NextResponse.json(
      {
        error:
          "Credenciais Firebase Admin não configuradas no servidor. Defina FIREBASE_CLIENT_EMAIL e FIREBASE_PRIVATE_KEY ou ative os emuladores locais.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload de sessão inválido." },
        { status: 400 }
      );
    }

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(parsed.data.idToken, true);
    const user = mapDecodedTokenToSessionUser(decoded);

    const useOfficialSessionCookie = hasServiceAccountCredentials();
    const cookieValue = useOfficialSessionCookie
      ? await adminAuth.createSessionCookie(parsed.data.idToken, {
          expiresIn: SESSION_MAX_AGE_SECONDS * 1000,
        })
      : parsed.data.idToken;

    const maxAge = useOfficialSessionCookie ? SESSION_MAX_AGE_SECONDS : 3600;

    const response = NextResponse.json({ ok: true, user }, { status: 200 });
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: cookieValue,
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge,
    });

    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha ao validar token de autenticação.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const current = await getServerSession();
    if (current && canVerifyAdminTokens()) {
      try {
        await getAdminAuth().revokeRefreshTokens(current.uid);
      } catch {
        // Ignora erro caso token já tenha expirado no emulador
      }
    }
  } finally {
    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 0,
    });
    return response;
  }
}
