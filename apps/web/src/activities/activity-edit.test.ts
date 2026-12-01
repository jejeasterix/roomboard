// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Row } from "../web/web-file";
import { newActivity, withRows, rowsOf } from "./activity-file";
import { CARTES, QUIZ, ROWS_MAX, VRAI_FAUX, type Catalog } from "./catalog";
import {
  MSG_IMAGE_TOO_BIG, MSG_INVALID, MSG_NO_ROW, MSG_TOO_BIG,
  buildActivity, cleanRows, droppedMessage, filled, imageFits, pasteRows,
} from "./activity-edit";
import { IMAGE_QUALITY, IMAGE_SIDE, recodeImage } from "./image-recode";

const LOT0: Catalog = Object.freeze({ models: Object.freeze([QUIZ, VRAI_FAUX, CARTES]), upgrades: Object.freeze({}) });
const line = (i: number): string => `Question ${i}\tBonne ${i}\tFausse ${i}`;
const PNG = "data:image/png;base64,AAAA";

afterEach(() => vi.unstubAllGlobals());

describe("collage depuis un tableur", () => {
  it("collage de 15 lignes : 12 gardées et l'avis", () => {
    const text = Array.from({ length: 15 }, (_, i) => line(i + 1)).join("\n") + "\n";
    const r = pasteRows(QUIZ, [], text);
    expect(r).not.toBeNull();
    expect(r!.rows).toHaveLength(ROWS_MAX);
    expect(r!.dropped).toBe(3);
    expect(r!.rows[0]).toEqual({ question: "Question 1", bonne: "Bonne 1", mauvaise1: "Fausse 1" });
    expect(droppedMessage(3)).toBe("3 lignes de plus n'ont pas été prises : 12 au plus");
  });
  it("collage : cellule trop longue coupée à sa borne", () => {
    const long = "x".repeat(300);
    const r = pasteRows(QUIZ, [], `${long}\tB\tC\nQ2\tB2\tC2\n`);
    expect([...(r!.rows[0]!.question as string)]).toHaveLength(200);
    expect(r!.rows).toHaveLength(2); // aucun refus global
    expect(r!.dropped).toBe(0);
  });
  it("collage : sans tabulation, rien à prendre (null)", () => {
    expect(pasteRows(QUIZ, [], "juste un mot")).toBeNull();
  });
  it("collage : s'ajoute aux lignes remplies, remplace les lignes vides, saute les lignes vides collées", () => {
    const base: Row[] = [{ question: "A", bonne: "B", mauvaise1: "C" }, {}];
    const r = pasteRows(QUIZ, base, "\t\t\nQ\tR\tS\n");
    expect(r!.rows).toEqual([{ question: "A", bonne: "B", mauvaise1: "C" }, { question: "Q", bonne: "R", mauvaise1: "S" }]);
  });
  it("collage Vrai ou faux : la réponse est reconnue, sinon laissée vide", () => {
    const r = pasteRows(VRAI_FAUX, [], "Le ciel est bleu\tVrai\tOui\nLa lune brille\tpeut-être\t\n");
    expect(r!.rows[0]).toMatchObject({ affirmation: "Le ciel est bleu", reponse: "vrai", explication: "Oui" });
    expect(r!.rows[1]!.reponse).toBeUndefined();
  });
  it("droppedMessage au singulier", () => {
    expect(droppedMessage(1)).toBe("1 ligne de plus n'a pas été prise : 12 au plus");
  });
});

describe("construire l'activité", () => {
  it("aucune ligne jouable : MSG_NO_ROW", () => {
    const a = withRows(newActivity("quiz", LOT0), [{ question: "seule" }]);
    expect(buildActivity(a, LOT0)).toEqual({ ok: false, message: MSG_NO_ROW });
  });
  it("image trop lourde : MSG_IMAGE_TOO_BIG", () => {
    const big = "data:image/png;base64," + "A".repeat(100_000);
    const a = withRows(newActivity("quiz", LOT0), [{ question: "q", bonne: "b", mauvaise1: "m", image: big }]);
    expect(buildActivity(a, LOT0)).toEqual({ ok: false, message: MSG_IMAGE_TOO_BIG });
  });
  it("lignes vides retirées, ligne incomplète gardée, activité valide", () => {
    const a = withRows(newActivity("quiz", LOT0), [{ question: "q", bonne: "b", mauvaise1: "m" }, {}, { question: "à finir" }]);
    expect(rowsOf(cleanRows(a))).toHaveLength(2);
    const b = buildActivity(a, LOT0);
    expect(b.ok).toBe(true);
    if (b.ok) expect(rowsOf(b.activity)).toHaveLength(2);
  });
  it("activité hors bornes : MSG_INVALID, jamais une exception", () => {
    const a = withRows(newActivity("quiz", LOT0), [{ question: "q".repeat(500), bonne: "b", mauvaise1: "m" }]);
    expect(buildActivity(a, LOT0)).toEqual({ ok: false, message: MSG_INVALID });
    expect(MSG_TOO_BIG).not.toBe(MSG_INVALID);
  });
  it("filled : une ligne est remplie si une case contient du texte", () => {
    expect(filled({})).toBe(false);
    expect(filled({ question: "  " })).toBe(false);
    expect(filled({ question: "a" })).toBe(true);
    expect(filled({ image: PNG })).toBe(true);
  });
  it("imageFits : seulement une image de la forme attendue et sous la borne", () => {
    expect(imageFits(PNG)).toBe(true);
    expect(imageFits("http://x/y.png")).toBe(false);
    expect(imageFits("data:image/png;base64," + "A".repeat(100_000))).toBe(false);
  });
});

describe("recodeImage", () => {
  it("redimensionne à 640 au plus et recode en JPEG à 0,8", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 1280, height: 640, close: () => undefined })));
    const draw = vi.fn();
    const toDataURL = vi.fn(() => PNG);
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: draw }), toDataURL };
    const real = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((t: string) => (t === "canvas" ? (canvas as unknown as HTMLCanvasElement) : real(t)));
    const url = await recodeImage(new Blob(["x"]));
    expect(url).toBe(PNG);
    expect(IMAGE_SIDE).toBe(640);
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(320);
    expect(toDataURL).toHaveBeenCalledWith("image/jpeg", IMAGE_QUALITY);
    expect(IMAGE_QUALITY).toBe(0.8);
  });
});
