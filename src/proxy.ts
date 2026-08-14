import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const mustChangePassword = req.nextauth.token?.mustChangePassword;
    const path = req.nextUrl.pathname;

    if (mustChangePassword && path !== "/change-password") {
      return NextResponse.redirect(new URL("/change-password", req.url));
    }

    if (!mustChangePassword && path === "/change-password") {
      return NextResponse.redirect(new URL("/", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
    secret: process.env.NEXTAUTH_SECRET || "apex-building-accessories-secret-2026-brixco",
  }
);

export const config = {
  matcher: [
    "/((?!login|api/auth|api/settings/password|_next/static|_next/image|favicon.ico|building_accessories_bg.png).*)",
  ],
};
