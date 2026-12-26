import { describe, expect, test } from "bun:test";
import { decideAccess } from "./access";

describe("decideAccess", () => {
  test("sender en uinnlogget bruker av en side til innlogging", () => {
    expect(decideAccess("/", false)).toBe("login");
  });

  test("svarer 401 til en uinnlogget bruker av en API-rute", () => {
    expect(decideAccess("/api/health", false)).toBe("unauthorized");
    expect(decideAccess("/api", false)).toBe("unauthorized");
  });

  test("behandler en side som bare begynner med «api» som en side", () => {
    expect(decideAccess("/apiside", false)).toBe("login");
  });

  test("slipper hvem som helst inn på innloggingssiden og innloggingsrutene", () => {
    expect(decideAccess("/login", false)).toBe("allow");
    expect(decideAccess("/api/auth/signin/github", false)).toBe("allow");
    expect(decideAccess("/api/auth/callback/google", false)).toBe("allow");
  });

  test("åpner ikke stier som bare ligner på de offentlige", () => {
    expect(decideAccess("/login-hemmelig", false)).toBe("login");
    expect(decideAccess("/api/authx", false)).toBe("unauthorized");
  });

  test("slipper en innlogget bruker inn på sider og API-ruter", () => {
    expect(decideAccess("/", true)).toBe("allow");
    expect(decideAccess("/api/health", true)).toBe("allow");
  });
});

describe("decideAccess for cron", () => {
  test("slipper cron-rutene gjennom proxyen, siden de sjekker hemmeligheten selv", () => {
    expect(decideAccess("/api/cron/daily", false)).toBe("allow");
    expect(decideAccess("/api/cronx", false)).toBe("unauthorized");
  });
});
