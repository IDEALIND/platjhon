import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "jdt_session";

function applySecurityHeaders(response: NextResponse) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

function redirectToLogin(request: NextRequest, pathname: string) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return applySecurityHeaders(NextResponse.redirect(loginUrl));
}

/**
 * Proxy leve (compatível com Vercel e Node.js):
 * - Aplica headers de segurança em todas as rotas.
 * - Redireciona acessos sem cookie de sessão em /admin/* e /tutor/* para /login.
 * - A verificação criptográfica completa do cookie e RBAC ocorre nos Server Layouts
 *   (requirePortalSession) e nas rotas /api/server/*.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const isAdminRoute = pathname.startsWith("/admin");
  const isTutorRoute = pathname.startsWith("/tutor");

  if (!isAdminRoute && !isTutorRoute) {
    return applySecurityHeaders(NextResponse.next());
  }

  if (!sessionCookie) {
    return redirectToLogin(request, pathname);
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
