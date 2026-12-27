import "server-only";
import { CALLBACK_STI } from "@/domain/bank";

/**
 * Informasjonskapselen som holder tilstanden sendt til banken, så callbacken kan
 * sjekke at svaret hører til en innlogging eieren selv startet.
 */
export const TILSTANDSKAPSEL = {
  navn: "bank_tilstand",
  valg: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax, så den sendes med når banken sender eieren tilbake.
    sameSite: "lax",
    path: CALLBACK_STI,
    // Autorisasjonskoden gjelder i to minutter. Innloggingen får litt mer.
    maxAge: 10 * 60,
  },
} as const;
