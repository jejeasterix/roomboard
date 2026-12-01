import { describe, expect, it } from "vitest";
import { safeLibraryPath } from "../../platform/library-files";
import { decodeActivity, encodeActivity, rowsOf, settingOf, textOf, titleOf } from "../activity-file";
import { CATALOG, modelOf } from "../catalog";
import { orderedChoices } from "../printable";
import { READY_ACTIVITIES } from "./catalogue";

const TITRES = [
  "Vrai ou faux : les animaux et leurs petits",
  "Quiz : les doubles et les moitiés",
  "Quiz : les jours, les mois et les saisons",
  "Cartes à retourner : les contraires",
  "Cartes à retourner : les tables de 6 à 9",
  "Quiz : de l'Antiquité au Moyen Âge",
  "Vrai ou faux : l'eau dans tous ses états",
  "Cartes à retourner : vocabulaire anglais du quotidien",
  "Quiz : les classes de mots",
  "Vrai ou faux : le corps humain",
  "Vrai ou faux : idées reçues en physique",
  "Cartes à retourner : les dérivées usuelles",
];
const LIGNES = [8, 10, 8, 12, 12, 8, 8, 12, 10, 8, 10, 10];
const textes = (): string[] =>
  READY_ACTIVITIES.flatMap((r) => [
    r.level, r.subject, r.slug, r.description, ...r.keywords,
    ...r.activity.settings.flatMap((s) => (s.kind === "texte" ? [s.value] : s.kind === "lignes" ? s.value.flatMap((l) => Object.values(l).map(String)) : [])),
  ]);

describe("catalogue des activités prêtes", () => {
  it("12 activités, toutes lisibles", () => {
    expect(READY_ACTIVITIES).toHaveLength(12);
    for (const r of READY_ACTIVITIES) {
      const d = decodeActivity(encodeActivity(r.activity));
      expect(d?.etat, titleOf(r.activity)).toBe("connue");
    }
  });
  it("les titres et les nombres de lignes de DA-8, dans l'ordre", () => {
    expect(READY_ACTIVITIES.map((r) => titleOf(r.activity))).toEqual(TITRES);
    expect(READY_ACTIVITIES.map((r) => rowsOf(r.activity).length)).toEqual(LIGNES);
  });
  it("slugs uniques, chemins sûrs et uniques", () => {
    const slugs = READY_ACTIVITIES.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(12);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    const paths = READY_ACTIVITIES.map((r) => `${r.level}/${r.subject}/${r.slug}`);
    expect(new Set(paths).size).toBe(12);
    for (const p of paths) expect(safeLibraryPath(p)).toBe(p);
  });
  it("trois types présents, quatre de chacun", () => {
    const n = (id: string) => READY_ACTIVITIES.filter((r) => r.activity.modele === id).length;
    expect([n("quiz"), n("vrai-faux"), n("cartes")]).toEqual([4, 4, 4]);
  });
  it("les trois activités du brief sont là, au bon niveau", () => {
    const at = (t: string) => READY_ACTIVITIES.find((r) => titleOf(r.activity) === t);
    expect(at("Quiz : les doubles et les moitiés")?.level).toBe("Cycle 2");
    expect(at("Cartes à retourner : vocabulaire anglais du quotidien")?.level).toBe("Collège");
    expect(at("Vrai ou faux : idées reçues en physique")?.level).toBe("Lycée");
  });
  it("niveaux dans la liste fermée, matières non vides, mots-clés et description présents", () => {
    for (const r of READY_ACTIVITIES) {
      expect(["Maternelle", "Cycle 2", "Cycle 3", "Collège", "Lycée"]).toContain(r.level);
      expect(r.subject.trim()).not.toBe("");
      expect(r.keywords.length).toBeGreaterThanOrEqual(2);
      expect(r.description.length).toBeGreaterThan(20);
    }
  });
  it("aucun texte ne contient « frac »", () => {
    for (const t of textes()) expect(t.toLowerCase(), t).not.toContain("frac");
  });
  it("verifier : tout-de-suite en maternelle et cycle 2, au-bouton ailleurs", () => {
    for (const r of READY_ACTIVITIES) {
      const attendu = r.level === "Maternelle" || r.level === "Cycle 2" ? "tout-de-suite" : "au-bouton";
      expect(textOf(r.activity, "verifier"), titleOf(r.activity)).toBe(attendu);
    }
  });
  it("toutes les lignes se jouent, sans image, sans texte vide ni espace en trop", () => {
    for (const r of READY_ACTIVITIES) {
      const m = modelOf(r.activity.modele, CATALOG)!;
      for (const l of rowsOf(r.activity)) {
        expect(m.playable(l), JSON.stringify(l)).toBe(true);
        for (const [k, v] of Object.entries(l)) {
          expect(k.startsWith("image"), k).toBe(false);
          expect(String(v)).toBe(String(v).trim());
        }
      }
      expect(textOf(r.activity, "consigne")).not.toBe("");
      expect(settingOf(r.activity, "titre")).toBeDefined();
    }
  });
  it("Quiz : la bonne réponse n'est jamais en tête sur la feuille, jamais répétée", () => {
    for (const r of READY_ACTIVITIES.filter((x) => x.activity.modele === "quiz")) {
      for (const l of rowsOf(r.activity)) {
        const mauvaises = [l.mauvaise1, l.mauvaise2, l.mauvaise3].map((x) => String(x ?? "")).filter((x) => x !== "");
        expect(mauvaises).not.toContain(String(l.bonne));
        expect(new Set(mauvaises).size).toBe(mauvaises.length);
        expect(mauvaises.length).toBeGreaterThanOrEqual(2);
        expect(orderedChoices(String(l.bonne), mauvaises)[0]).not.toBe(String(l.bonne));
      }
    }
  });
  it("Vrai ou faux : autant de vrai que de faux à une affirmation près, chacun expliqué", () => {
    for (const r of READY_ACTIVITIES.filter((x) => x.activity.modele === "vrai-faux")) {
      const rows = rowsOf(r.activity);
      const vrai = rows.filter((l) => l.reponse === "vrai").length;
      expect(Math.abs(vrai - (rows.length - vrai)), titleOf(r.activity)).toBeLessThanOrEqual(2);
      expect(vrai).toBeGreaterThan(0);
      for (const l of rows) expect(String(l.explication ?? "").length).toBeGreaterThan(10);
    }
  });
  it("aucune ligne en double dans une activité", () => {
    for (const r of READY_ACTIVITIES) {
      const cle = rowsOf(r.activity).map((l) => String(l.question ?? l.affirmation ?? l.recto));
      expect(new Set(cle).size, titleOf(r.activity)).toBe(cle.length);
    }
  });
});
