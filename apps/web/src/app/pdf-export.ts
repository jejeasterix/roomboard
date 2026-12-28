/**
 * Export PDF (C12, PF20, PF21, DAPF3) : un seul export, assemblé par `pdf-lib` (chargé au premier export par
 * `deps.loadPdfLib`). Pages dans l'ordre du document. Page à fond `pdf-page` : la page d'origine recopiée
 * (`copyPages` : flux, polices, texte, annotations intacts), puis la superposition du contenu RoomBoard posée sur la
 * CropBox en tenant compte de /Rotate ; sans contenu, recopiée telle quelle. Autre page (ou indice au-delà du PDF
 * d'origine, PC7) : page neuve de 842 pt de large, à la proportion de `pageExportRect` (Page : cadre étendu jusqu'au
 * contenu, soit max(1080, bas du contenu) × 842 / 1920 pour la page par défaut ; Infini : boîte du contenu ∪ fond, sinon
 * 1920 × 1080, DA4), peinte de la couleur de la page quand elle n'est pas blanche (OI75). La superposition
 * vient d'un producteur interchangeable : PNG (b, `pdf-overlay.ts`) ou page vectorielle `krilla` (c).
 *
 * Le document n'est lu qu'au départ, avant le premier `await` : l'onglet peut se fermer pendant l'export (`dispose`
 * libère le document Wasm, `board-session.ts`). `deps.alive()` est relu entre les étapes, comme les opérations de
 * l'espace de travail (`workspace.ts`, `alive: () => !released.has(t)`) ; onglet fermé : l'export rend null.
 *
 * Repli (PF20) : un PDF que pdf.js a ouvert mais que `pdf-lib` refuse sort en image de ses pages (rendues par pdf.js,
 * `deps.rasterPage`), l'annotation au-dessus, avec `rasterized` vrai (avis `PDF_RASTER_MESSAGE`) ; jamais ailleurs, le
 * texte et les vecteurs d'origine seraient perdus (U34).
 *
 * Cadres (OI68, D20-D22, DA5) : l'export travaille par unités. Une page qui a des cadres (`slideFrames`) donne une unité
 * par cadre, dans l'ordre des diapos : rectangle = celui du cadre (jamais `pageExportRect`, qui l'étendrait jusqu'au
 * contenu), page `A4_PT` exacte pour un cadre A4 (jamais tirée de 842 pt de large), sinon 842 pt de large ; l'unité est
 * la paire (page, cadre), jamais la page seule (couleur et `requestOf` par unité). Page sans cadre, page à fond
 * `pdf-page` et `deps.wholePages` : une unité par page, comme avant. Élément dont le centre est hors de tout cadre :
 * `outsideFrames` (avis `PDF_OUTSIDE_FRAMES_MESSAGE`).
 */
import type { PDFDocument, PDFPage } from "pdf-lib";
import { PAGE_HEIGHT, PAGE_WIDTH, PDF_PAGE_KIND, type Bounds, type ElementView } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { frameAt, frameMembers, slideFrames, type SlideFrame } from "../engine/frames";
import { pageFrame, type PageRect } from "../engine/page";
import { A4_PT } from "../grid-edit";
import type { MoneyMark } from "../core/money-mark";
import { notePrintable, realMoney } from "../engine/maths/money";
import { paintedBounds } from "../engine/render/relief";
import { tryParseColor } from "../engine/render/webgl2";

export const NEW_PAGE_WIDTH = 842;
export const PDF_CUT_MESSAGE = "du contenu hors des pages PDF n'est pas exporté";
export const PDF_RASTER_MISSING_MESSAGE = "page d'origine du PDF illisible : page vierge à la place";
export const PDF_RASTER_MESSAGE = "PDF d'origine non recopié : pages en image";
/** OI68 (D21) : un élément a son centre hors de tout cadre d'une page exportée par cadres. */
/** OS5 (R6-3) : aucun repli en image (CLI) : le PDF garde un carré vide à la place du caractère. */
export const PDF_MISSING_GLYPHS_MESSAGE = "des caractères absents de la police (✓, ∈, emoji…) sont des carrés vides dans le PDF";
/** OT91, OT93 : règle de la Banque centrale européenne et de la Banque d'Angleterre pour l'impression (`notePrintable`). */
export const PDF_PLAIN_NOTES_MESSAGE = "des billets seraient imprimés trop près de leur taille réelle, ou coupés par le bord : un dessin simple les remplace dans le PDF (règle des banques centrales) ; pour garder le vrai dessin, les agrandir, les réduire ou les poser en entier dans la page";
export const PDF_OUTSIDE_FRAMES_MESSAGE = "du contenu hors des cadres n'est pas exporté";

export type PdfLib = Pick<typeof import("pdf-lib"), "PDFDocument" | "PDFObjectCopier" | "PDFName" | "PDFPage" | "degrees" | "rgb">;

/** Ce que l'export lit d'un fond et d'un document : un `CoreDocument` s'y branche tel quel. */
export interface ExportBackdrop {
  readonly asset: string;
  readonly kind: string;
  readonly page: number | null;
  readonly rect: Bounds | null;
}
export interface ExportSource {
  pageIds(): string[];
  elementIds(page: string): readonly string[];
  bounds(ids: readonly string[]): Bounds | null;
  page(id: string): {
    readonly backdrop: ExportBackdrop | null;
    readonly grid: { readonly visible: boolean } | null;
    /** DA4 : champs du cadre (`pageFrame`) ; absents : 1920 × 1080, mode Page. */
    readonly width?: number;
    readonly height?: number;
    readonly mode?: string;
    /** OI75 : couleur de la page (`#rrggbb`) ; absente ou blanche : rien n'est peint sous le contenu. */
    readonly background?: string;
  } | null;
  /** OI68 (DA5) : cadres de la page (`slideFrames`) ; absents : aucun cadre, export d'avant. */
  elementIdsOfKind?(page: string, kind: string): readonly string[];
  element?(id: string): ElementView | null;
  /** OT89 : nom d'une image, pour l'ombre d'un solide. */
  asset?(id: string): { readonly name: string } | null;
}
/** Superposition demandée : rectangle monde exporté, boîte vue (points, après /Rotate) où la poser. */
export interface OverlayRequest {
  readonly pageId: string;
  readonly rect: Bounds;
  readonly box: { readonly w: number; readonly h: number };
  /** OT91 : billets que la règle d'impression refuse à cette taille : dessin schématique. */
  readonly plainNotes?: ReadonlySet<string>;
}
export type Overlay = { readonly kind: "png"; readonly bytes: Uint8Array } | { readonly kind: "pdf"; readonly bytes: Uint8Array; readonly index: number; /** OS5 (R6-3) : un caractère de la page manque à la police. */ readonly missing?: true };
/** Producteur interchangeable (DAPF3, PC6) : une réponse par requête, dans l'ordre ; null : rien à poser. */
export interface OverlayProducer {
  pages(requests: readonly OverlayRequest[]): Promise<readonly (Overlay | null)[]>;
}
/** Page d'origine rendue en PNG par pdf.js ; `w` × `h` : taille de la page vue, en points (viewport à l'échelle 1). */
export interface RasterPage {
  readonly png: Uint8Array;
  readonly w: number;
  readonly h: number;
}
export interface ExportDeps {
  loadPdfLib(): Promise<PdfLib>;
  readonly overlay: OverlayProducer;
  /** Faux dès que l'onglet est fermé : l'export s'arrête et rend null. */
  alive(): boolean;
  /** Repli seulement, quand `pdf-lib` refuse le PDF d'origine ; null : page absente du PDF (page neuve, PC7). */
  rasterPage(asset: string, index: number): Promise<RasterPage | null>;
  /** OI68 (D22) : une page PDF par page, cadres compris (« Exporter en PDF (pages entières) ») ; absent : par cadre. */
  readonly wholePages?: boolean;
}
export interface ExportResult {
  readonly bytes: Uint8Array;
  readonly pages: number;
  /** Du contenu sortait d'une page PDF et a été coupé (PF20, `PDF_CUT_MESSAGE`). */
  readonly cut: boolean;
  /** Au moins une page d'origine reprise : nom `<base> annoté.pdf` (PF19). */
  readonly annotated: boolean;
  /** Au moins un PDF d'origine refusé par `pdf-lib`, ses pages reprises en image (`PDF_RASTER_MESSAGE`). */
  readonly rasterized: boolean;
  /** Repli en image sans image pour au moins une page d'origine : page neuve à la place (`PDF_RASTER_MISSING_MESSAGE`). */
  readonly rasterMissing: boolean;
  /** OI68 (D21) : un élément d'une page exportée par cadres a son centre hors de tout cadre (`PDF_OUTSIDE_FRAMES_MESSAGE`). */
  readonly outsideFrames: boolean;
  /** OS5 (R6-3) : une page écrite porte un caractère absent de sa police (`PDF_MISSING_GLYPHS_MESSAGE`). */
  readonly missingGlyphs?: true;
  /** OT91 : un billet au moins est sorti en dessin schématique (`PDF_PLAIN_NOTES_MESSAGE`). */
  readonly plainNotes?: true;
}

export type Quarter = 0 | 90 | 180 | 270;
export interface Box4 {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly rotate: Quarter;
}

/** /Rotate ramené à 0, 90, 180 ou 270 (sens horaire, multiple de 90). */
export const quarterOf = (angle: number): Quarter => ((((Math.round(angle / 90) * 90) % 360) + 360) % 360) as Quarter;

/** Taille de la page vue (points) : CropBox, largeur et hauteur échangées à 90° et 270°. */
export function viewBox(cropBox: Box4, rotate: number): { w: number; h: number } {
  const q = quarterOf(rotate);
  return q === 90 || q === 270 ? { w: cropBox.height, h: cropBox.width } : { w: cropBox.width, h: cropBox.height };
}

/**
 * Coin bas gauche et rotation (sens trigonométrique, `drawImage` / `drawPage` de pdf-lib) d'une superposition dessinée
 * dans le repère de la page vue, posée sur une page tournée de `rotate` (/Rotate, sens horaire). Viewport de pdf.js :
 * 0° u = x − x0, v = y1 − y ; 90° u = y − y0, v = x − x0 ; 180° u = x1 − x, v = y − y0 ; 270° u = y1 − y, v = x1 − x.
 */
export function placement(cropBox: Box4, rotate: number): Placement {
  const { x, y, width, height } = cropBox;
  const q = quarterOf(rotate);
  if (q === 90) return { x: x + width, y, rotate: 90 };
  if (q === 180) return { x: x + width, y: y + height, rotate: 180 };
  if (q === 270) return { x, y: y + height, rotate: 270 };
  return { x, y, rotate: 0 };
}

/** Ce que l'export garde d'une unité (une page, ou un cadre d'une page, OI68), lu avant le premier `await`. */
interface Snapshot {
  readonly id: string;
  readonly pdf: { readonly asset: string; readonly index: number; readonly rect: Bounds } | null;
  readonly bounds: Bounds | null;
  readonly content: boolean;
  /** Cadre de la page (DA4) ; null en Infini. */
  readonly frame: PageRect | null;
  /** Rectangle du fond, quel qu'en soit le genre ; null sans fond. */
  readonly backdrop: Bounds | null;
  /** OI75 : couleur de la page peinte sous une page neuve ; null : blanche, transparente ou illisible. */
  readonly color: PageColor | null;
  /** OI68 (DA5) : rectangle monde du cadre exporté seul ; null : la page entière (règle d'avant). */
  readonly frameRect: Bounds | null;
  /** OI68 (D20) : taille de la page neuve en points, `A4_PT` exact pour un cadre A4 ; null : 842 pt de large. */
  readonly size: readonly [number, number] | null;
  /** OT91 : billets au vrai dessin de la page. */
  readonly notes: readonly PlacedNote[];
}
/** Billet posé : taille en unités de la page, boîte, cadre qui le coupe. */
interface PlacedNote {
  readonly id: string;
  readonly mark: MoneyMark;
  readonly size: readonly [number, number];
  readonly box: Bounds;
  readonly frame: Bounds | null;
}
function notesOn(doc: ExportSource, ids: readonly string[], frames: readonly SlideFrame[]): PlacedNote[] {
  return ids.flatMap((id) => {
    const el = doc.element?.(id);
    const mark = el?.kind === "shape" ? realMoney(el) : null;
    const around = mark?.kind === "note" ? doc.bounds([id]) : null;
    if (el?.kind !== "shape" || mark === null || around === null) return [];
    const [a, b, c, d] = el.transform;
    // Le trait, compté par `bounds`, n'est pas peint : un billet posé contre le bord n'est pas coupé.
    const pen = (el.style.width / 2) * Math.max(Math.hypot(a, b), Math.hypot(c, d)) + 0.01;
    const box = { x0: around.x0 + pen, y0: around.y0 + pen, x1: around.x1 - pen, y1: around.y1 - pen };
    const size = [el.shape.w * Math.hypot(a, b), el.shape.h * Math.hypot(c, d)] as const;
    return [{ id, mark, size, box, frame: frameAt(frames, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2)?.rect ?? null }];
  });
}
const MM_PER_PT = 25.4 / 72;
/** Billets de `notes` présents dans `rect`, imprimé sur `width` points, que la règle refuse. */
function refusedNotes(notes: readonly PlacedNote[], rect: Bounds, width: number): ReadonlySet<string> {
  const mm = (width * MM_PER_PT) / (rect.x1 - rect.x0);
  const seen = notes.filter(({ box: b }) => b.x1 > rect.x0 && b.x0 < rect.x1 && b.y1 > rect.y0 && b.y0 < rect.y1);
  return new Set(seen.filter((n) => !notePrintable(n.mark, [n.size[0] * mm, n.size[1] * mm], outside(n.box, rect) || (n.frame !== null && outside(n.box, n.frame)))).map((n) => n.id));
}

/** OI75 : couleur de page en composantes 0..1 et son opacité (0..1). */
export interface PageColor {
  readonly rgb: readonly [number, number, number];
  readonly opacity: number;
}

/** OI75 : couleur lue comme à l'écran (`tryParseColor`) ; blanc opaque, transparent, absent ou illisible (nom CSS) :
 *  null (la page neuve reste celle d'avant). */
export function pageColorOf(background: string | undefined): PageColor | null {
  const c = background === undefined ? null : tryParseColor(background);
  if (c === null) return null;
  const [r, g, b, a] = c;
  if (a === 0 || (r === 1 && g === 1 && b === 1 && a === 1)) return null;
  return { rgb: [r, g, b], opacity: a };
}

const union = (a: Bounds | null, b: Bounds | null): Bounds | null =>
  a === null ? b : b === null ? a : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };

/**
 * Rectangle monde d'une page neuve (DA4) : Page → le cadre de `pageFrame` (déjà étendu par le fond) étendu vers le bas
 * jusqu'au contenu ; Infini → boîte du contenu ∪ fond (une unité au moins de côté), sinon 1920 × 1080.
 */
export function pageExportRect(frame: PageRect | null, content: Bounds | null, backdrop: Bounds | null): Bounds {
  if (frame !== null) return { x0: frame.x0, y0: frame.y0, x1: frame.x1, y1: Math.max(frame.y1, content?.y1 ?? 0) };
  const box = union(content, backdrop);
  if (box === null) return { x0: 0, y0: 0, x1: PAGE_WIDTH, y1: PAGE_HEIGHT };
  return { x0: box.x0, y0: box.y0, x1: Math.max(box.x1, box.x0 + 1), y1: Math.max(box.y1, box.y0 + 1) };
}

const outside = (b: Bounds, r: Bounds): boolean => b.x0 < r.x0 || b.y0 < r.y0 || b.x1 > r.x1 || b.y1 > r.y1;

/** OI68 : cadres de `page` dans l'ordre des diapos ; source sans `elementIdsOfKind` ou `element` : aucun. */
function framesOf(doc: ExportSource, page: string): readonly SlideFrame[] {
  const { elementIdsOfKind, element } = doc;
  if (elementIdsOfKind === undefined || element === undefined) return [];
  return slideFrames({ elementIdsOfKind: (p, kind) => elementIdsOfKind.call(doc, p, kind), element: (id) => element.call(doc, id) }, page);
}

/** OI68 (D21) : un élément (cadre exclu, boîte connue) dont le centre n'est dans aucun cadre (`frameMembers`). */
function outsideOf(doc: ExportSource, page: string, ids: readonly string[], frames: readonly SlideFrame[]): boolean {
  const element = doc.element;
  if (element === undefined) return false;
  const members = frameMembers({ elementIds: (p) => doc.elementIds(p), element: (id) => element.call(doc, id), bounds: (b) => doc.bounds(b) }, page, frames);
  const frameIds = new Set(frames.map((f) => f.id));
  return ids.some((id) => !frameIds.has(id) && !members.has(id) && doc.bounds([id]) !== null);
}

function snapshot(doc: ExportSource, wholePages: boolean): { readonly units: Snapshot[]; readonly outside: boolean } {
  const units: Snapshot[] = [];
  let outside = false;
  for (const id of doc.pageIds()) {
    const view = doc.page(id);
    const ids = doc.elementIds(id);
    const b = view?.backdrop ?? null;
    const pdf = b !== null && b.kind === PDF_PAGE_KIND && b.page !== null && b.rect !== null ? { asset: b.asset, index: b.page, rect: { ...b.rect } } : null;
    const frame = pageFrame({ width: view?.width ?? PAGE_WIDTH, height: view?.height ?? PAGE_HEIGHT, backdrop: b, mode: view?.mode ?? "page" });
    const backdrop = b?.rect ? { ...b.rect } : null;
    // OT90 : l'ombre d'un objet en relief élargit le bord d'export, sauf si l'objet tient dans la page : son format ne change pas.
    // OT89 : celle d'un solide, seulement sur une page infinie ; un cadre fixe ne grandit pas pour elle.
    const bounds = ids.length > 0 ? doc.bounds(ids) : null;
    const painted = bounds !== null && pdf === null && (frame === null || bounds.y1 > frame.y1) ? paintedBounds(doc, ids, frame === null) : bounds;
    const whole: Snapshot = { id, pdf, bounds: painted === null ? null : { ...painted }, content: ids.length > 0 || view?.grid?.visible === true, frame, backdrop, color: pageColorOf(view?.background), frameRect: null, size: null, notes: notesOn(doc, ids, framesOf(doc, id)) };
    // Page à fond `pdf-page` : cadres ignorés (le fond n'est pas dans la superposition, D20).
    const frames = wholePages || pdf !== null ? [] : framesOf(doc, id);
    if (frames.length === 0) {
      units.push(whole);
      continue;
    }
    outside ||= outsideOf(doc, id, ids, frames);
    for (const f of frames) {
      const size: readonly [number, number] | null = f.a4 === "portrait" ? A4_PT : f.a4 === "landscape" ? [A4_PT[1], A4_PT[0]] : null;
      units.push({ ...whole, frameRect: { ...f.rect }, size });
    }
  }
  return { units, outside };
}

export async function exportPdf(doc: ExportSource, assets: Pick<AssetStore, "get">, deps: ExportDeps): Promise<ExportResult | null> {
  const { units: snap, outside: outsideFrames } = snapshot(doc, deps.wholePages === true);
  const lib = await deps.loadPdfLib();
  if (!deps.alive()) return null;

  /** PDF d'origine chargé une fois par asset ; null : refusé par `pdf-lib` (repli en image). */
  const sources = new Map<string, Promise<PDFDocument | null>>();
  const sourceOf = (asset: string): Promise<PDFDocument | null> => {
    const hit = sources.get(asset);
    if (hit !== undefined) return hit;
    const blob = assets.get(asset);
    if (blob === undefined) throw new Error(`PDF d'origine absent (${asset})`);
    const loaded = blob.arrayBuffer().then(
      (a) =>
        lib.PDFDocument.load(new Uint8Array(a), { updateMetadata: false })
          .then((d) => {
            // en-tête seul : `load` accepte, puis le décompte lève (TypeError « Pages ») ; 0 page : refus aussi
            return d.getPageCount() > 0 ? d : null;
          })
          .catch(() => null),
      () => null,
    );
    sources.set(asset, loaded);
    return loaded;
  };

  /**
   * Pages à recopier d'un asset, par position dans le document. `copyPages` crée un copieur par appel (pdf-lib 1.17.1) :
   * page à page, polices et XObjects partagés seraient recopiés pour chaque page. On garde donc un seul copieur pour
   * toutes les pages de l'asset. Une page abîmée fait lever le copieur en laissant des références sans objet : on retire
   * les objets qu'elle a créés (numéros au-delà de la marque prise avant elle, que nulle page déjà recopiée ne
   * référence), on jette ce copieur et la page suivante en prend un neuf. Seule la page abîmée tombe en repli.
   */
  const copies = new Map<string, Promise<Map<number, PDFPage>>>();
  const copiesOf = (asset: string, src: PDFDocument): Promise<Map<number, PDFPage>> => {
    const hit = copies.get(asset);
    if (hit !== undefined) return hit;
    const wanted = snap.flatMap((q, pos) => (q.pdf !== null && q.pdf.asset === asset && q.pdf.index < src.getPageCount() ? [{ pos, index: q.pdf.index }] : []));
    const run = async (): Promise<Map<number, PDFPage>> => {
      const result = new Map<number, PDFPage>();
      let srcPages: PDFPage[];
      try {
        await src.flush();
        srcPages = src.getPages();
      } catch {
        return result; // PDF chargé mais abîmé : aucune page recopiée, tout tombe en repli en image
      }
      let copier = lib.PDFObjectCopier.for(src.context, out.context);
      for (const w of wanted) {
        const mark = out.context.largestObjectNumber;
        try {
          const original = srcPages[w.index];
          if (original === undefined) throw new Error(`page ${w.index + 1} illisible dans le PDF d'origine`);
          const node = copier.copy(original.node);
          // OS5 (W2-2) : page d'origine reprise deux fois (page dupliquée) : le copieur rend le même tableau `/Contents` aux
          // deux copies ; chacune a le sien, sinon chaque superposition se pose sur les deux.
          const contents = node.Contents();
          if (contents !== undefined && "asArray" in contents) node.set(lib.PDFName.of("Contents"), contents.clone(out.context));
          result.set(w.pos, lib.PDFPage.of(node, out.context.register(node), out));
        } catch {
          // page abîmée : absente du résultat (repli en image) ; ses objets partiels sont retirés
          for (const [ref] of [...out.context.enumerateIndirectObjects()]) if (ref.objectNumber > mark) out.context.delete(ref);
          copier = lib.PDFObjectCopier.for(src.context, out.context);
        }
      }
      return result;
    };
    const started = run();
    copies.set(asset, started);
    return started;
  };

  const out = await lib.PDFDocument.create({ updateMetadata: false });
  const pages: PDFPage[] = [];
  const requests: OverlayRequest[] = [];
  const requestOf = new Map<number, number>();
  let cut = false;
  let annotated = false;
  let rasterized = false;
  let rasterMissing = false;
  let plainNotes = false;
  for (const [k, p] of snap.entries()) {
    if (!deps.alive()) return null;
    let page: PDFPage | null = null;
    if (p.pdf !== null) {
      const src = await sourceOf(p.pdf.asset);
      let refused = src === null;
      if (src !== null && p.pdf.index < src.getPageCount()) {
        const copied = (await copiesOf(p.pdf.asset, src)).get(k);
        if (copied === undefined) refused = true; // PDF chargé mais abîmé : même repli qu'un refus de `load`
        else page = out.addPage(copied);
      }
      if (refused) {
        if (!deps.alive()) return null;
        const raster = await deps.rasterPage(p.pdf.asset, p.pdf.index);
        if (raster !== null) {
          page = out.addPage([raster.w, raster.h]);
          page.drawImage(await out.embedPng(raster.png), { x: 0, y: 0, width: raster.w, height: raster.h });
          rasterized = true;
        } else {
          rasterMissing = true; // page d'origine non rendue : page neuve ci-dessous, mais signalée
        }
      }
    }
    const kept = page !== null && p.pdf !== null;
    const rect = kept && p.pdf !== null ? p.pdf.rect : (p.frameRect ?? pageExportRect(p.frame, p.bounds, p.backdrop));
    if (page === null) {
      const [w, h] = p.size ?? [NEW_PAGE_WIDTH, ((rect.y1 - rect.y0) * NEW_PAGE_WIDTH) / (rect.x1 - rect.x0)];
      page = out.addPage([w, h]);
      // OI75 : couleur de la page sous la superposition, comme à l'écran : une image transparente la laisse voir.
      if (p.color !== null) page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: lib.rgb(...p.color.rgb), ...(p.color.opacity < 1 ? { opacity: p.color.opacity } : {}) });
    }
    annotated ||= kept;
    cut ||= kept && p.bounds !== null && outside(p.bounds, rect);
    pages.push(page);
    if (p.content) {
      requestOf.set(k, requests.length);
      const box = viewBox(page.getCropBox(), page.getRotation().angle);
      const refused = refusedNotes(p.notes, rect, box.w);
      plainNotes ||= refused.size > 0;
      requests.push({ pageId: p.id, rect, box, ...(refused.size > 0 ? { plainNotes: refused } : {}) });
    }
  }

  if (!deps.alive()) return null;
  const overlays = requests.length > 0 ? await deps.overlay.pages(requests) : [];
  if (!deps.alive()) return null;
  // Un `embedPages` par jeu d'octets (un seul copieur : ressources partagées embarquées une fois)
  const groups = new Map<Uint8Array, { src: PDFDocument; items: { k: number; index: number }[] }>();
  for (const [k] of pages.entries()) {
    const i = requestOf.get(k);
    const o = i === undefined ? null : (overlays[i] ?? null);
    if (o === null || o.kind !== "pdf") continue;
    let g = groups.get(o.bytes);
    if (g === undefined) {
      g = { src: await lib.PDFDocument.load(o.bytes, { updateMetadata: false }), items: [] };
      groups.set(o.bytes, g);
    }
    g.items.push({ k, index: o.index });
  }
  const forms = new Map<number, Awaited<ReturnType<PDFDocument["embedPage"]>>>();
  for (const g of groups.values()) {
    const embeddedPages = await out.embedPages(g.items.map((it) => g.src.getPage(it.index)));
    for (const [n, it] of g.items.entries()) {
      const f = embeddedPages[n];
      if (f !== undefined) forms.set(it.k, f);
    }
  }
  for (const [k, page] of pages.entries()) {
    const i = requestOf.get(k);
    if (i === undefined) continue;
    const o = overlays[i] ?? null;
    const r = requests[i];
    if (o === null || r === undefined) continue;
    const at = placement(page.getCropBox(), page.getRotation().angle);
    const where = { x: at.x, y: at.y, width: r.box.w, height: r.box.h, rotate: lib.degrees(at.rotate) };
    if (o.kind === "png") {
      page.drawImage(await out.embedPng(o.bytes), where);
    } else {
      const form = forms.get(k);
      if (form !== undefined) page.drawPage(form, where);
    }
  }
  const bytes = await out.save({ useObjectStreams: false });
  if (!deps.alive()) return null;
  return { bytes, pages: pages.length, cut, annotated, rasterized, rasterMissing, outsideFrames, ...(overlays.some((o) => o?.kind === "pdf" && o.missing) ? { missingGlyphs: true as const } : {}), ...(plainNotes ? { plainNotes: true as const } : {}) };
}
