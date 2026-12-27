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
