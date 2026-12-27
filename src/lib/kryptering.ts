// Krypterer bankens refresh token før det lagres (ADR 0006). Tokenet kan også
// flytte penger, så det skal aldri ligge i klartekst i databasen eller i en logg.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITME = "aes-256-gcm";
const VERSJON = "v1";
const IV_BYTE = 12;
const TAG_BYTE = 16;

/** En AES-256-nøkkel lest fra BANK_TOKEN_KEY. */
export type Nokkel = { readonly bytes: Buffer };

/** Leser nøkkelen fra base64 (openssl rand -base64 32). Kaster når den mangler eller har feil lengde. */
export function lesNokkel(base64: string | undefined): Nokkel {
  if (!base64) throw new Error("BANK_TOKEN_KEY mangler");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length !== 32) throw new Error("BANK_TOKEN_KEY må være 32 byte i base64");
  return { bytes };
}

/** «v1:<base64 av iv, kryptert tekst og autentiseringstag>». Ny tilfeldig iv hver gang. */
export function krypter(tekst: string, { bytes }: Nokkel): string {
  const iv = randomBytes(IV_BYTE);
  const cipher = createCipheriv(ALGORITME, bytes, iv);
  const kryptert = Buffer.concat([cipher.update(tekst, "utf8"), cipher.final()]);
  return `${VERSJON}:${Buffer.concat([iv, kryptert, cipher.getAuthTag()]).toString("base64")}`;
}

/** Kaster når nøkkelen er feil eller teksten er endret. */
export function dekrypter(kryptert: string, { bytes }: Nokkel): string {
  const [versjon, innhold] = kryptert.split(":");
  if (versjon !== VERSJON || !innhold) throw new Error("Ukjent format på kryptert token");
  const data = Buffer.from(innhold, "base64");
  if (data.length < IV_BYTE + TAG_BYTE) throw new Error("Ukjent format på kryptert token");
  const decipher = createDecipheriv(ALGORITME, bytes, data.subarray(0, IV_BYTE));
  decipher.setAuthTag(data.subarray(data.length - TAG_BYTE));
  return Buffer.concat([decipher.update(data.subarray(IV_BYTE, data.length - TAG_BYTE)), decipher.final()]).toString("utf8");
}
