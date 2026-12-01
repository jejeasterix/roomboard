import { describe, expect, it, vi } from "vitest";
import { encodePng } from "../platform/png-encode";
import { withPngText } from "../platform/png-text";
import { ACTIVITY_KEY, encodeActivity, newActivity, withRows, type Activity } from "./activity-file";
import { activityBlock, activityEntry, emptyBlock } from "./activity-entry";
import { CARTES, CATALOG, MOTEUR, QUIZ } from "./catalog";
import { missingModelFile, type ModelCodeLoader } from "./model-code";

const row = { question: "2+2 ?", bonne: "4", mauvaise1: "5" };
async function png(a: Activity, text?: string): Promise<Uint8Array> {
  const base = await encodePng(1, 1, 4, new Uint8Array([1, 2, 3, 255]));
  return withPngText(base, ACTIVITY_KEY, text ?? encodeActivity(a));
}
const quiz = withRows(newActivity("quiz"), [row]);
const ok: ModelCodeLoader = async () => ({ css: "CSS", js: "JS" });

describe("activity-entry", () => {
  it("emptyBlock : bloc vide valide", () => {
    expect(emptyBlock()).toEqual({ v: 1, type: "code", html: "", css: "", js: "", settings: [] });
  });
  it("activityBlock : html vide, css, js, réglages de l'activité", () => {
    const b = activityBlock(quiz, { css: "C", js: "J" });
    expect(b).toEqual({ v: 1, type: "code", html: "", css: "C", js: "J", settings: quiz.settings });
    expect(MOTEUR.js).toBeTruthy();
  });
  it("activité connue : entrée avec code", async () => {
    const e = await activityEntry(await png(quiz), ok);
    expect(e?.trusted).toBe(true);
    expect(e?.activity).toEqual({ etat: "connue", modele: "quiz", version: QUIZ.version, titre: "", data: quiz, code: true });
    expect(e?.content).toEqual(activityBlock(quiz, { css: "CSS", js: "JS" }));
  });
  it("type inconnu : entrée inconnue, aucun code lu", async () => {
    const load = vi.fn(ok);
    const other = { ...newActivity("quiz", { ...CATALOG, models: [CARTES, QUIZ] }), modele: "cartes" as const };
    const e = await activityEntry(await png(other, JSON.stringify({ v: 1, type: "activite", modele: "cartes", version: 1, settings: [] })), load, { ...CATALOG, models: [QUIZ] });
    expect(e?.activity).toEqual({ etat: "inconnue", modele: "cartes", version: 1 });
    expect(e?.trusted).toBe(false);
    expect(e?.content).toEqual(emptyBlock());
    expect(load).not.toHaveBeenCalled();
  });
  it("code introuvable : code false, message missingModelFile", async () => {
    const bad: ModelCodeLoader = async (m) => { throw new Error(missingModelFile(m.plateau)); };
    const e = await activityEntry(await png(quiz), bad);
    expect(e?.activity).toMatchObject({ etat: "connue", code: false });
    expect(e?.trusted).toBe(true);
    expect(e?.content).toMatchObject({ type: "code", js: "", css: "" });
  });
  it("illisible : null", async () => {
    expect(await activityEntry(new Uint8Array([1, 2, 3]), ok)).toBeNull();
  });
});
