import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function getAllowedHosts(request: NextRequest): Set<string> {
  const hosts = new Set<string>();
  const forwardedHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (forwardedHost) {
    hosts.add(forwardedHost.split(",")[0].trim().toLowerCase());
  }
  const siteUrl = process.env.SITE_URL;
  if (siteUrl) {
    try {
      hosts.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      // ignore malformed SITE_URL
    }
  }
  return hosts;
}

export function proxy(request: NextRequest) {
  if (MUTATING_METHODS.has(request.method) && request.nextUrl.pathname.startsWith("/api/")) {
    const origin = request.headers.get("origin");
    if (origin) {
      let originHost = "";
      try {
        originHost = new URL(origin).host.toLowerCase();
      } catch {
        originHost = "";
      }
      const allowedHosts = getAllowedHosts(request);
      if (!originHost || !allowedHosts.has(originHost)) {
        return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
      }
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
