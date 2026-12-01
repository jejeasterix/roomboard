/**
 * Lecture modifiable d'un PDF (OG99, D5, D16 à D18, D24 à D26, DA5) : extraction (Worker de la page ou processus de la
 * CLI), contrôle de chaque page par `decodeBoardList` avec le budget du fichier, polices choisies sur ce poste
 * (`pickFont`, le document garde la police posée, H1-1), pose par `buildBoardDocument` avec une attente rendue entre deux
 * pages. Un PDF scanné (aucun texte visible, au moins une image) s'ouvre tel quel par `readPdfFile`, avec son avis.
 * Mêmes refus que `readPdfFile` (chiffré, illisible, sans page) et même avis des 500 premières pages ; avis des polices
 * et des éléments illisibles dans un seul message (`boardWarningsMessage`). OG91 (D28) : un paragraphe justifié n'est reflué
 * que s'il redonne les lignes du PDF (`softenJustified`). Aucun DOM.
 */
import { PDF_MAX_PAGES, type TextSpan } from "../core/api";
import { fontReplacedMessage, pickFont } from "../core/fonts";
import { BOARD_MAX_OBJECTS, BOARD_OBJECTS_MESSAGE, decodeBoardList, encodeBoardList, type BoardListPage, type BoardObject } from "../platform/board-list";
import { APP_VERSION, messageOf } from "../platform/controller";
import { PDF_EXTENSION, ROOMBOARD_EXTENSION } from "../platform/files";
import { layoutRich, NEUTRAL_SPACING, type Measure } from "../engine/text-layout";
import { headerDecode } from "../platform/image-import";
import { openFailedMessage } from "../platform/messages";
import { TEXT_WIDTH, type PdfFontSeen } from "../platform/pdf-board";
import type { PdfObjectsResult, PdfPagePart } from "../platform/pdf-objects-reader";
import { zoneFallbackMessage } from "../platform/pdf-zones";
import { PDF_ENCRYPTED_MESSAGE, PdfEncryptedError } from "../platform/pdf-render";
import { boardObjectCount, boardWarningsMessage, stem } from "./board-files";
import { buildBoardDocument } from "./board-io";
import type { PdfZoneRenderer } from "./pdf-zone-render";
import { PDF_NO_PAGE_MESSAGE, pdfFirstPagesMessage, readPdfFile, type PdfRead, type PdfReadDeps, type PdfSource } from "./pdf-convert";

export const PDF_SCAN_MESSAGE = "Ce PDF est une image scannée. Il est importé tel quel : le bouton « Reconnaître le texte » peut lire son texte.";

export interface EditablePdfDeps {
  /** Extraction (page : Worker `createPdfObjectsReader` ; CLI : `extractPdfObjectsInProcess`) ; PDF chiffré : PdfEncryptedError. */
  extract(bytes: Uint8Array): Promise<PdfObjectsResult>;
  /** Police installée sur ce poste (page : `createFontProbe` ; CLI : toujours vrai, H2-9). */
  installed(family: string): boolean;
  /** D25 : attente rendue entre deux pages posées ; absent : aucune. */
  yieldPage?(): Promise<void>;
  /** D25 : curseur d'attente pendant toute la lecture (`withConversionMark`) ; absent : aucun. */
  busy?<T>(run: () => Promise<T>): Promise<T>;
  /** D26 : « pdf-extraction p<n> » et « pdf-pose p<n> » en millisecondes ; absent : rien. */
  measure?(name: string, ms: number): void;
  /** OG91 (D28) : mesure du texte de la page ; absente (CLI, H1-3) : un paragraphe justifié garde ses lignes coupées. */
  readonly measureText?: Measure;
  /** OH68 (D18) : rendu des zones par le moteur de page (`pdfZoneRenderer`) ; absent (CLI, D19) : formes de remplacement. */
  zones?(pdf: Blob): Promise<PdfZoneRenderer>;
  now(): string;
}

const failed = (name: string, why: unknown): Error => new Error(openFailedMessage(name, why));
/** Budget de 100 000 éléments dépassé (`decodeBoardList`, `BoardError::TooBig`) : le message du tableau parle d'un
 *  « fichier de tableau », faux pour un PDF ; celui-ci renvoie au choix de la boîte qui l'ouvre quand même. */
export const PDF_TOO_MANY_MESSAGE = "Ce PDF contient trop d'éléments pour devenir modifiable. Importez-le avec « Garder la page telle quelle ».";
const reason = (e: unknown): string => {
  const m = messageOf(e);
  return m.includes(BOARD_OBJECTS_MESSAGE) ? PDF_TOO_MANY_MESSAGE : m;
};

/** D16, D17 : police choisie une fois par famille ; segments réécrits (groupes compris) ; une ligne d'avis par police remplacée. */
export function withFonts(pages: readonly BoardListPage[], fonts: readonly PdfFontSeen[], installed: (f: string) => boolean): { pages: BoardListPage[]; lines: string[] } {
  const chosen = new Map<string, string | null>();
  const lines: string[] = [];
  for (const f of fonts) {
    if (chosen.has(f.family)) continue;
    const c = pickFont(f.family, f.genre, installed);
    chosen.set(f.family, c.font);
    if (c.replaced) lines.push(fontReplacedMessage(f.family, c.font, c.same));
  }
  // Aucune police changée (la CLI, un poste qui a les polices) : pas de copie du document.
  if ([...chosen].every(([from, to]) => to === from)) return { pages: [...pages], lines };
  const span = (sp: TextSpan): TextSpan => {
    const from = sp.attrs.font;
    if (from === undefined || !chosen.has(from)) return sp;
    const to = chosen.get(from) ?? null;
    if (to === from) return sp;
    const { font: _gone, ...rest } = sp.attrs;
    return { text: sp.text, attrs: to === null ? rest : { ...rest, font: to } };
  };
  const obj = (o: BoardObject): BoardObject =>
    o.kind === "text" ? { ...o, spans: o.spans.map(span) } : o.kind === "table" ? { ...o, cells: o.cells.map((c) => ({ ...c, spans: c.spans.map(span) })) } : o.kind === "group" ? { kind: "group", children: o.children.map(obj) } : o;
  return { pages: pages.map((p) => ({ ...p, objects: p.objects.map(obj) })), lines };
}

/** OG91 (D28, DA6) : largeurs essayées pour refluer un paragraphe justifié, en multiples de la largeur W de ses lignes. */
export const REFLOW_WIDTHS: readonly number[] = [1, 1.01, 1.02, 1.03];
const r2 = (v: number): number => Math.round(v * 100) / 100;
const ceil2 = (v: number): number => Math.ceil(v * 100 - 1e-6) / 100;
type TextObject = Extract<BoardObject, { kind: "text" }>;

/** Reflux vérifié : `\n` → blanc, mise en lignes à W, W × 1,01… ; la première largeur qui redonne exactement les lignes du
 *  PDF est gardée (justifié, interligne gardés). Sinon, ou sans mesure : lignes coupées, largeur d'OG99
 *  (`pdf-board.ts`, W × TEXT_WIDTH + taille), alignement neutre (D7 : des lignes coupées ne s'étirent pas). */
function softened(o: TextObject, measure: Measure | undefined): TextObject {
  if (measure !== undefined) {
    const want = o.spans.map((sp) => sp.text).join("").split("\n").map((l) => l.trim());
    const spans = o.spans.map((sp) => ({ text: sp.text.replaceAll("\n", " "), attrs: sp.attrs }));
    for (const k of REFLOW_WIDTHS) {
      const boxWidth = ceil2(o.boxWidth * k);
      const got = layoutRich(spans, { size: o.size }, boxWidth, measure, NEUTRAL_SPACING, "justify").map((l) => l.segments.map((sg) => sg.text).join("").trim());
      if (got.length === want.length && got.every((l, i) => l === want[i])) return { ...o, spans, boxWidth };
    }
  }
  const { align: _justify, ...rest } = o;
  return { ...rest, boxWidth: r2(o.boxWidth * TEXT_WIDTH + o.size) };
}

/** OG91 (D28) : textes justifiés (groupes parcourus) reflués s'ils redonnent leurs lignes, sinon repli ; le reste inchangé. */
export function softenJustified(pages: readonly BoardListPage[], measure: Measure | undefined): BoardListPage[] {
  const obj = (o: BoardObject): BoardObject =>
    o.kind === "text" ? (o.align === "justify" ? softened(o, measure) : o) : o.kind === "group" ? { ...o, children: o.children.map(obj) } : o;
  return pages.map((p) => ({ ...p, objects: p.objects.map(obj) }));
}

/** OH68 (D19) : sans rendu de zone, l'image `zones/…` de chaque zone est remplacée par sa forme de remplacement (groupe si
 *  plusieurs objets), relue par le codec BoardList (objets venus du Worker : validés comme le flux) ; rend le nombre posé.
 *  Une zone rendue par le moteur de page (`rendered`, T18) garde son image. */
function zoneFallbacks(pages: BoardListPage[], part: PdfPagePart, left: number, rendered: ReadonlyMap<string, Blob>): number {
  const zones = (part.zones ?? []).filter((z) => !rendered.has(z.path));
  if (zones.length === 0) return 0;
  const by = new Map<string, BoardObject | null>();
  for (const z of zones) {
    const data = encodeBoardList([{ background: null, objects: [...z.fallback] }]);
    const objs = decodeBoardList(data.ops, data.texts, left)[0]?.objects ?? [];
    by.set(z.path, objs.length === 0 ? null : objs.length === 1 ? objs[0]! : { kind: "group", children: objs });
  }
  let n = 0;
  for (const [k, p] of pages.entries()) {
    const objects: BoardObject[] = [];
    for (const o of p.objects) {
      if (o.kind !== "image" || !by.has(o.path)) {
        objects.push(o);
        continue;
      }
      n++;
      const f = by.get(o.path)!;
      if (f !== null) objects.push(f);
    }
    pages[k] = { ...p, objects };
  }
  return n;
}

/** OH68 (D18) : chaque zone rendue par le moteur de page, PNG par chemin ; rendu null, erreur ou moteur absent : rien
 *  (la zone garde sa forme de remplacement). Le PDF est ouvert une fois, fermé à la fin. */
async function renderZones(parts: readonly PdfPagePart[], pdf: Blob, deps: EditablePdfDeps): Promise<Map<string, Blob>> {
  const rendered = new Map<string, Blob>();
  const zones = parts.flatMap((p) => p.zones ?? []);
  if (deps.zones === undefined || zones.length === 0) return rendered;
  let r: PdfZoneRenderer | null = null;
  try {
    r = await deps.zones(pdf);
    for (const z of zones) {
      const png = await r.render(z);
      if (png !== null) rendered.set(z.path, png);
    }
  } catch {
    // moteur de page indisponible : les zones non rendues gardent leur forme de remplacement
  } finally {
    r?.close();
  }
  return rendered;
}

/** D18 : PDF scanné ouvert tel quel (mode page), avis du scan en tête. */
async function scanned(file: PdfSource, deps: PdfReadDeps): Promise<PdfRead> {
  const r = await readPdfFile(file, deps);
  return { ...r, warnings: [PDF_SCAN_MESSAGE, ...r.warnings] };
}

export async function readEditablePdf(file: PdfSource, deps: PdfReadDeps & EditablePdfDeps): Promise<PdfRead> {
  const run = <T,>(f: () => Promise<T>): Promise<T> => (deps.busy === undefined ? f() : deps.busy(f));
  return run(async () => {
    const name = file.name;
    let result: PdfObjectsResult;
    try {
      result = await deps.extract(new Uint8Array(await file.blob.arrayBuffer()));
    } catch (e) {
      throw e instanceof PdfEncryptedError ? new Error(`${name} : ${PDF_ENCRYPTED_MESSAGE}`) : failed(name, messageOf(e));
    }
    if (result.kind === "scan") return scanned(file, deps);
    if (result.total === 0 || result.pages.length === 0) throw failed(name, PDF_NO_PAGE_MESSAGE);
    const parts = result.pages;
    // D18 : contrôle final — aucun texte visible posé et au moins une image : scan.
    if (parts.every((p) => p.visibleChars === 0) && parts.some((p) => p.images.length > 0)) return scanned(file, deps);
    let pages: BoardListPage[];
    let fontLines: string[];
    const zoneLines: string[] = [];
    const rendered = await renderZones(parts, file.blob, deps);
    try {
      // Budget du fichier passé part par part, comme `readBoardFile` (`board-convert.ts`, D16 de C13).
      const decoded: BoardListPage[] = [];
      let left = BOARD_MAX_OBJECTS;
      for (const part of parts) {
        const got = decodeBoardList(part.ops, part.texts, left);
        const fell = zoneFallbacks(got, part, left, rendered);
        if (fell > 0) zoneLines.push(zoneFallbackMessage(part.index + 1, fell));
        left -= boardObjectCount(got);
        decoded.push(...got);
        deps.measure?.(`pdf-extraction p${part.index + 1}`, part.ms);
      }
      ({ pages, lines: fontLines } = withFonts(decoded, parts.flatMap((p) => p.fonts), (f) => deps.installed(f)));
      pages = softenJustified(pages, deps.measureText);
    } catch (e) {
      throw failed(name, reason(e));
    }
    const media = new Map<string, Blob>();
    for (const part of parts) for (const im of part.images) media.set(im.path, new Blob([im.bytes as BlobPart], { type: im.path.endsWith(".svg") ? "image/svg+xml" : "image/png" }));
    for (const [path, png] of rendered) media.set(path, png);
    let since = performance.now();
    let posed = 0;
    const yieldPage = async (): Promise<void> => {
      deps.measure?.(`pdf-pose p${++posed}`, performance.now() - since);
      await deps.yieldPage?.();
      since = performance.now();
    };
    let built: Awaited<ReturnType<typeof buildBoardDocument>>;
    try {
      // OH29 : PNG de l'extraction (`encodePng`) : taille lue dans l'en-tête ; décodés une seule fois, au rendu.
      built = await buildBoardDocument(deps.core, pages, media, { makeAssets: () => deps.makeAssets(), decode: headerDecode, now: deps.now(), appVersion: APP_VERSION, yieldPage });
    } catch (e) {
      throw failed(name, reason(e));
    }
    const warnings: string[] = [];
    if (result.total > PDF_MAX_PAGES) warnings.push(pdfFirstPagesMessage(name, result.total));
    const lines = [...fontLines, ...zoneLines, ...built.warnings];
    if (lines.length > 0) warnings.push(boardWarningsMessage(name, lines));
    return { doc: built.doc, assets: built.assets, tabName: `${stem(name, PDF_EXTENSION)}${ROOMBOARD_EXTENSION}`, warnings };
  });
}
