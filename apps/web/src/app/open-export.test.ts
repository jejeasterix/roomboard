// cli-partage (D2 à D8) : module partagé par la page et la CLI. Faux cœur pour messages, avis et copie ; vrai module
// Wasm (chargé en Node comme desktop-page.test.ts) pour `created` (D7).
import { describe, expect, it, vi } from "vitest";
import type { CoreDocument, CoreFactory } from "../core/api";
import { createAssetStore } from "../core/asset-store";
import { fakeCore } from "../core/fake-core";
import { createWasmCore, type WasmModule } from "../core/wasm-core";
import type { PdfEngine, PdfFile, TileBitmap } from "../engine/render/pdf-port";
import { APP_VERSION, UNREAD_ASSETS_MESSAGE } from "../platform/controller";
import { isShipped } from "../core/fonts";
import { readBoardFile } from "./board-convert";
import { BOARD_OP, encodeBoardList, type BoardListPage, type BoardPorts } from "./board-io";
import { boardWarningsMessage, UBZ_NOT_ZIP_MESSAGE } from "./board-files";
import { pdfFirstPagesMessage } from "./pdf-convert";
import { PDF_SCAN_MESSAGE, type EditablePdfDeps } from "./pdf-editable";
import type { BoardObject } from "../platform/board-list";
import { editableOffered, exportBlocked, exportBoardDocument, exportFailedMessage, isOfficeConverted, isWordConverted, openBoardDocument, openFailedMessage, openPdfDocument, OFFICE_SCAN_MESSAGE, officeFallbackMessage } from "./open-export";

const ID = "ab".repeat(32);
const T1 = "2026-11-24T08:00:00.000Z";
const T2 = "2026-11-24T09:00:00.000Z";
const enc = (s: string) => new TextEncoder().encode(s);
/** Ports du test (patron de board-convert.test.ts) : `write` rend la liste en JSON, `zip` le premier fichier ; les
 *  octets suivent le contenu du document écrit. */
function ports(over: Partial<BoardPorts> = {}): BoardPorts {
  return {
    unzip: async () => [],
    unbamboo: async () => [],
    zip: async (files) => files[0]!.bytes,
    read: async () => [],
    readFlipchart: async () => ({ ops: new Float32Array(), texts: [], warnings: [] }),
    readOlf: async () => ({ ops: new Float32Array(), texts: [], warnings: [], total: 0 }),
    write: async (list) => [{ path: "content.xml", bytes: enc(JSON.stringify(list)) }],
    ...over,
  };
}
const readDeps = (p: BoardPorts) => ({
  core: fakeCore,
  ports: p,
  makeAssets: () => createAssetStore(async () => ID),
  decode: async (): Promise<never> => {
    throw new Error("non appelé");
  },
  now: () => T1,
  appVersion: APP_VERSION,
});
/** Une page vide lue (`.iwb` XML brut : `ports.read`), avec les avertissements donnés du lecteur. */
const onePage = (warnings: string[]): BoardPorts => ports({ read: async () => [{ ops: Float32Array.of(BOARD_OP.page), texts: [], warnings }] });
const PDF_HEAD = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);
function fakePdf(o: { pages?: number; fail?: string } = {}): PdfEngine {
  return {
    async open(): Promise<PdfFile> {
      if (o.fail !== undefined) throw new Error(o.fail);
      return { pageCount: o.pages ?? 3, pageSize: async () => ({ w: 612, h: 792 }), renderTile: async () => ({}) as TileBitmap, destroy: () => {} };
    },
  };
}
const pdfDeps = (pdf: PdfEngine) => ({ core: fakeCore, pdf, makeAssets: () => createAssetStore() });
const rect = (doc: CoreDocument): void => {
  doc.apply({ type: "AddShape", page: doc.pageIds()[0]!, shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style: { color: "#000000", width: 4 }, fill: null });
};
/** Cœur dont les copies (`loadParts`) sont retenues et leur libération notée. */
function spyCore(): { core: CoreFactory; copies: CoreDocument[]; freed: CoreDocument[] } {
  const copies: CoreDocument[] = [];
  const freed: CoreDocument[] = [];
  const core: CoreFactory = {
    ...fakeCore,
    loadParts: (m, y) => {
      const d = fakeCore.loadParts(m, y);
      vi.spyOn(d, "pageIds"); // lu par writeBoardFile : prouve que la copie est écrite
      const free = d.free.bind(d);
      d.free = () => {
        freed.push(d);
        free();
      };
      copies.push(d);
      return d;
    },
  };
  return { core, copies, freed };
}

describe("messages (cli-partage, D3, R6)", () => {
  it("openFailedMessage et exportFailedMessage : préfixe du produit, Error ou valeur brute", () => {
    expect(openFailedMessage("a.iwb", new Error("x"))).toBe("Ouverture impossible (a.iwb) : x");
    expect(openFailedMessage("a.iwb", "12 onglets au plus ; fermez-en un")).toBe("Ouverture impossible (a.iwb) : 12 onglets au plus ; fermez-en un");
    expect(exportFailedMessage(new Error("z"))).toBe("Export impossible : z");
    expect(exportFailedMessage("export interrompu")).toBe("Export impossible : export interrompu");
  });
});

describe("openBoardDocument (cli-partage, R1, D3, D4)", () => {
  it("refus du lecteur : rejette Error(« Ouverture impossible (<nom>) : <message> »), un seul préfixe", async () => {
    await expect(openBoardDocument({ name: "x.ubz", blob: new Blob([enc("texte")]), format: "ubz" }, readDeps(ports()))).rejects.toMatchObject({ message: `Ouverture impossible (x.ubz) : ${UBZ_NOT_ZIP_MESSAGE}` });
  });
  it("nom pris tel quel (l'appelant donne le nom de base ; aucun chemin retiré) : message et tabName", async () => {
    await expect(openBoardDocument({ name: "dossier/x.ubz", blob: new Blob([enc("texte")]), format: "ubz" }, readDeps(ports()))).rejects.toMatchObject({ message: `Ouverture impossible (dossier/x.ubz) : ${UBZ_NOT_ZIP_MESSAGE}` });
    const r = await openBoardDocument({ name: "Cours.IWB", blob: new Blob([enc("<iwb/>")]), format: "iwb" }, readDeps(onePage([])));
    expect(r.tabName).toBe("Cours.roomboard");
    expect(r.notices).toEqual([]);
    r.doc.free();
  });
  it("avertissements : un seul avis, boardWarningsMessage(nom, avertissements de readBoardFile)", async () => {
    const file = { name: "Cours.iwb", blob: new Blob([enc("<iwb/>")]), format: "iwb" as const };
    const ref = await readBoardFile(file, readDeps(onePage(["avis du lecteur"])));
    expect(ref.warnings.length).toBeGreaterThan(0);
    const r = await openBoardDocument(file, readDeps(onePage(["avis du lecteur"])));
    expect(r.notices).toEqual([boardWarningsMessage("Cours.iwb", ref.warnings)]);
    expect(r.doc.pageIds()).toHaveLength(1);
    ref.doc.free();
    r.doc.free();
  });
});

describe("openPdfDocument (cli-partage, R2)", () => {
  it("échec : message complet de readPdfFile rendu tel quel, sans second préfixe", async () => {
    await expect(openPdfDocument({ name: "a.pdf", blob: new Blob([PDF_HEAD]) }, pdfDeps(fakePdf({ fail: "cassé" })))).rejects.toMatchObject({ message: "Ouverture impossible (a.pdf) : cassé" });
  });
  it("501 pages : notices = [avis « 500 premières pages »] ; tabName a.roomboard ; 3 pages : aucun avis", async () => {
    const big = await openPdfDocument({ name: "a.pdf", blob: new Blob([PDF_HEAD]) }, pdfDeps(fakePdf({ pages: 501 })));
    expect(big.notices).toEqual([pdfFirstPagesMessage("a.pdf", 501)]);
    expect(big.tabName).toBe("a.roomboard");
    big.doc.free();
    const small = await openPdfDocument({ name: "a.pdf", blob: new Blob([PDF_HEAD]) }, pdfDeps(fakePdf()));
    expect(small.notices).toEqual([]);
    small.doc.free();
  });
  it("OG99 (D24) : mode absent → page ; « editable » avec deps.editable → lecture modifiable ; PDF converti d'Office → page", async () => {
    const d = encodeBoardList([{ background: null, objects: [{ kind: "text", m: [1, 0, 0, 1, 0, 0], x: 10, y: 10, boxWidth: 200, boxHeight: 50, size: 40, color: "#000000", spans: [{ text: "Titre", attrs: {} }] }] }]);
    const extract = vi.fn(async () => ({ kind: "pages" as const, total: 1, pages: [{ index: 0, ops: d.ops, texts: d.texts, images: [], fonts: [], visibleChars: 5, ms: 1 }] }));
    const editable = { extract, installed: () => true, decode: async () => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 1, h: 1 }), now: () => T1 };
    const src = { name: "a.pdf", blob: new Blob([PDF_HEAD]) };
    const page = await openPdfDocument(src, { ...pdfDeps(fakePdf({ pages: 1 })), editable });
    expect([page.doc.page(page.doc.pageIds()[0]!)?.backdrop?.kind, extract.mock.calls.length]).toEqual(["pdf-page", 0]);
    const mod = await openPdfDocument(src, { ...pdfDeps(fakePdf({ pages: 1 })), editable }, "editable");
    expect([mod.doc.page(mod.doc.pageIds()[0]!)?.backdrop ?? null, mod.doc.elementIds(mod.doc.pageIds()[0]!).length, mod.tabName, mod.notices]).toEqual([null, 1, "a.roomboard", []]);
    const office = await openPdfDocument({ ...src, original: new Blob([new Uint8Array([80, 75, 3, 4])]) }, { ...pdfDeps(fakePdf({ pages: 1 })), editable }, "editable");
    expect([office.doc.page(office.doc.pageIds()[0]!)?.backdrop?.kind, extract.mock.calls.length]).toEqual(["pdf-page", 1]);
    for (const o of [page, mod, office]) o.doc.free();
  });
});

describe("openPdfDocument : document Word converti (OH69, D2, D7, D8, D14 à D17)", () => {
  const DOCX = new Blob([new Uint8Array([80, 75, 3, 4])]);
  const PNG_1PX = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
  const TEXT: BoardObject = { kind: "text", m: [1, 0, 0, 1, 0, 0], x: 10, y: 10, boxWidth: 200, boxHeight: 50, size: 40, color: "#000000", spans: [{ text: "Titre", attrs: {} }] };
  const IMAGE: BoardObject = { kind: "image", m: [1, 0, 0, 1, 0, 0], x: 10, y: 100, w: 1, h: 1, path: "images/p1-a.png" };
  const part = (ops?: Float32Array) => {
    const d = encodeBoardList([{ background: null, objects: [TEXT, IMAGE] }]);
    return { index: 0, ops: ops ?? d.ops, texts: d.texts, images: [{ path: "images/p1-a.png", bytes: PNG_1PX }], fonts: [], visibleChars: 5, ms: 1 };
  };
  const editable = (extract: EditablePdfDeps["extract"]): EditablePdfDeps => ({ extract, installed: () => true, now: () => T1 });
  const pages = (total = 1, ops?: Float32Array) => vi.fn(async (_b: Uint8Array) => ({ kind: "pages" as const, total, pages: [part(ops)] }));
  const deps = (extract: EditablePdfDeps["extract"], pdf: PdfEngine = fakePdf({ pages: 1 })) => ({ ...pdfDeps(pdf), editable: editable(extract) });
  const word = (name = "cours.docx") => ({ name, blob: new Blob([PDF_HEAD]), original: DOCX });
  const backdrop = (r: { doc: CoreDocument }) => r.doc.page(r.doc.pageIds()[0]!)?.backdrop ?? null;

  it("OH69 (D7) : isWordConverted et editableOffered : original et nom Word ; PDF déposé ; autre Office", () => {
    expect([isWordConverted({ name: "cours.docx", original: DOCX }), isWordConverted({ name: "COURS.ODT", original: DOCX }), isWordConverted({ name: "cours.docx" }), isWordConverted({ name: "diapos.pptx", original: DOCX })]).toEqual([true, true, false, false]);
    expect([editableOffered({ name: "a.pdf" }), editableOffered({ name: "x.docx" }), editableOffered({ name: "cours.doc", original: DOCX }), editableOffered({ name: "diapos.pptx", original: DOCX }), editableOffered({ name: "notes.xlsx", original: DOCX })]).toEqual([true, true, true, true, true]);
    // OI75 : tout fichier Office converti (original et nom Office) ; un PDF nommé .pptx sans original n'en est pas un.
    expect([isOfficeConverted({ name: "diapos.pptx", original: DOCX }), isOfficeConverted({ name: "NOTES.XLSX", original: DOCX }), isOfficeConverted({ name: "cours.docx", original: DOCX }), isOfficeConverted({ name: "diapos.pptx" }), isOfficeConverted({ name: "a.pdf", original: DOCX })]).toEqual([true, true, true, false, false]);
  });
  // Test qui distingue (D7) : la page (T9) pose la question par `editableOffered` ; `openPdfDocument` doit suivre ce même
  // prédicat. Une condition recopiée (celle d'avant, `original === undefined`, ou une liste d'extensions à part) diverge
  // sur au moins une ligne de la table.
  it("OH69 (D7) : en « editable », openPdfDocument extrait si et seulement si editableOffered (un seul prédicat)", async () => {
    const files = [{ name: "a.pdf", blob: new Blob([PDF_HEAD]) }, { name: "x.docx", blob: new Blob([PDF_HEAD]) }, { name: "a.pdf", blob: new Blob([PDF_HEAD]), original: DOCX }, word("cours.docx"), word("COURS.DOC"), word("Cours.Odt"), word("diapos.pptx"), word("notes.xlsx"), word("tableur.ods"), word("diapos.odp")];
    const extracted: boolean[] = [];
    for (const f of files) {
      const extract = pages();
      const r = await openPdfDocument(f, deps(extract), "editable");
      extracted.push(extract.mock.calls.length > 0);
      r.doc.free();
    }
    expect(extracted).toEqual(files.map((f) => editableOffered(f)));
    expect(extracted).toEqual([true, true, false, true, true, true, true, true, true, true]); // OI75 : tout Office converti
  });
  it("OH69 (D7, D9, D17) : Word converti en « editable » : texte et image, aucun fond, onglet <racine>.roomboard, aucun original", async () => {
    const extract = pages();
    const r = await openPdfDocument(word("Cours d'été 2.docx"), deps(extract), "editable");
    const p = r.doc.pageIds()[0]!;
    expect([backdrop(r), r.doc.elementIdsOfKind(p, "text").length, r.doc.elementIdsOfKind(p, "image").length, r.tabName, r.notices, extract.mock.calls.length]).toEqual([null, 1, 1, "Cours d'été 2.roomboard", [], 1]);
    expect(r.doc.citedAssets().some((a) => a.name === "Cours d'été 2.docx")).toBe(false);
    r.doc.free();
  });
  it("OI9 : Word converti, police absente : avis en tête, dans les deux modes ; repli compris ; pptx et PDF déposé : aucun", async () => {
    const original = new Blob([nodeFs.readFileSync(`${webRoot}/src/fixtures/IllustrativeCases.docx`) as BlobPart]);
    const fontAvailable = (f: string): boolean => f !== "Albertus Medium";
    const albertus = "Police Albertus Medium absente : remplacée par une police proche.";
    for (const mode of ["page", "editable"] as const) {
      const r = await openPdfDocument({ name: "cas.docx", blob: new Blob([PDF_HEAD]), original }, { ...deps(pages()), fontAvailable }, mode);
      expect([r.fontNotices, r.notices]).toEqual([[albertus], []]);
      r.doc.free();
    }
    const failed = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    const fallback = await openPdfDocument({ name: "cas.docx", blob: new Blob([PDF_HEAD]), original }, { ...deps(failed), fontAvailable }, "editable");
    expect([fallback.fontNotices, fallback.notices]).toEqual([[albertus], [officeFallbackMessage("cas.docx")]]);
    fallback.doc.free();
    for (const f of [{ name: "cas.pptx", blob: new Blob([PDF_HEAD]), original }, { name: "cas.docx", blob: new Blob([PDF_HEAD]) }]) {
      const r = await openPdfDocument(f, { ...deps(pages()), fontAvailable }, "editable");
      expect([r.fontNotices, r.notices]).toEqual([undefined, []]);
      r.doc.free();
    }
  });
  it("OI75 : diapos.pptx et notes.xlsx convertis en « editable » : lus en éléments modifiables, aucun fond, onglet <racine>.roomboard", async () => {
    for (const name of ["diapos.pptx", "notes.xlsx"]) {
      const extract = pages();
      const r = await openPdfDocument({ name, blob: new Blob([PDF_HEAD]), original: DOCX }, deps(extract), "editable");
      const p = r.doc.pageIds()[0]!;
      expect([backdrop(r), r.tabName, extract.mock.calls.length, r.doc.elementIdsOfKind(p, "text").length, r.doc.elementIdsOfKind(p, "image").length], name).toEqual([null, `${name.split(".")[0]}.roomboard`, 1, 1, 1]);
      r.doc.free();
    }
  });
  it("OI75 : diapos.pptx converti en « page » : fond pdf-page, original gardé, rien d'extrait (inchangé)", async () => {
    const extract = pages();
    const r = await openPdfDocument({ name: "diapos.pptx", blob: new Blob([PDF_HEAD]), original: DOCX }, deps(extract), "page");
    expect([backdrop(r)?.kind, backdrop(r)?.original !== null, r.tabName, extract.mock.calls.length]).toEqual(["pdf-page", true, "diapos.roomboard", 0]);
    r.doc.free();
  });
  it("OI75 : diapos.pptx dont la lecture modifiable échoue : repli en fond figé, original gardé, avis de repli", async () => {
    const failed = vi.fn(async () => {
      throw new Error("extraction cassée");
    });
    const r = await openPdfDocument({ name: "diapos.pptx", blob: new Blob([PDF_HEAD]), original: DOCX }, deps(failed), "editable");
    expect([backdrop(r)?.kind, backdrop(r)?.original !== null, r.notices]).toEqual(["pdf-page", true, [officeFallbackMessage("diapos.pptx")]]);
    r.doc.free();
  });
  it("OH69 (D8) : PDF nommé x.docx sans original, « editable » : lu comme un PDF déposé, onglet x.docx.roomboard", async () => {
    const r = await openPdfDocument({ name: "x.docx", blob: new Blob([PDF_HEAD]) }, deps(pages()), "editable");
    expect([backdrop(r), r.tabName, r.notices]).toEqual([null, "x.docx.roomboard", []]);
    r.doc.free();
  });
  it("OH69 (D14) : extraction qui rejette : fond figé, original gardé, onglet cours.roomboard, avis du repli seul", async () => {
    const extract = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    const r = await openPdfDocument(word(), deps(extract), "editable");
    expect([backdrop(r)?.kind, backdrop(r)?.original !== null, r.tabName, r.notices]).toEqual(["pdf-page", true, "cours.roomboard", [officeFallbackMessage("cours.docx")]]);
    expect(officeFallbackMessage("cours.docx")).toBe("cours.docx : le texte et les images n'ont pas pu devenir modifiables. Le document est importé tel quel.");
    r.doc.free();
  });
  it("OH69 (D14) : contrôle refusé (liste invalide) : même repli", async () => {
    const r = await openPdfDocument(word(), deps(pages(1, Float32Array.of(99))), "editable");
    expect([backdrop(r)?.kind, r.notices]).toEqual(["pdf-page", [officeFallbackMessage("cours.docx")]]);
    r.doc.free();
  });
  it("OH69 (D14) : le repli de la lecture passe sous busy, comme la lecture modifiable", async () => {
    let depth = 0;
    const seen: number[] = [];
    const pdf: PdfEngine = {
      open: async (): Promise<PdfFile> => {
        seen.push(depth);
        return { pageCount: 1, pageSize: async () => ({ w: 612, h: 792 }), renderTile: async () => ({}) as TileBitmap, destroy: () => {} };
      },
    };
    const busy = async <T,>(run: () => Promise<T>): Promise<T> => {
      depth++;
      try {
        return await run();
      } finally {
        depth--;
      }
    };
    const extract = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    const r = await openPdfDocument(word(), { ...pdfDeps(pdf), editable: { ...editable(extract), busy } }, "editable");
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((d) => d > 0)).toBe(true);
    r.doc.free();
  });
  it("OH69 (D14) : la cause de l'échec de la lecture modifiable reste en console, avec le nom du fichier", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const extract = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    const r = await openPdfDocument(word(), deps(extract), "editable");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain("cours.docx");
    expect(String(warn.mock.calls[0]![0])).toContain("extraction cassée");
    warn.mockRestore();
    r.doc.free();
  });
  it("OH69 (D14) : repli dont readPdfFile échoue : son message tel quel, aucun avis de repli", async () => {
    const extract = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    await expect(openPdfDocument(word(), deps(extract, fakePdf({ fail: "cassé" })), "editable")).rejects.toMatchObject({ message: "Ouverture impossible (cours.docx) : cassé" });
  });
  it("OH69 (D14) : PDF déposé dont l'extraction rejette : rejet de la lecture modifiable tel quel, aucun repli (OG99)", async () => {
    const extract = vi.fn(async (_b: Uint8Array): Promise<never> => {
      throw new Error("extraction cassée");
    });
    await expect(openPdfDocument({ name: "a.pdf", blob: new Blob([PDF_HEAD]) }, deps(extract), "editable")).rejects.toMatchObject({ message: "Ouverture impossible (a.pdf) : extraction cassée" });
  });
  it("OH69 (D15) : document fait d'images : OFFICE_SCAN_MESSAGE à la place de PDF_SCAN_MESSAGE, fond figé, original gardé", async () => {
    const extract = vi.fn(async (_b: Uint8Array) => ({ kind: "scan" as const, total: 1 }));
    const r = await openPdfDocument(word(), deps(extract), "editable");
    expect([backdrop(r)?.kind, backdrop(r)?.original !== null, r.tabName, r.notices]).toEqual(["pdf-page", true, "cours.roomboard", [OFFICE_SCAN_MESSAGE]]);
    expect(OFFICE_SCAN_MESSAGE).toBe("Ce document est fait d'images. Il est importé tel quel : le bouton « Reconnaître le texte » peut lire son texte.");
    r.doc.free();
  });
  it("OH69 (D15) : PDF déposé fait d'images : PDF_SCAN_MESSAGE inchangé (OG99)", async () => {
    const extract = vi.fn(async (_b: Uint8Array) => ({ kind: "scan" as const, total: 1 }));
    const r = await openPdfDocument({ name: "a.pdf", blob: new Blob([PDF_HEAD]) }, deps(extract), "editable");
    expect(r.notices).toEqual([PDF_SCAN_MESSAGE]);
    r.doc.free();
  });
  it("OH69 (D16) : 501 pages en Word modifiable : avis des 500 premières pages au nom du document", async () => {
    const r = await openPdfDocument(word(), deps(pages(501)), "editable");
    expect(r.notices).toEqual([pdfFirstPagesMessage("cours.docx", 501)]);
    r.doc.free();
  });
  it("OH69 : Word converti sans mode, ou sans deps.editable : mode page, original gardé (C16)", async () => {
    const a = await openPdfDocument(word(), deps(pages()));
    const b = await openPdfDocument(word(), pdfDeps(fakePdf({ pages: 1 })), "editable");
    expect([backdrop(a)?.kind, backdrop(b)?.kind, a.tabName]).toEqual(["pdf-page", "pdf-page", "cours.roomboard"]);
    a.doc.free();
    b.doc.free();
  });
});

describe("exportBlocked (cli-partage, R3, D6)", () => {
  it("image citée absente du magasin : UNREAD_ASSETS_MESSAGE ; document sans image : null", () => {
    const doc = fakeCore.blank();
    expect(exportBlocked(doc, createAssetStore())).toBeNull();
    doc.apply({ type: "AddImage", page: doc.pageIds()[0]!, asset: { id: ID, name: "a.png", mime: "image/png", size: 3 }, w: 10, h: 10, matrix: [1, 0, 0, 1, 0, 0] });
    expect(exportBlocked(doc, createAssetStore())).toBe(UNREAD_ASSETS_MESSAGE);
    doc.free();
  });
});

describe("exportBoardDocument (cli-partage, R4, D7, D8)", () => {
  it("sans copy (CLI) : aucun saveParts sur le document d'origine", async () => {
    const doc = fakeCore.blank();
    rect(doc);
    const save = vi.spyOn(doc, "saveParts");
    await exportBoardDocument(doc, createAssetStore(), "iwb", { ports: ports() });
    expect(save).not.toHaveBeenCalled();
    doc.free();
  });
  it("avec copy (page) : saveParts(copy.now(), APP_VERSION) une fois, une copie libérée ; octets et avertissements égaux à ceux sans copie", async () => {
    const doc = fakeCore.blank();
    rect(doc);
    const { core, copies, freed } = spyCore();
    const save = vi.spyOn(doc, "saveParts");
    const read = vi.spyOn(doc, "pageIds");
    const withCopy = await exportBoardDocument(doc, createAssetStore(), "iwb", { ports: ports(), copy: { core, now: () => T1 } });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(T1, APP_VERSION);
    expect(copies).toHaveLength(1);
    expect(freed).toEqual(copies);
    save.mockRestore();
    expect(copies[0]!.pageIds).toHaveBeenCalled(); // writeBoardFile écrit la copie…
    expect(read).not.toHaveBeenCalled(); // …jamais le document d'origine
    read.mockRestore();
    const without = await exportBoardDocument(doc, createAssetStore(), "iwb", { ports: ports() });
    expect(withCopy.bytes).toEqual(without.bytes);
    expect(withCopy.warnings).toEqual(without.warnings);
    doc.free();
  });
  it("écriture refusée : rejette la même erreur, sans préfixe (D8) ; avec copy, la copie est libérée quand même", async () => {
    const err = new Error("écriture refusée");
    const refusing = ports({
      write: async () => {
        throw err;
      },
    });
    const doc = fakeCore.blank();
    await expect(exportBoardDocument(doc, createAssetStore(), "ubz", { ports: refusing })).rejects.toBe(err);
    const { core, copies, freed } = spyCore();
    await expect(exportBoardDocument(doc, createAssetStore(), "ubz", { ports: refusing, copy: { core, now: () => T1 } })).rejects.toBe(err);
    expect(copies).toHaveLength(1);
    expect(freed).toEqual(copies);
    doc.free();
  });
});

// Vrai cœur (D7) : chargé en Node comme desktop-page.test.ts ; exigé sous ROOMBOARD_WASM_REQUIRED=1.
interface NodeFs { existsSync(p: string): boolean; readFileSync(p: string): Uint8Array }
const nodeFs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;
const proc = (globalThis as { process?: { env: Record<string, string | undefined>; cwd(): string } }).process;
const webRoot = proc?.cwd() ?? "."; // vitest tourne depuis `apps/web`
const wasmPath = `${webRoot}/src/wasm/roomboard_wasm_bg.wasm`;
const present = nodeFs.existsSync(wasmPath);
async function loadReal(): Promise<CoreFactory> {
  const mod = (await import(/* @vite-ignore */ `file://${webRoot}/src/wasm/roomboard_wasm.js`)) as WasmModule & { initSync(o: { module: Uint8Array }): unknown };
  mod.initSync({ module: nodeFs.readFileSync(wasmPath) });
  return createWasmCore(mod);
}
const real: CoreFactory | null = present ? await loadReal() : null;

it("cli-partage : le vrai cœur est présent quand il est exigé", () => {
  if (proc?.env["ROOMBOARD_WASM_REQUIRED"] === "1") expect(present).toBe(true);
});

describe.skipIf(real === null)("exportBoardDocument sur le vrai cœur : created (cli-partage, D7)", () => {
  const createdOf = (doc: CoreDocument, now: string): string => (JSON.parse(new TextDecoder().decode(doc.saveParts(now, APP_VERSION)[0])) as { created: string }).created;
  it("vrai cœur : avec copy, created du document d'origine fixé à copy.now() (comportement de la page)", async () => {
    const doc = real!.blank();
    await exportBoardDocument(doc, createAssetStore(), "iwb", { ports: ports(), copy: { core: real!, now: () => T1 } });
    expect(createdOf(doc, T2)).toBe(T1);
    doc.free();
  });
  it("vrai cœur : sans copy, created encore libre (un saveParts à T2 rend T2)", async () => {
    const doc = real!.blank();
    await exportBoardDocument(doc, createAssetStore(), "iwb", { ports: ports() });
    expect(createdOf(doc, T2)).toBe(T2);
    doc.free();
  });
});

describe("OH1 (T7) : polices à l'ouverture d'un tableau", () => {
  it("OH1 (D15, DA3) : faces et lignes de police remplies ; sans police : champs absents (comportement d'avant)", async () => {
    const page: BoardListPage = { background: null, objects: [{ kind: "text", m: [1, 0, 0, 1, 0, 0], x: 0, y: 0, boxWidth: 100, boxHeight: 20, size: 20, color: "#000000", spans: [{ text: "a", attrs: { font: "Calibri" } }] }] };
    const withFont = ports({ read: async () => [{ ...encodeBoardList([page]), warnings: [] }] });
    const file = { name: "Cours.iwb", blob: new Blob([enc("<iwb/>")]), format: "iwb" as const };
    const r = await openBoardDocument(file, { ...readDeps(withFont), available: (f: string) => isShipped(f) });
    expect(r.faces).toEqual([{ family: "Calibri", bold: false, italic: false }]);
    expect(r.fontNotices).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    expect(r.notices).toEqual([]);
    const plain = await openBoardDocument(file, readDeps(onePage([])));
    expect(["faces" in plain, "fontNotices" in plain]).toEqual([false, false]);
    r.doc.free();
    plain.doc.free();
  });
});
