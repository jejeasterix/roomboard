/**
 * Glisser un cadre (OI68, D5, D8, D9, D32) : la Sélection appelle ce module au glisser, jamais au clic. La sélection
 * montrée reste le cadre seul (D8) ; ses membres n'entrent qu'au calcul du glisser (`carried`). Patron `cell-drop.ts`
 * (`CellDrop`, points d'appel dans `select.ts`, lecture une fois par version du document et par page, D28).
 *
 * - `carried` : la sélection et les membres de ses cadres, dans l'ordre de la page (D8).
 * - `target` : cadre qui contiendra le centre de la sélection déplacée, si elle n'a pas de cadre (D32).
 * - `clash` : boîte transformée d'un cadre de la sélection qui en chevaucherait un autre (D5, D9) ; null sinon.
 * - `keepsRatio` : un cadre A4 seul garde ses proportions au redimensionnement (D9).
 *
 * Réutilisation : `engine/frames.ts` (`slideFrames`, `frameMembers`, `frameAt`, `overlaps`) ; `tools/handles.ts`
 * (`transformBounds`).
 */
import type { Bounds, Matrix } from "../../core/api";
import { frameAt, frameMembers, overlaps, slideFrames, type SlideFrame } from "../frames";
import { transformBounds } from "./handles";
import type { ToolContext } from "./tool";

export interface FrameDrop {
  /** D8 : sélection ∪ membres de ses cadres, ordre de la page ; sans cadre : la sélection telle quelle. */
  carried(selection: readonly string[]): string[];
  /** D32 : cadre qui contiendra le centre de la sélection déplacée (sélection sans cadre) ; null sinon. */
  target(selection: readonly string[], m: Matrix): Bounds | null;
  /** D5, D9 : boîte transformée d'un cadre de la sélection qui en chevaucherait un autre ; null sinon. */
  clash(selection: readonly string[], m: Matrix): Bounds | null;
  /** D9 : un cadre A4 seul. */
  keepsRatio(selection: readonly string[]): boolean;
}

/** D28 : cadres et membres de la page lus une fois par version du document et par page. */
interface Snapshot {
  readonly version: number;
  readonly page: string;
  readonly frames: readonly SlideFrame[];
  readonly byId: ReadonlyMap<string, SlideFrame>;
  readonly members: ReadonlyMap<string, string>;
}

export function createFrameDrop(ctx: Pick<ToolContext, "doc" | "page">): FrameDrop {
  let snap: Snapshot | null = null;
  const read = (): Snapshot => {
    const version = ctx.doc.version();
    const page = ctx.page();
    if (snap === null || snap.version !== version || snap.page !== page) {
      const frames = slideFrames(ctx.doc, page);
      const members = frameMembers(ctx.doc, page, frames);
      snap = { version, page, frames, byId: new Map(frames.map((f) => [f.id, f])), members };
    }
    return snap;
  };
  const chosenFrames = (s: Snapshot, selection: readonly string[]): SlideFrame[] =>
    selection.flatMap((id) => {
      const f = s.byId.get(id);
      return f === undefined ? [] : [f];
    });

  return {
    carried(selection) {
      const s = read();
      const chosen = new Set(chosenFrames(s, selection).map((f) => f.id));
      if (chosen.size === 0) return [...selection];
      const wanted = new Set(selection);
      for (const [id, f] of s.members) if (chosen.has(f)) wanted.add(id);
      const ordered = ctx.doc.elementIds(s.page).filter((id) => wanted.has(id));
      const onPage = new Set(ordered);
      return [...ordered, ...selection.filter((id) => !onPage.has(id))];
    },
    target(selection, m) {
      const s = read();
      if (s.frames.length === 0 || selection.length === 0 || chosenFrames(s, selection).length > 0) return null;
      const b = ctx.doc.bounds([...selection]);
      if (b === null) return null;
      const t = transformBounds(m, b);
      return frameAt(s.frames, (t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2)?.rect ?? null;
    },
    clash(selection, m) {
      const s = read();
      const chosen = chosenFrames(s, selection);
      if (chosen.length === 0) return null;
      const moving = new Set(chosen.map((f) => f.id));
      for (const f of chosen) {
        const r = transformBounds(m, f.rect);
        if (overlaps(s.frames, r, moving)) return r;
      }
      return null;
    },
    keepsRatio(selection) {
      if (selection.length !== 1) return false;
      const f = read().byId.get(selection[0] ?? "");
      return f !== undefined && f.a4 !== null;
    },
  };
}
