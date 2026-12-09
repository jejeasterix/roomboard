// OH68 (T2b) : attente de fin d'import d'un PDF modifiable par oh67-pdf-ssim.mjs. Un PDF sans texte visible et avec une
// image (D18) s'ouvre en mode page avec l'avis « image scannée » et n'écrit ni `pdf-extraction` ni `pdf-pose` : l'attente
// des mesures seules ne finissait pas. Joué sans navigateur : la page est simulée.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SCAN_NOTICE, waitImported } from "../essais/attente-pdf.mjs";

/** Page simulée : `states` rendus à tour de rôle par `evaluate` (le dernier se répète), `waitForTimeout` ne dort pas. */
const fake = (states) => {
  let i = 0;
  return { evaluate: async () => states[Math.min(i++, states.length - 1)], waitForTimeout: async () => {} };
};
const poses = (n) => Array.from({ length: n }, (_, k) => `pdf-pose p${k + 1}`);

test("toutes les pages posées : fin, import « posed »", async () => {
  const page = fake([{ measures: poses(1), text: "" }, { measures: poses(2), text: "" }]);
  assert.equal(await waitImported(page, 2, { timeout: 1000, interval: 10 }), "posed");
});

test("PDF scanné (avis, aucune mesure) : fin, import « scan »", async () => {
  const page = fake([{ measures: [], text: "Menu\nNotes" }, { measures: [], text: `${SCAN_NOTICE}\nMenu` }]);
  assert.equal(await waitImported(page, 1, { timeout: 1000, interval: 10 }), "scan");
});

test("ni mesures ni avis : échec au délai, avec ce qui a été vu", async () => {
  const page = fake([{ measures: poses(1), text: "" }]);
  await assert.rejects(waitImported(page, 3, { timeout: 50, interval: 10 }), /1 \/ 3 pages posées/);
});
