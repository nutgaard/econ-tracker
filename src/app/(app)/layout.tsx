import { signOut } from "@/auth";
import { requireUser } from "@/auth/current-user";
import { ActionButton } from "@/ui/ActionButton";
import { Nav, NavLink } from "@/ui/Nav";
import { Page } from "@/ui/Page";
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

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <>
      <TopBar
        nav={
          <Nav>
            <NavLink href="/">Oversikt</NavLink>
            <NavLink href="/manedsavslutning">Månedsavslutning</NavLink>
            <NavLink href="/forbruk">Forbruk</NavLink>
            <NavLink href="/fond">Fond</NavLink>
            <NavLink href="/krypto">Krypto</NavLink>
            <NavLink href="/kontoer">Kontoer</NavLink>
            <NavLink href="/bank">Banken</NavLink>
            <NavLink href="/bolig">Bolig</NavLink>
            <NavLink href="/skatt">Skatt</NavLink>
          </Nav>
        }
        end={
          <>
            {user.email}
            <SignOutButton />
          </>
        }
      />
      <Page>{children}</Page>
    </>
  );
}
