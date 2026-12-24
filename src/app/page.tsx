import { signOut } from "@/auth";
import { requireUser } from "@/auth/current-user";
import { checkDatabase } from "@/db";
import { ActionButton } from "@/ui/ActionButton";
import { Card } from "@/ui/Card";
import { Label } from "@/ui/Label";
import { Page } from "@/ui/Page";
import { Status } from "@/ui/Status";
import { TopBar } from "@/ui/TopBar";

function SignOutButton() {
  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }
  return (
    <ActionButton action={signOutAction} variant="ghost">
      Logg ut
    </ActionButton>
  );
}

export default async function HomePage() {
  const user = await requireUser();
  const database = await checkDatabase();

  return (
    <>
      <TopBar
        end={
          <>
            {user.email}
            <SignOutButton />
          </>
        }
      />
      <Page>
        <Card title="Oversikt">
          <Label>Database</Label>
          {database === "ok" ? (
            <Status tone="ok">Tilkoblet</Status>
          ) : (
            <Status tone="error">Svarer ikke</Status>
          )}
        </Card>
      </Page>
    </>
  );
}
