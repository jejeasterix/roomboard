// Format de l'activité (DA-6) et règle de version (D4) : trois issues, `connue`, `inconnue`, illisible (`null`).
import { describe, expect, it } from "vitest";
import { chunk } from "../platform/png-encode";
import { ITXT_MAX, readPngText, withPngText } from "../platform/png-text";
import { WEB_KEY, type Row, type Setting } from "../web/web-file";
import {
  ACTIVITY_ASSET_NAME, ACTIVITY_KEY, MODEL_NAME_MAX, VERSION_MAX, activityValues, checkActivity, decodeActivity,
  encodeActivity, newActivity, numberOf, playableRows, readActivityAsset, rowsOf, settingOf, textOf, titleOf, withRows,
  withSetting, type Activity,
} from "./activity-file";
import { CATALOG, IMAGES_TEXT_MAX, IMAGE_TEXT_MAX, QUIZ, type Catalog } from "./catalog";

const COLS = [
  { name: "question", kind: "texte" }, { name: "bonne", kind: "texte" }, { name: "mauvaise1", kind: "texte" },
  { name: "mauvaise2", kind: "texte" }, { name: "mauvaise3", kind: "texte" }, { name: "image", kind: "image" },
];
const ROW: Row = { question: "Capitale de la France ?", bonne: "Paris", mauvaise1: "Lyon", mauvaise2: "Lille", mauvaise3: "Nice" };
type Raw = Record<string, unknown> & { settings: Record<string, unknown>[] };

function rawQuiz(over: Record<string, unknown> = {}, rows: unknown[] = [ROW]): Raw {
  return {
    v: 1, type: "activite", modele: "quiz", version: 1,
    settings: [
      { name: "titre", kind: "texte", value: "Capitales" },
      { name: "consigne", kind: "texte", value: "Choisis la bonne réponse." },
      { name: "lignes", kind: "lignes", columns: COLS, max: 12, value: rows },
      { name: "verifier", kind: "texte", value: "tout-de-suite" },
      { name: "melanger", kind: "nombre", value: 1 },
      { name: "son", kind: "nombre", value: 1 },
    ],
    ...over,
  };
}
/** Remplace un réglage du texte brut (ou le retire avec `null`). */
function patch(raw: Raw, name: string, s: Record<string, unknown> | null): Raw {
  const settings = s === null ? raw.settings.filter((x) => x.name !== name) : raw.settings.map((x) => (x.name === name ? s : x));
  return { ...raw, settings };
}
const lignes = (columns: unknown[], value: unknown[], max: unknown = 12): Record<string, unknown> => ({ name: "lignes", kind: "lignes", columns, max, value });
const txt = (o: unknown): string => JSON.stringify(o);
const img = (n: number): string => "data:image/png;base64," + "A".repeat(n - "data:image/png;base64,".length);

/** PNG minimal (signature, IHDR 1 × 1, IEND) : seul compte le bloc `iTXt` posé par `withPngText`. */
function png(): Uint8Array {
  const ihdr = new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

describe("decodeActivity : trois issues (D4)", () => {
  it("version plus récente : inconnue, jamais illisible", () => {
    // Forme que la version 1 ne lit pas : un réglage d'un genre neuf et une clé neuve. Contrôler la forme avant de
    // savoir si la version est dans la liste (patron de l'essai) rendrait `null` ici.
    const newer = { ...rawQuiz({ version: 2, theme: "nuit" }), settings: [...rawQuiz().settings, { name: "minuteur", kind: "duree", value: "PT30S" }] };
    expect(decodeActivity(txt(newer))).toEqual({ etat: "inconnue", modele: "quiz", version: 2 });
    // Treize lignes en version 2 : la borne de la version 1 ne s'applique pas.
    const rows = Array.from({ length: 13 }, () => ROW);
    expect(decodeActivity(txt(rawQuiz({ version: 2 }, rows)))).toEqual({ etat: "inconnue", modele: "quiz", version: 2 });
    // Réglages valides en version 1 mais version 2 : inconnue aussi.
    expect(decodeActivity(txt(rawQuiz({ version: 2 })))).toEqual({ etat: "inconnue", modele: "quiz", version: 2 });
    // Par l'image : même issue.
    expect(readActivityAsset(withPngText(png(), ACTIVITY_KEY, txt(newer)), ACTIVITY_ASSET_NAME)).toEqual({ etat: "inconnue", modele: "quiz", version: 2 });
  });

  it("type inconnu (bingo) : inconnue", () => {
    const bingo = { v: 1, type: "activite", modele: "bingo", version: 1, settings: [{ name: "grille", kind: "carre", value: 5 }], extra: true };
    expect(decodeActivity(txt(bingo))).toEqual({ etat: "inconnue", modele: "bingo", version: 1 });
  });

  it("type connu de la liste mais absent du catalogue donné : inconnue", () => {
    const cartes = { v: 1, type: "activite", modele: "cartes", version: 1, settings: [] };
    const lot0: Catalog = { models: [QUIZ], upgrades: {} };
    expect(decodeActivity(txt(cartes), lot0)).toEqual({ etat: "inconnue", modele: "cartes", version: 1 });
  });

  it("v ≠ 1 : inconnue (D4), jamais illisible", () => {
    expect(decodeActivity(txt(rawQuiz({ v: 2 })))).toEqual({ etat: "inconnue", modele: "quiz", version: 1 });
    expect(decodeActivity(txt(rawQuiz({ v: 2, enveloppe: { neuve: true } })))).toEqual({ etat: "inconnue", modele: "quiz", version: 1 });
  });

  it("nom et version lus sans lever : « ? » et 0 s'ils manquent ou sortent des bornes", () => {
    const { modele: _m, version: _v, ...bare } = rawQuiz();
    expect(decodeActivity(txt(bare))).toEqual({ etat: "inconnue", modele: "?", version: 0 });
    expect(decodeActivity(txt(rawQuiz({ modele: "q".repeat(MODEL_NAME_MAX + 1) })))).toEqual({ etat: "inconnue", modele: "?", version: 1 });
    expect(decodeActivity(txt(rawQuiz({ modele: 42 })))).toEqual({ etat: "inconnue", modele: "?", version: 1 });
    expect(decodeActivity(txt(rawQuiz({ version: VERSION_MAX + 1 })))).toEqual({ etat: "inconnue", modele: "quiz", version: 0 });
    expect(decodeActivity(txt(rawQuiz({ version: 1.5 })))).toEqual({ etat: "inconnue", modele: "quiz", version: 0 });
    expect(decodeActivity(txt(rawQuiz({ version: "1" })))).toEqual({ etat: "inconnue", modele: "quiz", version: 0 });
    expect(decodeActivity(txt(rawQuiz({ version: 0 })))).toEqual({ etat: "inconnue", modele: "quiz", version: 0 });
  });

  it("noms hérités de l'objet : jamais connus, jamais une exception", () => {
    for (const modele of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
      expect(decodeActivity(txt(rawQuiz({ modele })))).toEqual({ etat: "inconnue", modele, version: 1 });
    }
    expect(decodeActivity('{"v":1,"type":"activite","modele":"quiz","version":1,"__proto__":{"settings":[]}}')).toBeNull();
  });

  it("JSON abîmé, clé manquante, champ en trop : null", () => {
    expect(decodeActivity(txt(rawQuiz()).slice(0, -1))).toBeNull();
    expect(decodeActivity("")).toBeNull();
    const { settings: _s, ...sans } = rawQuiz();
    expect(decodeActivity(txt(sans))).toBeNull();
    expect(decodeActivity(txt(patch(rawQuiz(), "son", null)))).toBeNull();
    expect(decodeActivity(txt(rawQuiz({ titre: "en trop" })))).toBeNull();
    expect(decodeActivity(txt(patch(rawQuiz(), "titre", { name: "titre", kind: "texte", value: "x", style: "gras" })))).toBeNull();
  });

  it("autre type, pas un objet : null", () => {
    expect(decodeActivity(txt(rawQuiz({ type: "code" })))).toBeNull();
    expect(decodeActivity(txt({ ...rawQuiz(), type: undefined }))).toBeNull();
    for (const t of ["null", "[]", "42", '"activite"', "true"]) expect(decodeActivity(t)).toBeNull();
  });

  it("texte au-delà d'ITXT_MAX : null", () => {
    const big = rawQuiz({}, [{ ...ROW, question: "x" }]);
    const t = txt(big);
    expect(decodeActivity(t + " ".repeat(ITXT_MAX - t.length))).not.toBeNull();
    expect(decodeActivity(t + " ".repeat(ITXT_MAX - t.length + 1))).toBeNull();
  });

  it("13 lignes : null", () => {
    expect(decodeActivity(txt(rawQuiz({}, Array.from({ length: 12 }, () => ROW))))?.etat).toBe("connue");
    expect(decodeActivity(txt(rawQuiz({}, Array.from({ length: 13 }, () => ROW))))).toBeNull();
    // `max` plus large que 12 : refusé, la borne est celle du type.
    expect(decodeActivity(txt(patch(rawQuiz(), "lignes", lignes(COLS, [ROW], 50))))).toBeNull();
  });

  it("cellule au-delà de sa borne : null", () => {
    expect(decodeActivity(txt(rawQuiz({}, [{ ...ROW, question: "é".repeat(200) }])))?.etat).toBe("connue");
    expect(decodeActivity(txt(rawQuiz({}, [{ ...ROW, question: "é".repeat(201) }])))).toBeNull();
    expect(decodeActivity(txt(rawQuiz({}, [{ ...ROW, bonne: "b".repeat(81) }])))).toBeNull();
    expect(decodeActivity(txt(patch(rawQuiz(), "titre", { name: "titre", kind: "texte", value: "t".repeat(121) })))).toBeNull();
    expect(decodeActivity(txt(patch(rawQuiz(), "consigne", { name: "consigne", kind: "texte", value: "c".repeat(201) })))).toBeNull();
  });

  it("images : 96 Kio par image, 900 Kio pour toutes", () => {
    expect(decodeActivity(txt(rawQuiz({}, [{ ...ROW, image: img(IMAGE_TEXT_MAX) }])))?.etat).toBe("connue");
    expect(decodeActivity(txt(rawQuiz({}, [{ ...ROW, image: img(IMAGE_TEXT_MAX + 4) }])))).toBeNull();
    const n = Math.floor(IMAGES_TEXT_MAX / IMAGE_TEXT_MAX) + 1;
    expect(decodeActivity(txt(rawQuiz({}, Array.from({ length: n }, () => ({ ...ROW, image: img(IMAGE_TEXT_MAX) })))))).toBeNull();
    expect(decodeActivity(txt(rawQuiz({}, [{ ...ROW, image: "https://exemple.fr/a.png" }])))).toBeNull();
  });

  it("réglages dans le désordre, en double ou d'un genre faux : null", () => {
    const r = rawQuiz();
    expect(decodeActivity(txt({ ...r, settings: [r.settings[1], r.settings[0], ...r.settings.slice(2)] }))).toBeNull();
    expect(decodeActivity(txt({ ...r, settings: [...r.settings, r.settings[0]] }))).toBeNull();
    expect(decodeActivity(txt(patch(r, "verifier", { name: "verifier", kind: "texte", value: "plus-tard" })))).toBeNull();
    expect(decodeActivity(txt(patch(r, "melanger", { name: "melanger", kind: "nombre", value: 2 })))).toBeNull();
    expect(decodeActivity(txt(patch(r, "son", { name: "son", kind: "texte", value: "1" })))).toBeNull();
  });

  it("colonnes : celles du type dans l'ordre, puis au plus les colonnes gardées de côté", () => {
    const withAside = [...COLS, { name: "image_verso", kind: "image" }];
    expect(decodeActivity(txt(patch(rawQuiz(), "lignes", lignes(withAside, [ROW]))))?.etat).toBe("connue");
    expect(decodeActivity(txt(patch(rawQuiz(), "lignes", lignes([...COLS, { name: "indice", kind: "texte" }], [ROW]))))).toBeNull();
    expect(decodeActivity(txt(patch(rawQuiz(), "lignes", lignes([COLS[1], COLS[0], ...COLS.slice(2)], [ROW]))))).toBeNull();
    expect(decodeActivity(txt(patch(rawQuiz(), "lignes", lignes(COLS.slice(0, 5), [ROW]))))).toBeNull();
    expect(decodeActivity(txt(patch(rawQuiz(), "lignes", lignes([{ name: "question", kind: "image" }, ...COLS.slice(1)], [{}]))))).toBeNull();
    expect(decodeActivity(txt(rawQuiz({}, [{ ...ROW, indice: "x" }])))).toBeNull();
  });

  it("decodeActivity ne lève jamais", () => {
    const odd = ["{", "\u0000", "{\"v\":1}", "[[[[[[[[[[]]]]]]]]]]", txt(rawQuiz({ settings: "x" })), txt(rawQuiz({ settings: [null] }))];
    for (const t of odd) expect(() => decodeActivity(t)).not.toThrow();
  });
});

describe("encodeActivity", () => {
  it("encode puis decode : identique", () => {
    const a = checkActivity(rawQuiz({}, [ROW, { ...ROW, image: img(200) }]));
    expect(a).not.toBeNull();
    expect(decodeActivity(encodeActivity(a!))).toEqual({ etat: "connue", activity: a });
    const fresh = newActivity("quiz");
    expect(decodeActivity(encodeActivity(fresh))).toEqual({ etat: "connue", activity: fresh });
  });

  it("encodeActivity refuse un code", () => {
    const a = newActivity("quiz");
    for (const k of ["js", "css", "html", "code"]) {
      expect(() => encodeActivity({ ...a, [k]: "alert(1)" } as Activity)).toThrow("activite");
    }
  });

  it("encodeActivity refuse un type hors liste ou des réglages hors bornes", () => {
    const a = newActivity("quiz");
    expect(() => encodeActivity({ ...a, modele: "bingo" } as unknown as Activity)).toThrow("activite");
    expect(() => encodeActivity(withRows(a, Array.from({ length: 13 }, () => ROW)))).toThrow("activite");
  });

  it("le bloc ne porte que v, type, modele, version, settings", () => {
    const t = encodeActivity(withRows(newActivity("quiz"), [ROW]));
    expect(Object.keys(JSON.parse(t) as object)).toEqual(["v", "type", "modele", "version", "settings"]);
  });
});

describe("readActivityAsset", () => {
  it("seulement activite.png et le bloc roomboard-activite", () => {
    const a = withRows(newActivity("quiz"), [ROW]);
    const p = withPngText(png(), ACTIVITY_KEY, encodeActivity(a));
    expect(readPngText(p, ACTIVITY_KEY)).not.toBeNull();
    expect(readActivityAsset(p, ACTIVITY_ASSET_NAME)).toEqual({ etat: "connue", activity: a });
    expect(readActivityAsset(p, "image.png")).toBeNull();
    expect(readActivityAsset(png(), ACTIVITY_ASSET_NAME)).toBeNull();
    expect(readActivityAsset(withPngText(png(), WEB_KEY, encodeActivity(a)), ACTIVITY_ASSET_NAME)).toBeNull();
  });
});

describe("conversion d'une version ancienne (D6)", () => {
  // Type fictif des tests : le Quiz en version 3, deux marches 1 → 2 → 3.
  const up1 = (s: Setting[]): Setting[] => s.map((x) => (x.name === "titre" && x.kind === "texte" ? { ...x, value: x.value + " (v2)" } : x));
  const up2 = (s: Setting[]): Setting[] => s.map((x) => (x.name === "titre" && x.kind === "texte" ? { ...x, value: x.value + " (v3)" } : x));
  const v3: Catalog = { models: [{ ...QUIZ, version: 3 }], upgrades: { quiz: [up1, up2] } };

  it("version ancienne : chaîne appliquée, version courante rendue", () => {
    const d = decodeActivity(txt(rawQuiz()), v3);
    expect(d?.etat).toBe("connue");
    if (d?.etat !== "connue") return;
    expect(d.activity.version).toBe(3);
    expect(titleOf(d.activity)).toBe("Capitales (v2) (v3)");
    const d2 = decodeActivity(txt(rawQuiz({ version: 2 })), v3);
    expect(d2?.etat === "connue" && titleOf(d2.activity)).toBe("Capitales (v3)");
  });

  it("marche absente : inconnue", () => {
    const trou: Catalog = { models: [{ ...QUIZ, version: 3 }], upgrades: { quiz: [up1] } };
    expect(decodeActivity(txt(rawQuiz()), trou)).toEqual({ etat: "inconnue", modele: "quiz", version: 1 });
    expect(decodeActivity(txt(rawQuiz({ version: 3 })), trou)?.etat).toBe("connue");
  });
});

describe("aides", () => {
  it("settingOf, activityValues, titleOf, textOf, numberOf, rowsOf", () => {
    const a = checkActivity(rawQuiz())!;
    expect(settingOf(a, "verifier")).toEqual({ name: "verifier", kind: "texte", value: "tout-de-suite" });
    expect(settingOf(a, "absent")).toBeUndefined();
    expect(activityValues(a)).toEqual({ titre: "Capitales", consigne: "Choisis la bonne réponse.", lignes: [ROW], verifier: "tout-de-suite", melanger: 1, son: 1 });
    expect(titleOf(a)).toBe("Capitales");
    expect(textOf(a, "consigne")).toBe("Choisis la bonne réponse.");
    expect(textOf(a, "son")).toBe("");
    expect(numberOf(a, "son")).toBe(1);
    expect(numberOf(a, "titre")).toBe(0);
    expect(rowsOf(a)).toEqual([ROW]);
  });

  it("withSetting et withRows rendent une activité neuve", () => {
    const a = checkActivity(rawQuiz())!;
    const b = withSetting(a, { name: "titre", kind: "texte", value: "Fleuves" });
    expect(titleOf(b)).toBe("Fleuves");
    expect(titleOf(a)).toBe("Capitales");
    const c = withRows(a, []);
    expect(rowsOf(c)).toEqual([]);
    expect(rowsOf(a)).toEqual([ROW]);
    expect(c.settings.map((s) => s.name)).toEqual(a.settings.map((s) => s.name));
  });

  it("newActivity : réglages vides valides ; type hors catalogue refusé", () => {
    const a = newActivity("quiz");
    expect(a).toMatchObject({ v: 1, type: "activite", modele: "quiz", version: QUIZ.version });
    expect(rowsOf(a)).toEqual([]);
    expect(checkActivity(a)).toEqual(a);
    expect(() => newActivity("cartes", { models: [QUIZ], upgrades: {} })).toThrow("activite");
    expect(CATALOG.models.length).toBeGreaterThan(0);
  });

  it("playableRows : lignes complètes seulement (DA-6)", () => {
    const rows: Row[] = [ROW, { question: "Sans mauvaise", bonne: "x" }, { image: img(100), bonne: "Paris", mauvaise1: "Lyon" }, { question: "", bonne: "a", mauvaise1: "b" }];
    const a = checkActivity(rawQuiz({}, rows))!;
    expect(playableRows(a)).toEqual([rows[0], rows[2]]);
  });

  it("checkActivity rend un objet neuf", () => {
    const raw = rawQuiz();
    const a = checkActivity(raw)!;
    expect(a).not.toBe(raw);
    expect(a.settings).not.toBe(raw.settings);
    expect(checkActivity(txt(raw))).toBeNull();
  });
});
