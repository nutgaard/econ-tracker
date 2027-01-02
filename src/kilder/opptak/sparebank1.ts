// Opptatte svar fra SpareBank 1 «Personlig klient», med oppdiktede verdier.
// Formen følger utviklerportalen: OAuth-veiledningen og Swagger-definisjonen
// for Accounts v5 (AccountListDTO). Rett den inn etter første ekte kall
// (ADR 0006), uten personlige data.

/** Tokenveksling: autorisasjonskoden byttes mot tilgangstoken og refresh token. */
export const tokensvar = {
  access_token: "tilgang-1",
  token_type: "Bearer",
  expires_in: 599,
  refresh_token: "fornyelse-1",
  refresh_token_expires_in: 31_535_999,
  refresh_token_absolute_expires_in: 31_535_999,
  state: "tilstand-1",
};

/** Fornyelse der banken gir et nytt refresh token, slik veiledningen viser. */
export const fornyelseMedNyttRefreshToken = {
  access_token: "tilgang-2",
  token_type: "Bearer",
  expires_in: 599,
  refresh_token: "fornyelse-2",
  refresh_token_expires_in: 31_535_999,
  refresh_token_absolute_expires_in: 31_000_000,
};

/** Fornyelse der banken bare gir et nytt tilgangstoken. */
export const fornyelseUtenRefreshToken = {
  access_token: "tilgang-3",
  token_type: "Bearer",
  expires_in: 599,
};

/** Ugyldig eller utløpt refresh token. */
export const ugyldigGrant = { error: "invalid_grant", error_description: "Invalid refresh token" };

const egenskaper = {
  hasAccess: true,
  isAksjesparekonto: false,
  isBlocked: false,
  isOwned: true,
  isSavingsAccount: false,
};

/** Kontoene: en brukskonto, en sparekonto, et kredittkort og en konto i euro. */
export const kontosvar = {
  errors: [],
  accounts: [
    {
      key: "nokkel-brukskonto",
      accountNumber: "kontonummer-1",
      iban: "NO0000000000001",
      name: "Brukskonto",
      description: "Brukskonto",
      balance: 12345.67,
      availableBalance: 12000,
      currencyCode: "NOK",
      owner: { name: "Ola Nordmann", firstName: "Ola", lastName: "Nordmann", type: "personal" },
      productType: "LOCDEPOSIT",
      type: "USER",
      productId: "0001",
      descriptionCode: "0001",
      accountProperties: egenskaper,
    },
    {
      key: "nokkel-sparekonto",
      accountNumber: "kontonummer-2",
      iban: "NO0000000000002",
      name: "Sparekonto",
      balance: 50000,
      availableBalance: 50000,
      currencyCode: "NOK",
      productType: "LOCDEPOSIT",
      type: "SAVING",
      accountProperties: { ...egenskaper, isSavingsAccount: true },
    },
    {
      key: "nokkel-kredittkort",
      accountNumber: "K0000000003",
      iban: "",
      name: "1234 56** **** 7890",
      description: "Eksempelkort",
      balance: -2500.5,
      availableBalance: -2500.5,
      currencyCode: "NOK",
      productType: "UNKNOWN",
      type: "CREDITCARD",
      creditCardAccountID: "0000003",
      creditCardCreditLimit: 20000,
      accountProperties: egenskaper,
    },
    {
      key: "nokkel-euro",
      accountNumber: "kontonummer-4",
      iban: "NO0000000000004",
      name: "Valutakonto",
      balance: 100,
      availableBalance: 100,
      currencyCode: "EUR",
      productType: "CURDEPOSIT",
      type: "USER",
      accountProperties: egenskaper,
    },
  ],
};

/**
 * Transaksjonene på brukskontoen (Transactions v1), med feltene slik de kom ved
 * første ekte henting. `date` er millisekunder i UTC: det første kjøpet er
 * 1. desember i norsk tid, gjort i euro. `amount` er i kontoens valuta, og
 * `currencyCode` er valutaen kjøpet ble gjort i. Den siste er reservert og
 * skal ikke lagres.
 */
export const transaksjonssvar = {
  errors: [],
  transactions: [
    {
      id: "kryptert-id-1",
      nonUniqueId: "ref-1",
      description: "*1234 30.11 NOK 45.00 KAFFEBAR SENTRUM",
      cleanedDescription: "Kaffebar Sentrum",
      accountName: "Brukskonto",
      accountKey: "nokkel-brukskonto",
      amount: -45,
      currencyAmount: -4,
      accountCurrency: "NOK",
      date: Date.UTC(2026, 10, 30, 23, 30),
      typeCode: "VARER",
      typeText: "Varekjøp",
      currencyCode: "EUR",
      bookingStatus: "BOOKED",
      mcc: "5814",
      source: "HISTORIC",
    },
    {
      id: "kryptert-id-2",
      nonUniqueId: "ref-2",
      description: "Lønn",
      cleanedDescription: "Lønn",
      accountKey: "nokkel-brukskonto",
      amount: 30000,
      accountCurrency: "NOK",
      date: Date.UTC(2026, 11, 15, 12, 0),
      typeCode: "LØNN",
      typeText: "Lønn",
      currencyCode: "NOK",
      bookingStatus: "BOOKED",
      // Motkontoens navn kommer med den gamle 7-bits norske kodingen: ] er Å og \ er Ø.
      remoteAccountName: "ARBEIDSGIVER P] SJ\\EN AS",
      remoteAccountNumber: "kontonummer-5",
      source: "RECENT",
    },
    {
      id: "kryptert-id-3",
      nonUniqueId: "ref-3",
      description: "Overføring",
      accountKey: "nokkel-brukskonto",
      amount: -1000,
      accountCurrency: "NOK",
      date: Date.UTC(2026, 11, 16, 8, 0),
      currencyCode: "NOK",
      bookingStatus: "BOOKED",
      source: "RECENT",
    },
    {
      id: "kryptert-id-4",
      nonUniqueId: "ref-4",
      description: "*1234 17.12 NOK 199.00 NETTBUTIKK",
      cleanedDescription: "Nettbutikk",
      accountKey: "nokkel-brukskonto",
      amount: -199,
      date: Date.UTC(2026, 11, 17, 10, 0),
      typeCode: "VARER",
      currencyCode: "NOK",
      bookingStatus: "PENDING",
      source: "RECENT",
    },
  ],
};
