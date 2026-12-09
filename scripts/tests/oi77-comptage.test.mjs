// OI77 (D13) : règle de comptage des mots justes de la lecture du texte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mots, motsJustes } from "../essais/oi77-comptage.mjs";

test("mots : blancs, ponctuation de bord retirée, apostrophes confondues, casse gardée", () => {
  assert.deepEqual(mots("L’été,  « dernier » :\n(Zola) l'œuvre ?"), ["L'été", "dernier", "Zola", "l'œuvre"]);
  assert.deepEqual(mots("ÉCOLE, ÎLE ;"), ["ÉCOLE", "ÎLE"]);
  assert.notDeepEqual(mots("Zola"), mots("zola"));
});

test("motsJustes : alignement par plus longue sous-suite commune", () => {
  const r = motsJustes("un deux trois quatre", "un deux trois quatre");
  assert.deepEqual([r.justes, r.attendus, r.taux], [4, 4, 1]);
  // un mot manquant, un mot faux, un mot en trop : l'ordre compte, le décalage ne coûte qu'un mot
  const s = motsJustes("un deux trois quatre cinq", "un trois kuatre cinq six");
  assert.deepEqual([s.justes, s.attendus], [3, 5]);
  assert.equal(s.taux, 0.6);
});

test("motsJustes : les deux apostrophes et la ponctuation de bord ne coûtent rien ; la casse oui", () => {
  assert.equal(motsJustes("l’été, déjà", "l'été déjà.").taux, 1);
  assert.equal(motsJustes("Zola", "zola").taux, 0);
});

test("motsJustes : texte attendu vide : taux 1 si rien lu, sinon 0", () => {
  assert.equal(motsJustes("", "").taux, 1);
  assert.equal(motsJustes("", "bruit").taux, 0);
});
