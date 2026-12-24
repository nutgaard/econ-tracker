import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { isSignedIn } from "@/auth/session";
import { Brand } from "@/ui/Brand";
import { ActionButton } from "@/ui/ActionButton";
import { Card } from "@/ui/Card";
import { Page } from "@/ui/Page";
import { Stack } from "@/ui/Stack";
import { Warning } from "@/ui/Warning";

type Provider = "github" | "google";

const errorText = (error: string) =>
  error === "AccessDenied" ? "Denne kontoen har ikke tilgang." : "Innloggingen feilet. Prøv igjen.";

type SignInButtonProps = { provider: Provider; children: string };

function SignInButton({ provider, children }: SignInButtonProps) {
  async function signInWithProvider() {
    "use server";
    await signIn(provider, { redirectTo: "/" });
  }
  return (
    <ActionButton action={signInWithProvider} variant="ghost" block>
      {children}
    </ActionButton>
  );
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (isSignedIn(await auth())) redirect("/");
  const { error } = await searchParams;

  return (
    <Page narrow>
      <Brand />
      {typeof error === "string" && <Warning>{errorText(error)}</Warning>}
      <Card title="Logg inn">
        <Stack>
          <SignInButton provider="github">Logg inn med GitHub</SignInButton>
          <SignInButton provider="google">Logg inn med Google</SignInButton>
        </Stack>
      </Card>
    </Page>
  );
}
