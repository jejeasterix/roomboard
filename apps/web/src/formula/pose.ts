/**
 * OH46 M4 (#26, #28) : poser la formule rendue sur la page. L'image va au magasin d'assets sous le nom `formule.png`,
 * puis un `AddImage` (neuve) ou `engine.replaceElement` (modifier : même coin, même échelle, même rang, case, lignes
 * attachées et aspect gardés) : une étape. La formule posée est choisie : Entrée la rouvre aussitôt (S8).
 */
import type { AssetRef, Change, Command, CoreDocument } from "../core/api";
import type { FormulaAsk } from "../engine/engine";
import { FORMULA_ASSET_NAME } from "./formula-file";
import type { RenderedFormula } from "./kit";
import { newFormulaCommand } from "./place";

export interface FormulaTarget {
  readonly doc: Pick<CoreDocument, "element">;
  /** Page où l'éditeur a été ouvert (OS6, F1-4), pas celle qui se voit à la fin. */
  readonly page: string;
  readonly assets: { put(blob: Blob): Promise<string> };
  run(cmd: Command): Change | null;
  replaceElement(id: string, add: Command): string | null;
  /** Faux si l'éditeur a été quitté pendant l'écriture de l'image : rien n'est posé. */
  wanted(): boolean;
  select(ids: readonly string[]): void;
}

/** Rend l'identifiant de la formule posée, ou null (rien écrit). */
export async function placeFormula(t: FormulaTarget, r: RenderedFormula, where: FormulaAsk): Promise<string | null> {
  const blob = new Blob([r.png.slice().buffer], { type: "image/png" });
  const asset: AssetRef = { id: await t.assets.put(blob), name: FORMULA_ASSET_NAME, mime: "image/png", size: blob.size };
  if (!t.wanted()) return null;
  let id: string | null;
  if (where.kind === "new") id = t.run(newFormulaCommand(t.page, asset, r.w, r.h, where.at))?.ids[0] ?? null;
  else {
    // Lu après l'écriture asynchrone de l'asset : la formule a pu disparaître entre-temps.
    const old = t.doc.element(where.id);
    if (old === null) return null;
    id = t.replaceElement(where.id, { type: "AddImage", page: t.page, asset, w: r.w, h: r.h, matrix: old.transform });
  }
  if (id !== null) t.select([id]);
  return id;
}
