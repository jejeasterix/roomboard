// Pose et remplacement d'un élément web : une image dont les octets sont une carte PNG qui porte le contenu (`iTXt`).
// Aucune commande neuve du cœur, jamais de `Fill` sur l'image : `AddImage`, `Delete`, `Restack`, `SetStyle` (lien).
import type { Command, ImageElement, Matrix } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { withPngText } from "../platform/png-text";
import { CODE_ASSET_NAME, encodeWeb, PAGE_ASSET_NAME, WEB_KEY, type WebContent } from "./web-file";
import { markOf } from "./web-mark";

/** Une commande, ou une commande qui dépend de l'id de l'élément créé plus haut dans le même lot. */
export type WebCommand = Command | ((created: readonly string[]) => Command);

export interface WebPlaceDeps {
  readonly assets: Pick<AssetStore, "put">;
  /** Une étape d'annulation ; rend les ids créés (vide : refus). */
  runAll(cmds: readonly WebCommand[]): readonly string[];
  /** Boîte, matrice et page de l'image `id` ; null si elle n'existe plus. */
  element(id: string): { readonly page: string; readonly el: ImageElement } | null;
  /** Rang de `id` dans sa page, pour `Restack`. */
  rank(id: string): number;
  secret(): Promise<CryptoKey>;
  card(c: WebContent, w: number, h: number): Promise<Uint8Array>;
}

/** PNG porteur : carte + `iTXt` `roomboard-web` ; nom `page-web.png` ou `bloc-de-code.png`. */
export async function webAssetBlob(d: WebPlaceDeps, c: WebContent, w: number, h: number): Promise<{ blob: Blob; name: string }> {
  const png = withPngText(await d.card(c, w, h), WEB_KEY, encodeWeb(c));
  return { blob: new Blob([png as BlobPart], { type: "image/png" }), name: c.type === "page" ? PAGE_ASSET_NAME : CODE_ASSET_NAME };
}

/** Image porteuse prête à poser : octets du PNG et nom de l'asset. */
export interface Carrier { blob: Blob; name: string }
export type CarrierDeps = Pick<WebPlaceDeps, "assets" | "runAll" | "element" | "rank">;

async function addCommand(d: CarrierDeps, page: string, c: Carrier, matrix: Matrix, w: number, h: number): Promise<Extract<Command, { type: "AddImage" }>> {
  const id = await d.assets.put(c.blob);
  return { type: "AddImage", page, asset: { id, name: c.name, mime: "image/png", size: c.blob.size }, w, h, matrix };
}
const linkOf = (c: WebContent): WebCommand[] => (c.type === "page" ? [(created) => ({ type: "SetStyle", ids: created, patch: { link: c.url } })] : []);

/** Pose d'une image porteuse : un `AddImage` puis `extra` ; id posé ou null. */
export async function placeCarrier(d: CarrierDeps, page: string, c: Carrier, matrix: Matrix, w: number, h: number, extra: readonly WebCommand[] = []): Promise<string | null> {
  const ids = d.runAll([await addCommand(d, page, c, matrix, w, h), ...extra]);
  return ids[0] ?? null;
}

/** Remplacement : `Delete` + `AddImage` (même boîte, même matrice) + `Restack` au même rang, puis `extra`, en une étape. */
export async function replaceCarrier(d: CarrierDeps, id: string, make: (w: number, h: number) => Promise<Carrier>, extra: readonly WebCommand[] = []): Promise<string | null> {
  const old = d.element(id);
  if (old === null) return null;
  const add = await addCommand(d, old.page, await make(old.el.image.w, old.el.image.h), old.el.transform, old.el.image.w, old.el.image.h);
  // OK25 (M3 de la relecture) : relu après les attentes ; retiré entre-temps : rien d'écrit (jamais une copie) ; déplacé
  // ou réordonné : sa place et son rang d'à présent.
  const now = d.element(id);
  if (now === null) return null;
  const rank = d.rank(id);
  const ids = d.runAll([{ type: "Delete", ids: [id] }, { ...add, page: now.page, matrix: now.el.transform }, (created) => ({ type: "Restack", ids: created, to: rank }), ...extra]);
  return ids[0] ?? null;
}

/** Pose marquée (contenu créé ici), `look.link` = url pour une page ; id posé ou null. */
export async function placeWeb(d: WebPlaceDeps, page: string, c: WebContent, matrix: Matrix, w: number, h: number): Promise<string | null> {
  const marked: WebContent = { ...c, mark: await markOf(await d.secret(), c) };
  return placeCarrier(d, page, await webAssetBlob(d, marked, w, h), matrix, w, h, linkOf(marked));
}

/** Nouvel asset, `Delete` + `AddImage` + `Restack` au même rang, une étape ; jamais `Fill` d'image.
 *  `marquer` réécrit la marque (contenu sûr, ou « Activer ») ; `garder` recopie la marque de `c` telle quelle. */
export async function replaceWeb(d: WebPlaceDeps, id: string, c: WebContent, trust: "marquer" | "garder"): Promise<string | null> {
  if (d.element(id) === null) return null;
  const next: WebContent = trust === "marquer" ? { ...c, mark: await markOf(await d.secret(), c) } : c;
  return replaceCarrier(d, id, (w, h) => webAssetBlob(d, next, w, h), linkOf(next));
}
