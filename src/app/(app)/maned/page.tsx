import { redirect } from "next/navigation";
import { requireUser } from "@/auth/current-user";
import { erMaaned } from "@/domain/maaned";

/** Tar imot månedsvelgeren på oversikten og sender videre til måneden. */
export default async function VelgMaanedPage({ searchParams }: PageProps<"/maned">) {
  await requireUser();
  const { maaned } = await searchParams;
  redirect(typeof maaned === "string" && erMaaned(maaned) ? `/maned/${maaned}` : "/");
}
