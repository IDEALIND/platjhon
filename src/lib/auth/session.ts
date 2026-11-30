import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  canVerifyAdminTokens,
  getAdminAuth,
  hasServiceAccountCredentials,
} from "@/lib/firebase/admin";
import {
  getDefaultRouteForRole,
  type AppRole,
  type SessionUser,
} from "@/lib/auth/types";

export const SESSION_COOKIE_NAME = "jdt_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 dias

function normalizeRole(value: unknown): AppRole | null {
  if (value === "owner" || value === "trainer" || value === "tutor") {
    return value;
  }
  return null;
}

export function mapDecodedTokenToSessionUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
  orgId?: unknown;
  role?: unknown;
  tutorId?: unknown;
  memberId?: unknown;
}): SessionUser {
  return {
    uid: decoded.uid,
    email: typeof decoded.email === "string" ? decoded.email : null,
    displayName: typeof decoded.name === "string" ? decoded.name : null,
    orgId: typeof decoded.orgId === "string" ? decoded.orgId : null,
    role: normalizeRole(decoded.role),
    tutorId: typeof decoded.tutorId === "string" ? decoded.tutorId : null,
    memberId: typeof decoded.memberId === "string" ? decoded.memberId : null,
  };
}

export async function verifySessionCookieValue(
  cookieValue: string
): Promise<SessionUser | null> {
  if (!cookieValue || !canVerifyAdminTokens()) {
    return null;
  }

  try {
    const adminAuth = getAdminAuth();
    const decoded = hasServiceAccountCredentials()
      ? await adminAuth.verifySessionCookie(cookieValue, true)
      : await adminAuth.verifyIdToken(cookieValue);

    return mapDecodedTokenToSessionUser(decoded);
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!cookieValue) return null;
  return verifySessionCookieValue(cookieValue);
}

export async function requirePortalSession(
  allowedRoles: AppRole[],
  redirectOnMissingTo = "/login"
): Promise<SessionUser> {
  const session = await getServerSession();

  if (!session) {
    redirect(redirectOnMissingTo);
  }

  if (!session.role || !session.orgId) {
    redirect("/primeiro-acesso?vinculo=pendente");
  }

  if (!allowedRoles.includes(session.role)) {
    redirect(getDefaultRouteForRole(session.role));
  }

  return session;
}
