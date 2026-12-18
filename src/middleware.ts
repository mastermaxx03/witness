import { NextResponse, type NextRequest } from "next/server";
import { canAudit } from "@/lib/audit-access";
export function middleware(request: NextRequest) {
  if (!canAudit(request.headers)) {
    return new NextResponse("Sign in to open WITNESS audits.", {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Basic realm="WITNESS"',
        "Cache-Control": "private, no-store",
      },
    });
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = { matcher: ["/audit/:path*", "/api/discovery/:path*"] };
