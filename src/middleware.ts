import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "pt_session";

// Routes that require a signed-in user.
const PROTECTED = ["/capture", "/progression"];
// Routes a signed-in user shouldn't see (auth pages).
const AUTH_PAGES = ["/login", "/register"];

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET ?? "dev-insecure-secret-change-me";
  return new TextEncoder().encode(secret);
}

async function isValid(token?: string): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, getSecret());
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const authed = await isValid(token);

  if (PROTECTED.some((p) => pathname.startsWith(p)) && !authed) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (AUTH_PAGES.some((p) => pathname.startsWith(p)) && authed) {
    const url = req.nextUrl.clone();
    url.pathname = "/capture";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/capture/:path*", "/progression/:path*", "/login", "/register"],
};
