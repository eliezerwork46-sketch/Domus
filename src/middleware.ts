import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/brand/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname.endsWith(".svg")
  ) {
    return NextResponse.next();
  }

  if (process.env.SUPABASE_ENFORCE_AUTH === "true" && !pathname.startsWith("/api/cron")) {
    const hasSession =
      req.cookies.has("domus_family_session") ||
      Array.from(req.cookies.getAll()).some((c) => c.name.includes("-auth-token"));

    if (!hasSession) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/login";
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
