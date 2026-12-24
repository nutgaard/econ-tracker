import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { decideAccess, LOGIN_PATH } from "@/auth/access";
import { isSignedIn } from "@/auth/session";

export default auth((req) => {
  switch (decideAccess(req.nextUrl.pathname, isSignedIn(req.auth))) {
    case "allow":
      return NextResponse.next();
    case "unauthorized":
      return NextResponse.json({ error: "Krever innlogging" }, { status: 401 });
    case "login":
      return NextResponse.redirect(new URL(LOGIN_PATH, req.nextUrl));
  }
});

export const config = {
  // Alt unntatt Next.js' egne filer og statiske filer.
  matcher: ["/((?!_next/static/|_next/image/|favicon\\.ico$).*)"],
};
