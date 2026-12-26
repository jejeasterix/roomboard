/**
 * Outil Pot (C6a, D15) : aucun aperçu ; au relâché (`close("end")`), une commande au point d'appui, décidée par
 * `fillCommand` (couleur lue à ce moment, PC12) ; `cancel` et `abort` (paume, second doigt) n'écrivent rien (comme la
 * gomme, D39). Un clic = une commande = une étape (D2).
 * C6b (B13) : avec une file (`queue`), toutes les actions y passent dans l'ordre des clics ; une image donne `ImageFill`
 * avec la tolérance lue au relâché.
 * OG73 (D6, D8, D9, D14) : mode cases, quand l'aimant est allumé, que la page a un réseau de cases et que le point touché
 * ne vise ni une forme ni un autre objet (un ensemble de cases seulement) : toucher = une case, glisser = les cases
 * traversées, clavier = la case du curseur ; un geste = un lot (`runAll`), une étape. Le plan des commandes est évalué à
 * l'exécution (derrière un remplissage d'image, il lit l'état laissé par les gestes précédents). Ailleurs : chemin d'avant.
 */
import { screenToWorld } from "../camera";
import type { Change, Command } from "../../core/api";
import { planCells, readCellSets, TOO_MANY_CELLS_MESSAGE } from "../cell-sets";
import { FILL_HIT_TOL_PX, fillCommand, type FillRequest } from "../fill-target";
import type { CloseReason } from "../input/gesture";
import { inControl, isPanKey, nudgeKey, editAction, type KeyLike } from "../input/keys";
import { pageFrame } from "../page";
import { EMPTY_OVERLAY } from "../render/overlay";
import type { Measure } from "../text-layout";
import { cellAt, cellCenter, cellLatticeOf, cellsAlong, cellStep, type Cell, type CellLattice } from "./grid-cells";
import { magnetOn } from "./magnet";
import { MIN_SHAPE_PX } from "./shape";
import { HOLD_SLOP } from "./table";
import { CURSOR_HOME_PX } from "./node-cursor";
import { NO_LIVE, type FillTool, type LivePart, type ToolContext } from "./tool";

/** Geste en mode cases : réseau lu au contact et gardé, seuil, cases visées dans l'ordre. */
interface CellGesture {
  readonly lattice: CellLattice;
  readonly slop: number;
  readonly sx0: number;
  readonly sy0: number;
  moved: number;
  last: readonly [number, number];
  readonly cells: Cell[];
}

interface Press {
  readonly page: string;
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
  readonly cases?: CellGesture;
}

/** File du pot (C6b, B13, DAB2), tenue par l'application : toutes les actions du pot y passent dans l'ordre des clics. */
export interface FillToolQueue {
  /** Tolérance courante (0 à 100), lue au relâché comme la couleur (PC12). */
  tolerance(): number;
  submit(r: FillRequest, run: (c: Command) => Change | null, runAll?: (cs: readonly Command[]) => Change | null): void;
}

export function createFillTool(ctx: ToolContext, color: () => string | null, measure: Measure, queue?: FillToolQueue): FillTool {
  const presses = new Map<number, Press>();
  /** D14 : case du curseur clavier (null = caché) et dernière case visée. */
  let cursor: Cell | null = null;
  let lastCell: Cell | null = null;

  /** OT70 : jamais les cases d'une grille cachée, que l'aimant garde : le Pot colorerait une case invisible. */
  const latticeNow = (): CellLattice | null => {
    const grid = magnetOn(ctx) ? ctx.doc.page(ctx.page())?.grid : null;
    return grid?.visible === true ? cellLatticeOf(grid) : null;
  };
  const redraw = (): void => ctx.requestFrame?.();

  /** Une case dont le centre sort du cadre de la page Page est écartée (Infini : aucun cadre). */
  const inPage = (page: string, c: Cell): boolean => {
    const v = ctx.doc.page(page);
    const f = v ? pageFrame(v) : null;
    if (f === null) return true;
    const [x, y] = cellCenter(c);
    return x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1;
  };

  /** Un geste sur des cases : couleur lue ici (PC12), plan évalué à l'exécution (file) ou tout de suite (sans file). */
  function submitCells(page: string, cells: readonly Cell[], how: "tap" | "paint"): void {
    if (cells.length === 0) return;
    const col = color();
    const plan = (): readonly Command[] => {
      const p = planCells(readCellSets(ctx.doc, page), page, cells, col, how);
      if (p.tooMany) {
        ctx.notice?.(TOO_MANY_CELLS_MESSAGE);
        return [];
      }
      return p.commands;
    };
    if (queue === undefined) {
      const cmds = plan();
      if (cmds.length > 0) ctx.runAll?.(cmds);
      return;
    }
    queue.submit({ plan }, (c) => ctx.run(c), (cs) => ctx.runAll?.(cs) ?? null);
  }

  /** D6 c : le point ne vise rien, ou un ensemble de cases. */
  function casesAt(page: string, x: number, y: number, zoom: number): boolean {
    const id = ctx.doc.hitTest(page, x, y, FILL_HIT_TOL_PX / zoom);
    if (id === null) return true;
    const el = ctx.doc.element(id);
    return el?.kind === "fill" && el.fill.cells === true;
  }

  return {
    begin(pointerId, samples) {
      const s = samples.find((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
      if (!s) return;
      cursor = null; // D14 : le premier geste du pointeur cache le curseur
      const cam = ctx.camera();
      const [x, y] = screenToWorld(cam, s.x, s.y);
      const page = ctx.page();
      const lattice = latticeNow();
      if (lattice !== null && casesAt(page, x, y, cam.zoom)) {
        const first = cellAt(lattice, x, y);
        const slop = ctx.pointerType?.() === "touch" ? HOLD_SLOP : MIN_SHAPE_PX;
        const cells = inPage(page, first) ? [first] : [];
        presses.set(pointerId, { page, x, y, zoom: cam.zoom, cases: { lattice, slop, sx0: s.x, sy0: s.y, moved: 0, last: [x, y], cells } });
        redraw();
        return;
      }
      presses.set(pointerId, { page, x, y, zoom: cam.zoom });
    },
    extend(pointerId, samples) {
      const press = presses.get(pointerId);
      const g = press?.cases;
      if (press === undefined || g === undefined) return;
      const page = press.page;
      for (const s of samples) {
        if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
        g.moved = Math.max(g.moved, Math.hypot(s.x - g.sx0, s.y - g.sy0));
        if (g.moved < g.slop) continue;
        const p = screenToWorld(ctx.camera(), s.x, s.y);
        for (const c of cellsAlong(g.lattice, g.last, p)) if (inPage(page, c) && !g.cells.some((k) => k.key === c.key)) g.cells.push(c);
        g.last = p;
      }
      redraw();
    },
    frame() {},
    close(pointerId: number, how: CloseReason) {
      const p = presses.get(pointerId);
      presses.delete(pointerId);
      if (!p || how !== "end") {
        if (p?.cases) redraw();
        return;
      }
      const g = p.cases;
      if (g !== undefined) {
        const paint = g.moved >= g.slop;
        const first = g.cells[0];
        if (first !== undefined) lastCell = first;
        submitCells(p.page, paint ? g.cells : g.cells.slice(0, 1), paint ? "paint" : "tap");
        redraw();
        return;
      }
      const out = fillCommand(ctx.doc, p.page, p.x, p.y, p.zoom, color(), measure, ctx.isWebAsset);
      if (out === null) return;
      if (queue === undefined) {
        // Sans file (tests du moteur, amorce partielle) : commandes vectorielles seules ; une image ne change pas.
        if (out.type !== "ImageFill") ctx.run(out);
        return;
      }
      queue.submit(out.type === "ImageFill" ? { ...out, tolerance: queue.tolerance() } : { command: out }, (c) => ctx.run(c));
    },
    live(): LivePart {
      const g = [...presses.values()].find((p) => p.cases !== undefined)?.cases;
      if (g === undefined && cursor === null) return NO_LIVE;
      const rings = g === undefined ? [] : g.cells.map((c) => c.ring);
      return { ...NO_LIVE, overlay: { ...EMPTY_OVERLAY, cells: { color: color(), rings, cursor: g === undefined ? (cursor?.ring ?? null) : null } } };
    },
    active: () => presses.size > 0,
    // OR91 (A7) : le curseur de case ne reste pas à l'écran une fois l'outil quitté.
    leave(reason) {
      if (reason === "tool") cursor = null;
    },
    key(e: KeyLike): boolean {
      const l = latticeNow();
      if (l === null) return false;
      const nudge = nudgeKey(e);
      if (nudge !== null) {
        if (cursor === null) {
          const [hx, hy] = screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]);
          cursor = lastCell ?? cellAt(l, hx, hy);
        } else {
          const dir = nudge.dx < 0 ? "left" : nudge.dx > 0 ? "right" : nudge.dy < 0 ? "up" : "down";
          cursor = cellStep(l, cursor, dir, Math.abs(nudge.dx) + Math.abs(nudge.dy));
        }
        lastCell = cursor;
        redraw();
        return true;
      }
      if (isPanKey(e)) {
        // D14 : Espace n'est pris que curseur montré ; sinon espace + glisser déplace la vue comme avant.
        if (cursor === null || inControl(e.target)) return false;
        // T21 : Espace tenu, touche prise sans effet ; sinon la case basculerait à chaque répétition, une étape chacune.
        if (e.repeat === true) return true;
        submitCells(ctx.page(), inPage(ctx.page(), cursor) ? [cursor] : [], "tap");
        return true;
      }
      if (editAction(e) === "escape") {
        if (cursor === null) return false;
        cursor = null;
        redraw();
        return true;
      }
      return false;
    },
  };
}
