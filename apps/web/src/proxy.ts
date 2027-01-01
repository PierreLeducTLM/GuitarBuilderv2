import type { NextRequest } from "next/server";
import { classifyPath, DEFAULT_ROUTE, safeNextPath, signInUrl } from "@/lib/routes";
import { sharedAccount } from "@/lib/sharedAccount";
import { needsPin, PIN_COOKIE, sharedPin } from "@/lib/sharedPin";
import { redirectWithSession, updateSession } from "@/lib/supabase/proxy";

/**
 * The access gate (app-shell: Authenticated Access Gate, Public Build Story Route,
 * Default and Unknown Route Redirects). Refreshes the session on every request, then:
 * story pages are public; everything else needs a session; "/" and unknown paths go
 * to /builds. With a shared account configured, a visitor without a session is signed
 * in to it instead of being shown the sign-in screen, unless it has a PIN: then a session
 * of the shared account only counts on a device that entered it (user-auth: PIN Sign-In). The admin-only rule needs the
 * role and is applied by the admin layout.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const kind = classifyPath(pathname);
  if (kind === "story" || kind === "authCallback") return (await updateSession(request)).response;

  const account = sharedAccount();
  const pin = sharedPin();
  const session = await updateSession(request, pin ? null : account);
  const { response } = session;
  const proof = request.cookies.get(PIN_COOKIE)?.value;
  const userId = needsPin(pin, session.email, proof) ? null : session.userId;

  if (kind === "signIn") {
    if (!userId) return response;
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    return redirectWithSession(new URL(next, request.url), response);
  }

  if (!userId) {
    return redirectWithSession(new URL(signInUrl(`${pathname}${search}`), request.url), response);
  }

  if (kind === "root" || kind === "unknown") {
    return redirectWithSession(new URL(DEFAULT_ROUTE, request.url), response);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except Next.js internals and static files.
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest|woff2?|ttf)$).*)",
  ],
};
