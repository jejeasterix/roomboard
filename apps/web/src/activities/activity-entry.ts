// Entrée d'index d'une `activite.png` (DA-5) : le bloc en mémoire que le cadre monte, sans code dans le fichier.
import type { CodeBlock } from "../web/web-file";
import type { WebEntry } from "../web/web-index";
import { ACTIVITY_ASSET_NAME, readActivityAsset, titleOf, type Activity } from "./activity-file";
import { CATALOG, modelOf, type Catalog } from "./catalog";
import type { ModelCode, ModelCodeLoader } from "./model-code";

export const emptyBlock = (): CodeBlock => ({ v: 1, type: "code", html: "", css: "", js: "", settings: [] });

/** Bloc du chapitre 9 d'une activité : le moteur puis le plateau (`c.js`), les réglages de l'activité. */
export function activityBlock(a: Activity, c: ModelCode): CodeBlock {
  return { v: 1, type: "code", html: "", css: c.css, js: c.js, settings: a.settings };
}

/** `null` : illisible. Inconnue : aucun code lu, bloc vide, non fiable. Connue : code lu, `code: false` si la lecture échoue. */
export async function activityEntry(png: Uint8Array, code: ModelCodeLoader, cat: Catalog = CATALOG): Promise<WebEntry | null> {
  const d = readActivityAsset(png, ACTIVITY_ASSET_NAME, cat);
  if (d === null) return null;
  if (d.etat === "inconnue") return { content: emptyBlock(), trusted: false, activity: { etat: "inconnue", modele: d.modele, version: d.version } };
  const a = d.activity;
  const m = modelOf(a.modele, cat);
  let loaded: ModelCode | null = null;
  try { loaded = m === null ? null : await code(m); } catch { loaded = null; }
  const ref = { etat: "connue", modele: a.modele, version: a.version, titre: titleOf(a), data: a, code: loaded !== null } as const;
  return { content: activityBlock(a, loaded ?? { css: "", js: "" }), trusted: true, activity: ref };
}
