/**
 * OH46 M4 (#26, #28) : poser la formule rendue sur la page. L'image va au magasin d'assets sous le nom `formule.png`,
 * puis un `AddImage` (neuve, une étape) ou `Delete` + `AddImage` + `Restack` en un seul lot (modifier, une étape). La
 * formule posée est choisie : Entrée la rouvre aussitôt (S8).
 */
import type { AssetRef, Change, Command, CoreDocument } from "../core/api";
import type { FormulaAsk } from "../engine/engine";
import { FORMULA_ASSET_NAME } from "./formula-file";
import type { RenderedFormula } from "./kit";
import { newFormulaCommand, replaceFormulaCommands } from "./place";

export interface FormulaTarget {
  readonly doc: Pick<CoreDocument, "element" | "elementIds">;
  page(): string;
  readonly assets: { put(blob: Blob): Promise<string> };
  run(cmd: Command): Change | null;
  runAll(cmds: readonly Command[]): Change | null;
  select(ids: readonly string[]): void;
}

/** Rend l'identifiant de la formule posée, ou null (rien écrit). */
export async function placeFormula(t: FormulaTarget, r: RenderedFormula, where: FormulaAsk): Promise<string | null> {
  const page = t.page();
  const old = where.kind === "edit" ? t.doc.element(where.id) : null;
  if (where.kind === "edit" && old === null) return null;
  const blob = new Blob([r.png.slice().buffer], { type: "image/png" });
  const asset: AssetRef = { id: await t.assets.put(blob), name: FORMULA_ASSET_NAME, mime: "image/png", size: blob.size };
  // Relu après l'écriture asynchrone de l'asset : la formule a pu disparaître entre-temps.
  if (where.kind === "edit" && t.doc.element(where.id) === null) return null;
  const before = new Set(t.doc.elementIds(page));
  const change =
    where.kind === "new"
      ? t.run(newFormulaCommand(page, asset, r.w, r.h, where.at))
      : t.runAll(replaceFormulaCommands({ id: where.id, transform: old!.transform }, t.doc.elementIds(page), page, asset, r.w, r.h));
  if (change === null) return null;
  const id = t.doc.elementIds(page).find((e) => !before.has(e)) ?? null;
  if (id !== null) t.select([id]);
  return id;
}
