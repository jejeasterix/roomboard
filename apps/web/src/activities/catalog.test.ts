// Liste fermée des types (D5), colonnes et bornes (D7, D9, DA-6), conversion de version (D6).
import { describe, expect, it } from "vitest";
import type { Row, Setting } from "../web/web-file";
import {
  CARTES, CATALOG, COLUMNS_MAX, CONSIGNE_MAX, IMAGES_TEXT_MAX, IMAGE_TEXT_MAX, MOTEUR, QUIZ, ROWS_MAX, TITLE_MAX, VRAI_FAUX,
  columnSpecs, emptySettings, modelOf, settingsFit, upgradeSettings, type ActivityModel, type Catalog,
} from "./catalog";

const ALL: Catalog = { models: [QUIZ, VRAI_FAUX, CARTES], upgrades: {} };
const shape = (m: ActivityModel): [string, string, number][] => m.columns.map((c) => [c.name, c.kind, c.max]);
const names = (m: ActivityModel, aside = false): string[] => (aside ? m.keptAside : m.columns).map((c) => c.name);

describe("liste fermée", () => {
  it("CATALOG : trois types, chacun avec son plateau", () => {
    expect(CATALOG.models.map((m) => m.id)).toEqual(["quiz", "vrai-faux", "cartes"]);
    expect(CATALOG.upgrades).toEqual({});
  });

  it("modelOf : liste fermée, jamais un nom hérité", () => {
    expect(modelOf("quiz")).toBe(QUIZ);
    expect(modelOf("cartes")).toBe(CARTES);
    expect(modelOf("cartes", { models: [QUIZ], upgrades: {} })).toBeNull();
    expect(modelOf("cartes", ALL)).toBe(CARTES);
    for (const n of ["bingo", "", "Quiz", "quiz ", "__proto__", "constructor", "toString", "hasOwnProperty"]) {
      expect(modelOf(n, ALL)).toBeNull();
    }
  });

  it("adresses du code : relatives, dans le dossier du type et de sa version", () => {
    expect(MOTEUR).toEqual({ js: "moteur/1/moteur.js", css: "moteur/1/moteur.css" });
    expect(QUIZ.plateau).toBe("quiz/1/quiz.js");
    expect(VRAI_FAUX.plateau).toBe("vrai-faux/1/vrai-faux.js");
    expect(CARTES.plateau).toBe("cartes/1/cartes.js");
    for (const m of ALL.models) {
      expect(m.version).toBe(1);
      expect(m.plateau.startsWith(`${m.id}/${m.version}/`)).toBe(true);
      expect(m.plateau).not.toMatch(/\.\.|^\/|:|\\/);
    }
  });

  it("textes montrés des types", () => {
    expect(ALL.models.map((m) => m.label)).toEqual(["Quiz", "Vrai ou faux", "Cartes à retourner"]);
    for (const m of ALL.models) {
      for (const t of [m.label, m.sentence, m.consigne, ...m.columns.map((c) => c.label)]) {
        expect(t.length).toBeGreaterThan(0);
        expect(t.toLowerCase()).not.toContain("modèle");
      }
      expect([...m.consigne].length).toBeLessThanOrEqual(CONSIGNE_MAX);
      expect(m.icon).toMatch(/^[a-z0-9-]+$/);
    }
  });
});

describe("colonnes (DA-6)", () => {
  it("bornes", () => {
    expect([ROWS_MAX, COLUMNS_MAX, TITLE_MAX, CONSIGNE_MAX, IMAGE_TEXT_MAX, IMAGES_TEXT_MAX]).toEqual([12, 8, 120, 200, 98_304, 921_600]);
  });

  it("colonnes des trois types", () => {
    expect(shape(QUIZ)).toEqual([
      ["question", "texte", 200], ["bonne", "texte", 80], ["mauvaise1", "texte", 80], ["mauvaise2", "texte", 80],
      ["mauvaise3", "texte", 80], ["image", "image", IMAGE_TEXT_MAX],
    ]);
    expect(shape(VRAI_FAUX).map(([n, k]) => [n, k])).toEqual([["affirmation", "texte"], ["reponse", "choix"], ["explication", "texte"], ["image", "image"]]);
    expect(VRAI_FAUX.columns[0]?.max).toBe(200);
    expect(VRAI_FAUX.columns[1]?.choices).toEqual(["vrai", "faux"]);
    expect(VRAI_FAUX.columns[2]?.max).toBe(300);
    expect(shape(CARTES)).toEqual([["recto", "texte", 120], ["verso", "texte", 120], ["image_recto", "image", IMAGE_TEXT_MAX], ["image_verso", "image", IMAGE_TEXT_MAX]]);
    expect(QUIZ.columns.map((c) => c.label)).toEqual(["Question", "Bonne réponse", "Mauvaise réponse", "Autre mauvaise réponse", "Autre mauvaise réponse", "Image"]);
  });

  it("colonnes gardées de côté : celles de l'autre type de même forme (D24)", () => {
    expect(names(QUIZ, true)).toEqual(["image_verso"]);
    expect(names(CARTES, true)).toEqual(["mauvaise1", "mauvaise2", "mauvaise3"]);
    expect(names(VRAI_FAUX, true)).toEqual([]);
    expect(CARTES.keptAside).toEqual(QUIZ.columns.slice(2, 5));
    expect(QUIZ.keptAside).toEqual([CARTES.columns[3]]);
    for (const m of ALL.models) expect(m.columns.length + m.keptAside.length).toBeLessThanOrEqual(COLUMNS_MAX);
  });

  it("columnSpecs : colonnes du type puis colonnes gardées de côté, dans l'ordre", () => {
    expect(columnSpecs(QUIZ, names(QUIZ))).toEqual(QUIZ.columns);
    expect(columnSpecs(QUIZ, [...names(QUIZ), "image_verso"])).toEqual([...QUIZ.columns, CARTES.columns[3]]);
    expect(columnSpecs(CARTES, [...names(CARTES), "mauvaise1", "mauvaise3"])).toEqual([...CARTES.columns, QUIZ.columns[2], QUIZ.columns[4]]);
    expect(columnSpecs(CARTES, [...names(CARTES), "mauvaise3", "mauvaise1"])).toBeNull();
    expect(columnSpecs(CARTES, [...names(CARTES), "mauvaise1", "mauvaise1"])).toBeNull();
    expect(columnSpecs(QUIZ, names(QUIZ).slice(1))).toBeNull();
    expect(columnSpecs(QUIZ, [...names(QUIZ), "indice"])).toBeNull();
    expect(columnSpecs(VRAI_FAUX, [...names(VRAI_FAUX), "image_verso"])).toBeNull();
  });

  it("playable : règles de DA-6", () => {
    expect(QUIZ.playable({ question: "q", bonne: "b", mauvaise1: "m" })).toBe(true);
    expect(QUIZ.playable({ image: "data:image/png;base64,AA==", bonne: "b", mauvaise1: "m" })).toBe(true);
    expect(QUIZ.playable({ question: "q", bonne: "b", mauvaise2: "m" })).toBe(false);
    expect(QUIZ.playable({ question: "  ", bonne: "b", mauvaise1: "m" })).toBe(false);
    expect(VRAI_FAUX.playable({ affirmation: "a", reponse: "vrai" })).toBe(true);
    expect(VRAI_FAUX.playable({ affirmation: "a" })).toBe(false);
    expect(CARTES.playable({ recto: "r", image_verso: "data:image/png;base64,AA==" })).toBe(true);
    expect(CARTES.playable({ recto: "r" })).toBe(false);
    expect(CARTES.playable({ verso: "v" } as Row)).toBe(false);
  });
});

describe("réglages", () => {
  it("emptySettings : six réglages dans l'ordre, défauts de DA-6", () => {
    const s = emptySettings(QUIZ);
    expect(s.map((x) => x.name)).toEqual(["titre", "consigne", "lignes", "verifier", "melanger", "son"]);
    expect(s).toEqual([
      { name: "titre", kind: "texte", value: "" },
      { name: "consigne", kind: "texte", value: QUIZ.consigne },
      { name: "lignes", kind: "lignes", columns: [
        { name: "question", kind: "texte" }, { name: "bonne", kind: "texte" }, { name: "mauvaise1", kind: "texte" },
        { name: "mauvaise2", kind: "texte" }, { name: "mauvaise3", kind: "texte" }, { name: "image", kind: "image" },
      ], max: ROWS_MAX, value: [] },
      { name: "verifier", kind: "texte", value: "tout-de-suite" },
      { name: "melanger", kind: "nombre", value: 1 },
      { name: "son", kind: "nombre", value: 1 },
    ]);
    expect(settingsFit(QUIZ, s)).toBe(true);
    const vf = emptySettings(VRAI_FAUX)[2];
    expect(vf?.kind === "lignes" && vf.columns[1]).toEqual({ name: "reponse", kind: "choix", choices: ["vrai", "faux"] });
    for (const m of ALL.models) expect(settingsFit(m, emptySettings(m))).toBe(true);
  });

  it("settingsFit : verifier, melanger, son bornés ; un réglage de trop refusé", () => {
    const set = (name: string, v: Setting): Setting[] => emptySettings(QUIZ).map((x) => (x.name === name ? v : x));
    expect(settingsFit(QUIZ, set("verifier", { name: "verifier", kind: "texte", value: "au-bouton" }))).toBe(true);
    expect(settingsFit(QUIZ, set("verifier", { name: "verifier", kind: "texte", value: "jamais" }))).toBe(false);
    expect(settingsFit(QUIZ, set("son", { name: "son", kind: "nombre", value: 0 }))).toBe(true);
    expect(settingsFit(QUIZ, set("melanger", { name: "melanger", kind: "nombre", value: 0.5 }))).toBe(false);
    expect(settingsFit(QUIZ, [...emptySettings(QUIZ), { name: "minuteur", kind: "nombre", value: 30 }])).toBe(false);
    expect(settingsFit(QUIZ, emptySettings(CARTES))).toBe(false);
    const choix = emptySettings(VRAI_FAUX).map((x) => (x.kind === "lignes" ? { ...x, value: [{ affirmation: "a", reponse: "peut-être" }] } : x));
    expect(settingsFit(VRAI_FAUX, choix)).toBe(false);
  });

  it("upgradeSettings : version 1 → 1 identité", () => {
    const s = emptySettings(QUIZ);
    expect(upgradeSettings(QUIZ, 1, s)).toEqual(s);
    expect(upgradeSettings(QUIZ, 2, s)).toBeNull();
    expect(upgradeSettings(QUIZ, 0, s)).toBeNull();
  });

  it("upgradeSettings : marches n → n+1 appliquées dans l'ordre", () => {
    const trace: string[] = [];
    const step = (k: string) => (s: Setting[]): Setting[] => { trace.push(k); return s; };
    const m: ActivityModel = { ...QUIZ, version: 3 };
    const cat: Catalog = { models: [m], upgrades: { quiz: [step("1→2"), step("2→3")] } };
    expect(upgradeSettings(m, 1, emptySettings(m), cat)).not.toBeNull();
    expect(trace).toEqual(["1→2", "2→3"]);
    expect(upgradeSettings(m, 2, emptySettings(m), { models: [m], upgrades: { quiz: [step("1→2")] } })).toBeNull();
  });
});

describe("OI82 moteur.css : conteneurs défilants du jeu", () => {
  it("le plateau (overflow: auto) porte touch-action: none, sinon le navigateur annule le balayage au doigt (pointercancel)", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const css = readFileSync(join(__dirname, "..", "..", "public", "activites", "moteur", "1", "moteur.css"), "utf8");
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").match(/[^{}]+\{[^}]*\}/g) ?? [];
    for (const r of rules) {
      if (/overflow:\s*(auto|scroll)/.test(r)) expect(r, r).toMatch(/touch-action:\s*none/);
    }
    expect(rules.some((r) => r.split("{")[0]!.includes(".rb-act-plateau") && /touch-action:\s*none/.test(r))).toBe(true);
  });
});
