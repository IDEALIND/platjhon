import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionCookieValue } from "@/lib/auth/session";

function applySecurityHeaders(response: NextResponse) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
  }
  return request.nextUrl.protocol === "https:";
}

function redirectToLogin(request: NextRequest, pathname: string, clearCookie = false) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  const response = NextResponse.redirect(loginUrl);
  if (clearCookie) {
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 0,
    });
  }
  return applySecurityHeaders(response);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const isAdminRoute = pathname.startsWith("/admin");
  const isTutorRoute = pathname.startsWith("/tutor");

  if (!isAdminRoute && !isTutorRoute) {
    return applySecurityHeaders(NextResponse.next());
  }

  if (!sessionCookie) {
    return redirectToLogin(request, pathname, false);
  }

  const session = await verifySessionCookieValue(sessionCookie);
  if (!session) {
    return redirectToLogin(request, pathname, true);
  }

  if (!session.role || !session.orgId) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/primeiro-acesso?vinculo=pendente", request.url))
    );
  }

  if (isAdminRoute && session.role === "tutor") {
    return applySecurityHeaders(NextResponse.redirect(new URL("/tutor", request.url)));
  }

  if (isTutorRoute && (session.role === "owner" || session.role === "trainer")) {
    return applySecurityHeaders(NextResponse.redirect(new URL("/admin", request.url)));
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
