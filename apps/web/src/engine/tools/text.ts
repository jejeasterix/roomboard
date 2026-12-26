/**
 * Outil Texte (D14, CL4-2 à CL4-6) : un clic ouvre une boîte (nouvelle, ou le texte touché, masqué de la scène pendant
 * l'édition) ; la saisie se fait dans la zone de la page (hôte injecté : `app/text-editor.ts`) ; une seule SetText à la
 * validation, portant les segments de la zone (C7b, R6), hauteur mesurée par `layoutRich` sur eux. Composition IME (CL4-3) : toute demande de validation attend
 * `compositionend` (porte partagée, `commit-gate.ts`) ; rien n'est écrit pendant la composition. Clic pendant l'édition : valide seulement.
 */
import type { Command, Matrix, TextElement, TextSpan } from "../../core/api";
import { lookFrom, textAlignOf, toLook, type Look, type LookPatch, type TextAlign } from "../../core/look";
import { plainSpans, sameSpans } from "../../core/rich-text";
import { isNote, labelMatrix, labelPlacement, labelSizeOf, noteInner } from "../../core/shape-label";
import { IDENTITY_MATRIX, translateMatrix } from "../../core/shapes";
import type { FormatAction, FormatState } from "../rich-edit";
import { screenToWorld, type Camera } from "../camera";
import { anchorFraction, DEFAULT_TEXT_BOX_WIDTH, TEXT_LINE_HEIGHT, fittedTextWidth, layoutRich, lineEnd, NEUTRAL_SPACING, richBoxHeight, spacingOf, type Measure, type TextSpacing } from "../text-layout";
import { editedCellSizes } from "../table-geom";
import { EMPTY_OVERLAY } from "../render/overlay";
import { createCommitGate } from "./commit-gate";
import { magnetPoint } from "./magnet";
import { NO_LIVE, type GestureTool, type LivePart, type ToolContext } from "./tool";

export const TEXT_HIT_TOL_PX = 6;

export interface TextStyle {
  readonly color: string;
  readonly size: number;
  /** OG11 : transparence du style courant (0..100) pour une boîte neuve ; absente : opaque. */
  readonly opacity?: number;
  /** T28 : alignement du style courant ; absent ou `left` : rien écrit. */
  readonly textAlign?: TextAlign;
  /** T31 : police du style courant (absente : la normale) ; portée par les segments d'une boîte neuve. */
  readonly font?: string;
  /** OG91 (D17) : interligne du style courant, écrit seulement s'il n'est pas neutre (1,25). */
  readonly lineHeight?: number;
  /** OG91 (D17) : espace après le paragraphe du style courant, écrit seulement s'il n'est pas neutre (0). */
  readonly spaceAfter?: number;
}

export interface TextEditSession {
  readonly page: string;
  /** null : nouvelle boîte. */
  readonly id: string | null;
  /** OG33 : forme dont on écrit le texte ; `id` reste null. */
  readonly shape?: string;
  /** Matrice monde de la boîte (translation pour une boîte neuve). */
  readonly matrix: Matrix;
  readonly boxWidth: number;
  /** OG79 : texte logé dans une case : édité à la largeur d'un clic, sa boîte reprend sa ligne la plus longue à la validation. */
  readonly lodged?: boolean;
  /** OH73 : texte libre d'une ligne rouvert (titre d'un PDF importé, boîte serrée sur sa ligne) : largeur la plus grande,
   *  jusqu'au bord droit de la page (Infinity en page infinie). La zone s'élargit avec la frappe au lieu de replier, et ne replie qu'à cette largeur ;
   *  à la validation, la boîte prend sa ligne la plus longue, jamais moins large qu'avant.
   *  OJ38 : texte centré ou à droite : même règle, mais l'ancre reste (le milieu, le bord droit) : la boîte s'élargit des
   *  deux côtés (borne : le bord de la page le plus proche, deux fois sa distance au milieu) ou vers la gauche (borne : le
   *  bord gauche de la page) ; à la validation, `x` suit l'élargissement. */
  readonly grow?: number;
  /** OS4 : largeur de la boîte à l'ouverture, une fois la saisie écrite sans être fermée : `boxWidth` suit ce qui est écrit,
   *  la boîte ne redevient jamais plus étroite qu'ici. Absent : `boxWidth`. */
  readonly minWidth?: number;
  readonly color: string;
  readonly size: number;
  readonly initial: string;
  /** Segments à l'ouverture (C7, T11) : la hauteur prévoit ceux d'après l'édition ; boîte neuve : un segment vide. */
  readonly spans: readonly TextSpan[];
  /** Fond opaque de la zone (cellule de tableau, C10a HC10-10) ; absent : transparent. */
  readonly background?: string;
  /** D15 : alignement de la zone (case de tableau) ; absent : gauche. */
  readonly align?: TextAlign;
  /** T32 : police du style courant d'une boîte neuve, pour que la zone la montre pendant la frappe ; absente : la normale. */
  readonly font?: string;
  /** OG91 (D18) : interligne et espaces de la boîte ; absent : neutres. */
  readonly spacing?: TextSpacing;
  /** OH16 (D26) : séance d'une note : la zone où le texte doit tenir ; la taille suit la frappe, de `size` à `min`. */
  readonly fit?: { readonly w: number; readonly h: number };
}

/** Zone de saisie de la page (DOM, T56 ; riche en C7b, R18) : le moteur n'en connaît que ceci. */
export interface TextEditorHost {
  open(session: TextEditSession, camera: Camera): void;
  close(): void;
  value(): string;
  /** Segments de la séance (C7b, R18) ; fermée : un segment vide. */
  spans(): readonly TextSpan[];
  /** Action de la barre ou d'un raccourci sur la sélection (R8) ; fermée ou pendant une composition : sans effet. */
  format(a: FormatAction): void;
  /** État de la barre (R15) ; fermée : null. */
  formatState(): FormatState | null;
  /** OG91 (D19) : l'aspect de la boîte ouverte a changé ; la zone suit (interligne, alignement). */
  restyle?(spacing: TextSpacing, align: TextAlign): void;
}

/** Contenu lu dans la zone de saisie. */
interface Typed {
  readonly content: string;
  readonly spans: readonly TextSpan[];
}

export interface TextTool extends GestureTool {
  editing(): TextEditSession | null;
  composing(): boolean;
  compositionStart(): void;
  compositionEnd(): void;
  /** Échap, clic ailleurs, perte du focus, outil ou page quittés : valide, ou attend la fin de la composition. */
  requestCommit(): void;
  /** OS4 (H2) : écrit la saisie ouverte sans la fermer (avant un enregistrement, un export, une fermeture) ; la frappe
   *  continue dans la zone. Vrai si la saisie n'est pas dans le document : composition en cours, texte existant vidé (le
   *  cœur supprimerait l'élément sous la zone ouverte : seule la validation le fait) ou commande refusée. */
  checkpoint(): boolean;
  /** Barre de format (C7b, DAR4) : relayée à la zone si une saisie est ouverte, hors composition (R5). */
  format(a: FormatAction): void;
  formatState(): FormatState | null;
  /** La zone a changé sélection ou format : l'état du moteur est republié (R15). */
  formatChanged(): void;
  /** OG90 : ouvre le texte `id` de la page montrée sans clic (double-clic de l'outil Sélection, Entrée) ; false : pas un
   *  texte de la page, ou une saisie déjà ouverte. */
  edit(id: string): boolean;
  /** OG33 (choix 8, 9) : séance sur le texte de la forme `id` ; faux si ce n'est pas une forme à texte. */
  openLabel(id: string): boolean;
  /** OG91 (D19) : séance ouverte hors forme : relit l'aspect, met la séance à jour et prévient la zone ; sinon rien. */
  restyle?(): void;
  /** OG91 (D16) : hauteur de chaque texte de `ids` sous l'aspect patché ; une FormatText de hauteur seule par texte dont
   *  elle change, à envoyer dans le même lot que le SetStyle. */
  refit?(ids: readonly string[], patch: LookPatch): Command[];
}

/** Clés de mise en page d'un patch posées sur un aspect (`null` retire), relu comme le cœur (`toLook`). */
const LAYOUT_KEYS = ["lineHeight", "spaceBefore", "spaceAfter", "textAlign"] as const;
function patchedLook(look: Look | undefined, patch: LookPatch): Look | undefined {
  const out: Record<string, unknown> = { ...look };
  for (const k of LAYOUT_KEYS) {
    if (!(k in patch)) continue;
    const v = patch[k];
    if (v === null || v === undefined) delete out[k];
    else out[k] = v;
  }
  return toLook(out);
}

export function createTextTool(ctx: ToolContext, host: TextEditorHost, style: () => TextStyle, measure: Measure): TextTool {
  let session: TextEditSession | null = null;
  let live: LivePart = NO_LIVE;
  /** Aspect du style courant pour une boîte neuve (transparence, alignement) ; relu à la validation pour que le panneau agisse pendant la saisie. */
  const currentLook = (): Look | undefined => {
    const st = style();
    return lookFrom({ strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: st.opacity ?? 100, textAlign: st.textAlign ?? "left", ...(st.lineHeight !== undefined ? { lineHeight: st.lineHeight } : {}), ...(st.spaceAfter !== undefined ? { spaceAfter: st.spaceAfter } : {}) }, null);
  };
  /** OG91 (D18) : aspect qui met la boîte en lignes : celui du texte rouvert, sinon le style courant. */
  const layoutOf = (s: TextEditSession): Look | undefined => {
    if (s.id === null) return currentLook();
    const el = ctx.doc.element(s.id);
    return el?.kind === "text" ? el.look : undefined;
  };
  /** Espacement et alignement à poser dans la séance : seulement s'ils ne sont pas neutres. */
  const styling = (look: Look | undefined): { spacing?: TextSpacing; align?: TextAlign } => {
    const spacing = spacingOf(look);
    const align = textAlignOf(look);
    return { ...(spacing !== NEUTRAL_SPACING ? { spacing } : {}), ...(align !== "left" ? { align } : {}) };
  };
  /** Porte IME (CL4-3), partagée avec l'outil Tableau : toute validation attend la fin d'une composition. */
  const gate = createCommitGate(() => commit(), () => session !== null);

  /** Texte et segments de la zone ; la police d'une boîte neuve (`font`) est posée sur les segments qui n'en ont pas. */
  const typedIn = (s: TextEditSession): Typed => {
    const typed = host.spans();
    const font = s.font;
    return { content: host.value(), spans: font === undefined ? typed : typed.map((x) => (x.attrs.font === undefined ? { ...x, attrs: { ...x.attrs, font } } : x)) };
  };

  /** Valide la boîte ouverte (une SetText au plus, portant les segments de la zone, R6) ; la session est fermée avant
   *  `host.close()` (blur réentrant sans effet). */
  const commit = (): void => {
    const s = session;
    if (!s) return;
    const typed = typedIn(s);
    const hadHidden = live.hidden.size > 0;
    session = null;
    gate.reset();
    live = NO_LIVE;
    host.close();
    // La boucle est arrêtée (outil inactif) : sans image, l'id masqué resterait invisible jusqu'au geste suivant.
    if (hadHidden) ctx.requestFrame?.();
    ctx.stateChanged?.();
    write(s, typed);
    if (s.shape !== undefined) ctx.labelDone?.(s.shape);
  };

  /** Écrit `typed` dans le document ; rend la séance à jour (id de la boîte créée, texte écrit), la même si rien n'est à
   *  écrire (texte inchangé, boîte neuve vide), null si la commande est refusée. */
  const write = (s: TextEditSession, { content, spans }: Typed): TextEditSession | null => {
    if (s.shape !== undefined) {
      if (content === s.initial) return s;
      return ctx.run({ type: "SetShapeLabel", id: s.shape, label: content }) === null ? null : { ...s, initial: content, spans };
    }
    if (s.id === null && content === "") return s;
    // R6 : texte et segments inchangés : aucune commande ; mise en forme seule (S6) : la commande part.
    if (s.id !== null && content === s.initial && sameSpans(spans, s.spans)) return s;
    const look0 = layoutOf(s);
    const look = s.id === null ? currentLook() : undefined;
    const floor = s.minWidth ?? s.boxWidth;
    const boxWidth = s.lodged
      ? (fittedTextWidth({ spans, size: s.size, boxWidth: s.boxWidth }, measure) ?? s.boxWidth)
      : s.grow
        ? Math.max(floor, fittedTextWidth({ spans, size: s.size, boxWidth: s.grow }, measure) ?? s.grow)
        : s.boxWidth;
    // OJ38 : texte qui s'élargit, centré ou à droite : le milieu ou le bord droit ne bougent pas (la boîte se décale de la moitié ou de tout l'élargissement).
    const widened = s.grow === undefined ? 0 : boxWidth - s.boxWidth;
    const shift = -widened * anchorFraction(s.align);
    const boxHeight = richBoxHeight(layoutRich(spans, { size: s.size }, boxWidth, measure, spacingOf(look0), textAlignOf(look0)));
    const set: Command = { type: "SetText", page: s.page, id: s.id, x: s.matrix[4], y: s.matrix[5], content, color: s.color, size: s.size, boxWidth, boxHeight, spans, ...(s.id === null && look ? { look } : {}) };
    // OJ1 : texte logé : sa case reprend la taille exigée par le texte édité, dans le même lot (un seul Ctrl+Z).
    const el = s.lodged && s.id !== null ? ctx.doc.element(s.id) : null;
    const sizes = el?.kind === "text" ? editedCellSizes(ctx.doc, s.page, el, { ...el.text, content, spans, boxWidth, boxHeight }, measure) : null;
    // `SetText` ne déplace pas un texte existant : le décalage de l'ancre part dans le même lot (un seul Ctrl+Z).
    const batch: Command[] = [set];
    if (sizes !== null) batch.push(sizes);
    if (shift !== 0 && s.id !== null) batch.push({ type: "Transform", ids: [s.id], matrix: translateMatrix(shift, 0) });
    const change = batch.length > 1 && ctx.runAll !== undefined ? ctx.runAll(batch) : ctx.run(set);
    const id = s.id ?? change?.ids[0];
    if (change === null || id === undefined) return null;
    return {
      ...s,
      id,
      initial: content,
      spans,
      ...(s.grow === undefined ? {} : { boxWidth, minWidth: floor, matrix: [s.matrix[0], s.matrix[1], s.matrix[2], s.matrix[3], s.matrix[4] + shift, s.matrix[5]] }),
    };
  };

  const start = (next: TextEditSession, hidden: string | null, cam: Camera): void => {
    session = next;
    live = hidden === null ? NO_LIVE : { ...NO_LIVE, hidden: new Set([hidden]) };
    gate.reset();
    host.open(next, cam);
    ctx.stateChanged?.();
  };

  /**
   * OH73 : texte qui s'élargira avec la frappe : libre (hors case), droit, sans saut de ligne (OJ38 : l'ancre reste le bord
   * gauche, le milieu s'il est centré, le bord droit s'il est à droite), tenu sur une ligne qui remplit sa boîte (titre d'un PDF importé : boîte de la ligne
   * plus 6 % et une taille, `TEXT_WIDTH` de `platform/pdf-board.ts` ; seuil : un dixième et deux tailles, pour qu'une
   * police remplacée plus étroite passe encore ; un texte posé à la main garde sa boîte d'un clic). Borne : le bord de la page ; aucune
   * en page infinie.
   */
  const growOf = (page: string, el: TextElement): { grow?: number } => {
    const [a, b, c, d, tx] = el.transform;
    const view = ctx.doc.page(page);
    const t = el.text;
    const align = textAlignOf(el.look);
    if (view === null || el.cell !== undefined || a !== 1 || b !== 0 || c !== 0 || d !== 1 || t.content.includes("\n")) return {};
    const lines = layoutRich(t.spans, { size: t.size }, t.boxWidth, measure, spacingOf(el.look), align);
    if (lines.length !== 1 || t.boxWidth - lineEnd(lines[0]!) > t.boxWidth / 10 + 2 * t.size) return {};
    const middle = tx + t.boxWidth / 2;
    const room = align === "right" ? tx + t.boxWidth : align === "center" ? 2 * Math.min(middle, view.width - middle) : view.width - tx;
    const grow = view.mode === "infinite" ? Infinity : room;
    return grow > t.boxWidth ? { grow } : {};
  };

  /** Rouvre le texte `el` (masqué de la scène pendant l'édition). */
  const reopen = (page: string, el: TextElement, cam: Camera): void =>
    start(
      {
        page,
        id: el.id,
        matrix: el.transform,
        // OG79 : la boîte d'un texte logé a été réduite à sa ligne ; l'édition reprend la largeur d'un clic.
        boxWidth: el.cell === undefined ? el.text.boxWidth : Math.max(el.text.boxWidth, DEFAULT_TEXT_BOX_WIDTH),
        lodged: el.cell !== undefined,
        ...growOf(page, el),
        color: el.style.color,
        size: el.text.size,
        initial: el.text.content,
        spans: el.text.spans,
        ...styling(el.look),
      },
      el.id,
      cam,
    );

  const open = (x: number, y: number): void => {
    const page = ctx.page();
    const cam = ctx.camera();
    const hit = ctx.doc.hitTest(page, x, y, TEXT_HIT_TOL_PX / cam.zoom);
    const el = hit === null ? null : ctx.doc.element(hit);
    if (el?.kind === "text") return reopen(page, el, cam);
    const st = style();
    const [px, py] = magnetPoint(ctx, page, x, y); // OT70 : aimant, comme le départ d'une forme
    start({ page, id: null, matrix: [1, 0, 0, 1, px, py], boxWidth: DEFAULT_TEXT_BOX_WIDTH, color: st.color, size: st.size, initial: "", spans: plainSpans(""), ...(st.font !== undefined ? { font: st.font } : {}), ...styling(currentLook()) }, null, cam);
  };

  /** OG33 (choix 8, 9) : séance sur le texte de la forme `id`, zone centrée dans sa boîte ; la forme est masquée et
   *  repeinte sans son texte (fantôme `noLabel`). */
  const openLabel = (id: string): boolean => {
    const el = ctx.doc.element(id);
    if (el?.kind !== "shape") return false;
    // C5 : boîte et repère en monde, sans l'échelle de la forme (même calcul que l'écran et l'export).
    const place = labelPlacement(el.shape, el.transform);
    if (place === null) return false;
    const box = place.box;
    if (session) gate.request();
    const label = el.shape.label ?? "";
    const spans = plainSpans(label);
    // OH16 (D26) : une note s'ouvre à sa taille réduite et suit la frappe ; tout autre texte de forme : 24, sans `fit`.
    const note = isNote(el);
    const inner = note ? noteInner(box) : null;
    const size = labelSizeOf(el, label, box, measure);
    const height = Math.max(richBoxHeight(layoutRich(spans, { size }, box.w, measure)), size * TEXT_LINE_HEIGHT);
    session = {
      page: ctx.page(), id: null, shape: id, matrix: labelMatrix(place, height), boxWidth: box.w, color: el.style.color, size, initial: label, spans,
      ...(inner !== null ? { fit: { w: inner.w, h: inner.h } } : {}),
    };
    live = { ...NO_LIVE, hidden: new Set([id]), overlay: { ...EMPTY_OVERLAY, ghosts: [{ id, matrix: IDENTITY_MATRIX, noLabel: true }] } };
    gate.reset();
    host.open(session, ctx.camera());
    ctx.stateChanged?.();
    return true;
  };

  /** OS15 (E2-9) : pointeur dont l'appui a ouvert une boîte neuve ; un pincement (`abort`) la referme si elle est vide. */
  let openedBy: number | null = null;

  return {
    openLabel,
    refit(ids, patch) {
      const out: Command[] = [];
      for (const id of ids) {
        const el = ctx.doc.element(id);
        if (el?.kind !== "text") continue;
        const a = patchedLook(el.look, patch);
        const t = el.text;
        const boxHeight = richBoxHeight(layoutRich(t.spans, { size: t.size }, t.boxWidth, measure, spacingOf(a), textAlignOf(a)));
        if (boxHeight !== t.boxHeight) out.push({ type: "FormatText", id, start: 0, len: 0, attrs: {}, boxHeight });
      }
      return out;
    },
    restyle() {
      const s = session;
      if (s === null || s.shape !== undefined) return;
      const { spacing, align } = styling(layoutOf(s));
      // OJ38 : l'ancre de l'élargissement a été choisie pour l'ancien alignement : un autre alignement referme la borne (la boîte replie comme avant).
      const { spacing: _s, align: _a, grow: _g, ...rest } = s;
      const kept = (align ?? "left") === (s.align ?? "left") && s.grow !== undefined ? { grow: s.grow } : {};
      session = { ...rest, ...kept, ...(spacing !== undefined ? { spacing } : {}), ...(align !== undefined ? { align } : {}) };
      host.restyle?.(spacing ?? NEUTRAL_SPACING, align ?? "left");
    },
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s) return;
      if (session) {
        gate.request();
        return;
      }
      const [x, y] = screenToWorld(ctx.camera(), s.x, s.y);
      open(x, y);
      const opened = session as TextEditSession | null; // posé par `open` : TypeScript le croit encore nul
      openedBy = opened !== null && opened.id === null && opened.shape === undefined ? pointerId : null;
    },
    extend() {
      // la saisie passe par l'hôte
    },
    frame() {
      // rien à pousser
    },
    close(pointerId, how) {
      // le clic a tout fait au begin
      if (how === "abort" && pointerId === openedBy && host.value() === "") commit();
      openedBy = null;
    },
    live: () => live,
    active: () => false,
    leave() {
      gate.request();
    },
    editing: () => session,
    composing: () => gate.composing(),
    compositionStart() {
      gate.compositionStart();
    },
    compositionEnd() {
      gate.compositionEnd();
    },
    requestCommit() {
      gate.request();
    },
    checkpoint() {
      const s = session;
      if (s === null) return false;
      if (gate.composing()) return true;
      const typed = typedIn(s);
      if (s.id !== null && typed.content === "") return true;
      const next = write(s, typed);
      if (next === null) return true;
      session = next;
      // Boîte neuve : son élément existe maintenant dans la scène ; masqué, comme un texte rouvert.
      if (s.id === null && next.id !== null) {
        live = { ...NO_LIVE, hidden: new Set([next.id]) };
        ctx.requestFrame?.();
      }
      return false;
    },
    format(a) {
      if (session !== null && !gate.composing()) host.format(a);
    },
    formatState: () => (session === null ? null : host.formatState()),
    formatChanged() {
      ctx.stateChanged?.();
    },
    edit(id) {
      if (session !== null) return false;
      const page = ctx.page();
      const el = ctx.doc.elementIds(page).includes(id) ? ctx.doc.element(id) : null;
      if (el?.kind !== "text") return false;
      reopen(page, el, ctx.camera());
      return true;
    },
  };
}
