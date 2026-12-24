// Aides des tests de la CLI : vrai Wasm (sauté s'il manque, exigé sous ROOMBOARD_WASM_REQUIRED=1, D2), entrées et
// sorties en mémoire, dossier temporaire sous os.tmpdir() (nettoyé), PNG fabriqué, ids du cœur normalisés par rang.
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { afterAll, describe } from "vitest";
import { zipStored } from "../../web/src/platform/zip-worker";
import { flipPages, iwbRaw3, iwbZip, notebookZip, olfZip, ubzZip } from "../../../scripts/essais/fabriques/tableaux.mjs";
import { makeFlipchart } from "../../../scripts/essais/fabriques/flipchart.mjs";
import { pdfPages, readPdf } from "../../../scripts/essais/fabriques/pdf.mjs";
import type { PdfLib } from "../../web/src/app/pdf-export";
import type { FormatsBinding } from "../../web/src/platform/container";
import { loadPdfLib } from "../../web/src/platform/pdf-load";
import { CliError } from "./contract";
import type { TestableIO } from "./session";
import { loadNodePdfjs, pdfjsFontsDir } from "./pdf-node";
import { wasmPresent } from "./wasm-node";

// Sorties JSON lues par les tests : forme libre, vérifiée par les assertions.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;

export const WEB_SRC = new URL("../../web/src/", import.meta.url);
export const PRESENT = wasmPresent(WEB_SRC);
export const REQUIRED = process.env["ROOMBOARD_WASM_REQUIRED"] === "1";
/** Blocs au vrai module : sautés sans `.wasm`, jamais sous `ROOMBOARD_WASM_REQUIRED=1` (le test de présence échoue). */
export const describeWasm = PRESENT ? describe : describe.skip;
export const XLSX_FIXTURE = fileURLToPath(new URL("../../../crates/roomboard-formats/tests/fixtures/valeurs.xlsx", import.meta.url));
/** `ROOMBOARD_NOW` des tests : 2026-11-23T00:00:00.000Z en millisecondes. */
export const FIXED_NOW = "1795392000000";

export interface MemoryIO extends TestableIO {
  readonly stdout: string[];
  readonly stderr: string[];
  json(): Json[];
  errors(): Json[];
}

/** Remplaçants du module des formats et de pdf-lib (`TestableIO`), absents : les vrais. */
export interface MemoryOptions {
  readonly formats?: () => Promise<FormatsBinding>;
  readonly pdfLib?: () => Promise<PdfLib>;
}

export function memoryIO(input: readonly string[] = [], env: Readonly<Record<string, string>> = {}, wasmDir: URL = WEB_SRC, { formats, pdfLib }: MemoryOptions = {}): MemoryIO {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return {
    out: (line) => {
      stdout.push(line);
    },
    err: (line) => {
      stderr.push(line);
    },
    lines: () =>
      (async function* () {
        yield* input;
      })(),
    env: { ROOMBOARD_NOW: FIXED_NOW, ...env },
    wasmDir,
    ...(formats === undefined ? {} : { formats }),
    ...(pdfLib === undefined ? {} : { pdfLib }),
    stdout,
    stderr,
    json: () => stdout.map((l) => JSON.parse(l) as Json),
    errors: () => stderr.map((l) => JSON.parse(l) as Json),
  };
}

/**
 * D11 (cli-partage) : charge le cœur et le module des formats une fois, dans le `beforeAll` du premier bloc qui exécute
 * un test sans condition, hors du délai de 5 s de ce test (patron de `pdf.test.ts:21-27`). Import dynamique : un
 * fichier qui n'appelle pas `warmModules` ne charge pas la session.
 */
export async function warmModules(): Promise<void> {
  const { nodeSession } = await import("./session");
  await (await nodeSession(memoryIO())).deps.formats();
}

const made: string[] = [];
afterAll(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
});
/** Dossier neuf sous `os.tmpdir()`, retiré à la fin du fichier de test. */
export function tmpDir(): string {
  const d = mkdtempSync(join(tmpdir(), "roomboard-cli-t-"));
  made.push(d);
  return d;
}

/**
 * Empreinte d'un fichier : octets, date de modification et inode. Un `writeAtomic` à l'identique change l'inode (rename
 * d'un temporaire) : comparer les empreintes distingue « non écrit » de « réécrit avec les mêmes octets » (H4).
 */
export function stampOf(path: string): { readonly bytes: string; readonly mtimeMs: number; readonly ino: number } {
  const st = statSync(path);
  return { bytes: readFileSync(path).toString("base64"), mtimeMs: st.mtimeMs, ino: st.ino };
}

/** Code de la `CliError` levée par `f`, « autre » pour une autre erreur, « aucune » sans erreur. */
export function codeOf(f: () => unknown): string {
  try {
    f();
  } catch (e) {
    return e instanceof CliError ? e.code : "autre";
  }
  return "aucune";
}

const pngChunk = (type: string, data: Buffer): Buffer => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_IEND = pngChunk("IEND", Buffer.alloc(0));
const pngIhdr = (w: number, h: number): Buffer => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return pngChunk("IHDR", ihdr);
};

/** PNG RVB 8 bits valide `w × h`, gris uni. */
export function pngBytes(w: number, h: number): Uint8Array {
  const row = 1 + 3 * w;
  const raw = Buffer.alloc(h * row, 0x80);
  for (let y = 0; y < h; y++) raw[y * row] = 0;
  return Buffer.concat([PNG_SIGNATURE, pngIhdr(w, h), pngChunk("IDAT", deflateSync(raw)), PNG_IEND]);
}

/** OG30 : en-tête PNG `w × h` (signature, IHDR, IEND, sans pixels) : assez pour la sonde de taille, pas pour un
 *  décodeur. Une image « trop de pixels » (plus de `MAX_PIXELS`) en quelques octets, au lieu de ~300 Mo à compresser. */
export function pngHead(w: number, h: number): Uint8Array {
  return Buffer.concat([PNG_SIGNATURE, pngIhdr(w, h), PNG_IEND]);
}

/** En-tête JPEG `w × h` (SOI, SOF0 à 3 composantes, EOI) : assez pour la sonde de taille, pas pour un décodeur. */
export function jpegBytes(w: number, h: number): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 0xff, w >> 8, w & 0xff, 0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00,
    0xff, 0xd9,
  ]);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Ids du cœur (UUID) remplacés par leur rang d'apparition (`#1`, `#2`…) ; les empreintes d'assets restent. */
export function normalizeIds(v: unknown, seen: Map<string, string> = new Map()): unknown {
  if (typeof v === "string" && UUID.test(v)) {
    if (!seen.has(v)) seen.set(v, `#${seen.size + 1}`);
    return seen.get(v);
  }
  if (Array.isArray(v)) return v.map((x) => normalizeIds(x, seen));
  if (typeof v === "object" && v !== null) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normalizeIds(x, seen)]));
  return v;
}

/** ZIP des fabriques (D28) : `zipStored` du produit, aucune dépendance ajoutée. */
export const fabZip = (files: Record<string, Uint8Array>): Uint8Array => zipStored(Object.entries(files).map(([path, bytes]) => ({ path, bytes })));

/** Les cinq tableaux fabriqués (D28) écrits dans `dir`. */
export function boardFixtures(dir: string): { readonly iwb: string; readonly iwbRaw: string; readonly ubz: string; readonly notebook: string; readonly olf: string; readonly flipchart: string } {
  const put = (name: string, bytes: Uint8Array): string => {
    const p = join(dir, name);
    writeFileSync(p, bytes);
    return p;
  };
  return {
    iwb: put("lecon.iwb", iwbZip(fabZip)),
    iwbRaw: put("brut.iwb", new TextEncoder().encode(iwbRaw3())),
    ubz: put("openboard.ubz", ubzZip(fabZip)),
    notebook: put("lecon.notebook", notebookZip(fabZip)),
    olf: put("cours.olf", olfZip(fabZip)),
    flipchart: put("cours.flipchart", makeFlipchart(flipPages(), deflateSync)),
  };
}

/** Module des formats simulé : seul `BoardReader.open` est donné, tout autre accès au conteneur lève « non appelé ». */
export const formatsWith = (open: () => unknown): FormatsBinding => {
  const fail = (): never => {
    throw new Error("non appelé");
  };
  return { ContainerReader: { open: fail }, ContainerWriter: { open: fail }, BoardReader: { open }, write_board_xml: () => [], notebook_order: () => [] } as unknown as FormatsBinding;
};

/**
 * D29 : lecteur de tableau dont `ops()` panique (piège Wasm) et dont `free()` lève ensuite l'erreur de wasm-bindgen sur
 * une valeur restée empruntée. `partOf` (board-reader.ts) garde la `RuntimeError` malgré l'`Error` de `free()` :
 * `boardJobReply` la relance, `nodeBoardPorts` appelle `onPanic`.
 */
export const borrowedAfterPanic = (): { ops(): never; texts(): string[]; warnings(): string[]; free(): never } => ({
  ops: () => {
    throw new WebAssembly.RuntimeError("unreachable");
  },
  texts: () => [],
  warnings: () => [],
  free: () => {
    throw new Error("attempted to take ownership of Rust value while it was borrowed");
  },
});
/** Module des formats dont le lecteur de tableau panique, `free()` levant ensuite à son tour (D29), pour `main`. */
export const panickingFormats = (): (() => Promise<FormatsBinding>) => {
  const mod = formatsWith(borrowedAfterPanic);
  return async () => mod;
};

/** PDF fabriqué (D43) de `n` pages « RoomBoard page i » 612 × 792, écrit dans `dir`. */
export async function pdfFixture(dir: string, name = "three.pdf", n = 3): Promise<string> {
  const p = join(dir, name);
  writeFileSync(p, await pdfPages(await loadPdfLib(), n));
  return p;
}

/** Relecture d'un PDF écrit (D43) : pages, texte par page, sous-types des XObject par page. */
export async function readPdfBack(path: string): Promise<{ pages: number; texts: string[]; overlays: string[][] }> {
  await loadNodePdfjs(); // worker de pdf.js posé dans le processus, comme la CLI (D32)
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const lib = await loadPdfLib();
  return readPdf(new Uint8Array(readFileSync(path)), {
    pdfjs,
    PDFDocument: lib.PDFDocument,
    PDFName: lib.PDFName,
    PDFDict: lib.PDFDict,
    PDFStream: lib.PDFStream,
    standardFontDataUrl: pathToFileURL(pdfjsFontsDir() + sep).href,
  });
}

/** D29, D38 : module des formats dont `write_pdf_pages` panique (piège Wasm) ; seul l'écrivain PDF est donné. */
export const pdfPanickingFormats = (): (() => Promise<FormatsBinding>) => {
  const mod = {
    ...formatsWith(() => {
      throw new Error("non appelé");
    }),
    write_pdf_pages: () => {
      throw new WebAssembly.RuntimeError("unreachable");
    },
  } as unknown as FormatsBinding;
  return async () => mod;
};

/** D39 : pdf-lib qui refuse tout PDF (`load` lève, superposition krilla comprise), `create` gardé (patron de `pdf-export.test.ts:297`). */
export const refusingPdfLib = (): (() => Promise<PdfLib>) => async () => {
  const base = await loadPdfLib();
  return {
    ...base,
    PDFDocument: {
      create: base.PDFDocument.create,
      load: async () => {
        throw new Error("refusé par pdf-lib");
      },
    },
  } as unknown as PdfLib;
};
