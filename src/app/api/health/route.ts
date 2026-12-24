import { auth } from "@/auth";
import { isSignedIn } from "@/auth/session";
import { checkDatabase } from "@/db";

export async function GET() {
  // Proxy avviser uinnloggede, men ruten sjekker også selv.
  if (!isSignedIn(await auth())) {
    return Response.json({ error: "Krever innlogging" }, { status: 401 });
  }
  const database = await checkDatabase();
  return Response.json({ database }, { status: database === "ok" ? 200 : 503 });
}
