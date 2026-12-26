import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MONEY_VALUES } from "../maths/currencies";
import { createImageCache } from "./image-cache";
import { isNoteKey, loadNotes, noteFile, notesOf } from "./money-notes";

const hash = (b: Uint8Array): string => createHash("sha256").update(b).digest("hex");
const real = (currency: string) => MONEY_VALUES.filter((v) => v.kind === "note" && v.real && v.currency === currency).map((v) => v.value);
/** Empreintes des fichiers de la BCE (« Banknotes ES2 Specimen 72dpi.zip », lu le 2026-12-26) et largeur en pixels. */
const OFFICIAL: ReadonlyArray<readonly [number, string, number]> = [
  [500, "4b9b34aedd9e53ab8e8607d7e590b239c39b2fda614b8e57c122cd1355b0f657", 340],
  [1000, "b0a3f27173c8173801694900177144118ff84b1cb2be2d073287a15f69b7a1ed", 363],
  [2000, "f101f29b0ac9978aba95c713eaff2a1563aba15f035c9cffe374480d2ebfeed6", 377],
  [5000, "9cab9683cdaedec8ad73c0aa6c68f79d102b284086832bbfe53b43aa26fab9d0", 397],
  [10000, "a796151a5bd2f3372e46325df37de12be988fc203df18b4f0c497d50910749ba", 417],
];

/** Album Flickr de la Banque d'Angleterre, rectos Charles III, taille « Medium 640 », lus le 2026-12-26. */
const STERLING: ReadonlyArray<readonly [number, string]> = [
  [500, "50cfec479c5a6c5a01a26e8c18c5f45b9f38dcf774ddc2a2847841a540c8f992"],
  [1000, "b66ba636e10a28c7865ac51c52f152e7844868ef1ab45976aefef9694037b6d4"],
  [2000, "d83fd9bfefc81dc0fa7e043647bb0a64a7e32ce038e98505cc5a8fbfc38d51fc"],
  [5000, "acaae767802e78bf3cb8bdf78f3009d7824adaf1aeb89443448cbc53908074a5"],
];

describe("images des billets (OT91)", () => {
  it("servies octet pour octet comme la BCE les publie : « specimen » n'est ni retiré ni retouché", async () => {
    await loadNotes("EUR/note/500");
    expect(real("EUR")).toEqual(OFFICIAL.map(([cents]) => cents));
    for (const [cents, sha] of OFFICIAL) {
      const file = noteFile(`EUR/note/${cents}`)!;
      expect(file.type).toBe("image/jpeg");
      expect(hash(new Uint8Array(await file.arrayBuffer())), String(cents)).toBe(sha);
      expect(hash(readFileSync(new URL(`./notes/eur-${cents / 100}.jpg`, import.meta.url)))).toBe(sha);
    }
  });
  it("72 dpi à la taille d'origine, à l'arrondi de la BCE près (10 € : 363 px pour 127 mm)", () => {
    for (const [cents, , px] of OFFICIAL) {
      const b = readFileSync(new URL(`./notes/eur-${cents / 100}.jpg`, import.meta.url));
      const sof = b.indexOf(Buffer.from([0xff, 0xc0]));
      expect(b.readUInt16BE(sof + 7)).toBe(px);
      expect((px / MONEY_VALUES.find((v) => v.mark === `EUR/note/${cents}`)!.mm[0]) * 25.4).toBeLessThan(72.7);
    }
  });
  it("OT93 : billets de la Banque d'Angleterre, octet pour octet comme son album les publie, « SPECIMEN » compris", async () => {
    await loadNotes("GBP/note/500");
    expect(real("GBP")).toEqual(STERLING.map(([pence]) => pence));
    for (const [pence, sha] of STERLING) {
      expect(hash(new Uint8Array(await noteFile(`GBP/note/${pence}`)!.arrayBuffer())), String(pence)).toBe(sha);
      expect(hash(readFileSync(new URL(`./notes/gbp-${pence / 100}.jpg`, import.meta.url)))).toBe(sha);
    }
  });
  it("OT93 : aucune image pour les monnaies au dessin simplifié", () => {
    expect(readdirSync(new URL("./notes", import.meta.url)).filter((f) => !/\.ts$/.test(f) && !/^(eur|gbp)-\d+\.jpg$/.test(f))).toEqual([]);
  });
  it("clés : une marque de billet seulement ; notesOf ne rend que les billets montrés et connus", async () => {
    expect(["EUR/note/500", "GBP/note/500", "EUR/coin/200", "USD/note/500", "XXX/note/5", "a".repeat(64)].map(isNoteKey)).toEqual([true, true, false, false, false, false]);
    const look: Record<string, string> = { a: "EUR/note/500", b: "EUR/note/500", c: "EUR/coin/200", d: "XXX/note/5", e: "GBP/note/1000", f: "USD/note/500" };
    const doc = { element: (id: string) => ({ kind: "shape", look: { money: look[id] } }) as never };
    expect(await notesOf(doc, ["a", "b", "c", "d", "e", "f"])).toEqual(["EUR/note/500", "GBP/note/1000"]);
  });
  it("à l'écran : null, puis l'image et un redessin ; le magasin du tableau n'est jamais lu", async () => {
    let redraws = 0;
    const bmp = { width: 340, height: 176, close() {} } as unknown as ImageBitmap;
    const cache = createImageCache({ get: () => { throw new Error("magasin lu"); } }, async () => bmp, () => void redraws++);
    for (let i = 0; i < 3; i++) {
      cache.bitmap("EUR/note/500");
      await new Promise((ok) => setTimeout(ok, 5));
    }
    expect(cache.bitmap("EUR/note/500")).toBe(bmp);
    expect(redraws).toBeGreaterThan(0);
    cache.dispose();
  });
});
