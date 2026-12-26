import { describe, expect, test } from "bun:test";
import type { Oppsett } from "./oppsett";
import { tolkRegneark } from "./regneark";
import type { Rutenett } from "./rutenett";

const oppsett: Oppsett = {
  kontoer: { Brukskonto: { kategori: "bankinnskudd" }, Fondskonto: { kategori: "finansielle_investeringer" } },
  rabatter: {},
  ekstraRabatter: {},
  fondskonto: "Fondskonto",
  fondskontoer: {},
  kryptorabatt: "aksjefond",
  rettelser: [],
};

const aarsark = (overskrift: string, verdi: number): Rutenett => [
  [" ", overskrift],
  ["Brukskonto", verdi],
  ["Totalt", verdi],
];

const fondskjop: Rutenett = [
  [null, "Fond", "Andeler", "NAV"],
  ["03.02.2030", "Alfa Indeks", 1, 100, null, "Fond", "Oslo Børs Id"],
  [null, null, null, null, null, "Alfa Indeks", "NO0000000001.ALFA-WOMF"],
];

describe("tolkRegneark", () => {
  test("leser alle årsarkene og fondskjøpsarket og hopper over andre ark", () => {
    const resultat = tolkRegneark(
      { "2030": aarsark("Juli 2030", 10), "2031": aarsark("Januar 2031", 20), Fondkjøp: fondskjop, Utvikling: [["År"]] },
      oppsett,
    );
    if (resultat.type === "feil") throw new Error(resultat.feil.join());
    expect(resultat.plan.manedsavslutninger.map((m) => m.maaned)).toEqual(["2030-07", "2031-01"]);
    expect(resultat.plan.fondstransaksjoner).toHaveLength(1);
  });

  test("en feil i et ark blir en feilmelding, ikke et unntak", () => {
    const resultat = tolkRegneark({ "2030": aarsark("Primo", 10), Fondkjøp: fondskjop }, oppsett);
    expect(resultat.type).toBe("feil");
  });

  test("mangler fondskjøpsarket, er det en feil", () => {
    expect(tolkRegneark({ "2030": aarsark("Juli 2030", 10) }, oppsett).type).toBe("feil");
  });
});
