/** OJ10 : ouvrir un fichier USDZ dans la visionneuse de réalité augmentée d'Apple (voie de google/model-viewer, `ar.ts`). */

/** Vrai quand le navigateur sait ouvrir un lien en réalité augmentée ; détecté par la fonction, jamais par le nom du navigateur. */
export function canShowAr(doc: Document = document): boolean {
  try {
    return doc.createElement("a").relList.supports("ar") === true;
  } catch {
    return false;
  }
}

/** Lien `rel="ar"` à un seul enfant `<img>` (exigé par Safari), cliqué tout de suite : le geste de l'utilisateur reste valable.
 *  L'adresse est rendue 60 s plus tard, la visionneuse lit le fichier après le clic. */
export function openAr(bytes: Uint8Array, doc: Document = document): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "model/vnd.usdz+zip" }));
  const a = doc.createElement("a");
  a.setAttribute("rel", "ar");
  a.setAttribute("href", url);
  a.setAttribute("download", "solide.usdz");
  const img = doc.createElement("img");
  img.setAttribute("alt", "");
  a.appendChild(img);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
