// Essai de scripts/essais/mesure-charge.mjs (ligne 356) : node --test scripts/tests/mesure-charge.test.mjs
// Charge, horloge et pause sont simulées : aucune vraie attente, aucun /proc/loadavg lu.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHARGE_MAX, CODE_NON_CONCLUANT, NonConcluant, attendreChargeBasse, mesurerSousCharge } from "../essais/mesure-charge.mjs";

/** Charge simulée : `suite` donne les lectures successives, la dernière se répète. */
function simule(suite) {
  let i = 0;
  let t = 0;
  const pauses = [];
  return {
    lireCharge: () => suite[Math.min(i++, suite.length - 1)],
    dormir: async (ms) => {
      pauses.push(ms);
      t += ms;
    },
    maintenant: () => t,
    pauses,
  };
}
const lente = (n) => ({ pire: n });
const juger = (m) => m.pire <= 50;

test("le plafond de charge est 6 et le code non concluant est 3", () => {
  assert.equal(CHARGE_MAX, 6);
  assert.equal(CODE_NON_CONCLUANT, 3);
});

test("charge basse et mesure lente : rouge, sans rejeu", async () => {
  const env = simule([4.5]);
  let essais = 0;
  const r = await mesurerSousCharge({ mesurer: async () => (essais++, lente(80)), juger, ...env });
  assert.equal(r.ok, false);
  assert.equal(r.rejouee, false);
  assert.equal(essais, 1);
  assert.equal(env.pauses.length, 0);
});

test("charge à 10,91 pendant la mesure : rejouée une fois, charge revenue sous 6, la 2e mesure juge", async () => {
  // lectures : avant 4,53, après 10,91 (mesure 1) ; attente : 10,91 puis 5,2 ; avant 5,2, après 5,0 (mesure 2)
  const env = simule([4.53, 10.91, 10.91, 5.2, 5.2, 5.0]);
  const mesures = [lente(120), lente(30)];
  let essais = 0;
  const r = await mesurerSousCharge({ mesurer: async () => mesures[essais++], juger, ...env });
  assert.equal(r.ok, true);
  assert.equal(r.rejouee, true);
  assert.equal(essais, 2);
  assert.ok(env.pauses.length >= 1, "une pause au moins entre deux lectures");
  assert.ok(env.pauses.every((p) => p === 30_000), "relue toutes les 30 s");
});

test("mesurer reçoit false à la première mesure et true au rejeu (c8 défait le fond, oh29 inverse le glisser)", async () => {
  const env = simule([9, 9, 5, 5, 5]);
  const recus = [];
  await mesurerSousCharge({ mesurer: async (rejeu) => (recus.push(rejeu), lente(recus.length === 1 ? 120 : 30)), juger, ...env });
  assert.deepEqual(recus, [false, true]);
});

test("charge qui ne redescend pas en 40 min : non concluant, avec la charge lue, sans 2e mesure", async () => {
  const env = simule([10.91]);
  let essais = 0;
  await assert.rejects(
    mesurerSousCharge({ mesurer: async () => (essais++, lente(120)), juger, ...env }),
    (e) => e instanceof NonConcluant && /10[.,]91/.test(e.message) && /non concluant/i.test(e.message) && e.charge === 10.91,
  );
  assert.equal(essais, 1, "pas de rejeu sans charge basse");
  assert.equal(env.maintenant(), 40 * 60_000, "40 min d'attente");
});

test("rouge rejoué sous une charge redevenue haute : non concluant, jamais un vert", async () => {
  const env = simule([9, 9, 5, 5, 8.2]);
  await assert.rejects(
    mesurerSousCharge({ mesurer: async () => lente(120), juger, ...env }),
    (e) => e instanceof NonConcluant && e.charge === 8.2,
  );
});

test("rouge rejoué sous 6 : reste un rouge", async () => {
  const env = simule([9, 9, 5, 5, 5.5]);
  const r = await mesurerSousCharge({ mesurer: async () => lente(120), juger, ...env });
  assert.equal(r.ok, false);
  assert.equal(r.rejouee, true);
});

test("mesure bonne sous charge haute : vert, pas de rejeu", async () => {
  const env = simule([11]);
  let essais = 0;
  const r = await mesurerSousCharge({ mesurer: async () => (essais++, lente(20)), juger, ...env });
  assert.equal(r.ok, true);
  assert.equal(r.rejouee, false);
  assert.equal(essais, 1);
});

test("charge illisible : un rouge reste un rouge", async () => {
  const env = simule([null]);
  const r = await mesurerSousCharge({ mesurer: async () => lente(120), juger, ...env });
  assert.equal(r.ok, false);
  assert.equal(r.rejouee, false);
});

test("attendreChargeBasse : rend la dernière charge lue et l'attente passée", async () => {
  const env = simule([7, 6.5, 5.9]);
  const a = await attendreChargeBasse(env);
  assert.equal(a.ok, true);
  assert.equal(a.charge, 5.9);
  assert.equal(a.attenteMs, 60_000);
});
