// Opptatte svar fra SpareBank 1 «Personlig klient», med oppdiktede verdier.
// Formen følger utviklerportalen. Rett den inn etter første ekte kall (ADR 0006),
// uten personlige data.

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

/** Fornyelse der banken gir et nytt refresh token. */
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

/** Kontoene, med en brukskonto, en sparekonto, et kredittkort og en konto i euro. */
export const kontosvar = {
  accounts: [
    {
      key: "nokkel-brukskonto",
      accountNumber: "00000000001",
      iban: "NO0000000000001",
      name: "Brukskonto",
      description: "Brukskonto",
      balance: 12345.67,
      availableBalance: 12000,
      currencyCode: "NOK",
      type: "USER",
      productType: "CURRENT",
    },
    {
      key: "nokkel-sparekonto",
      accountNumber: "00000000002",
      name: "Sparekonto",
      balance: "50000.00",
      currencyCode: "NOK",
      type: "USER",
      productType: "SAVINGS",
    },
    {
      key: "nokkel-kredittkort",
      accountNumber: "00000000003",
      name: "Kredittkort",
      balance: -2500.5,
      currencyCode: "NOK",
      type: "CREDITCARD",
    },
    {
      key: "nokkel-euro",
      accountNumber: "00000000004",
      name: "Valutakonto",
      balance: 100,
      currencyCode: "EUR",
      type: "USER",
    },
  ],
};
