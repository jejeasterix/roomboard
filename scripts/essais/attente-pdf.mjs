// OH68 (T2b) : attente de la fin d'un import PDF modifiable pour oh67-pdf-ssim.mjs. Deux fins possibles :
//  - « posed » : une mesure `pdf-pose p<n>` par page (import modifiable) ;
//  - « scan » : l'avis « image scannée » en bulle, ou (OI77) l'îlot « Lecture du texte en cours… » de la lecture lancée par la carte (D18 : aucun texte visible et au moins une image, le PDF s'ouvre tel quel en mode
//    page par `readPdfFile`, qui n'écrit ni `pdf-extraction` ni `pdf-pose`).
/** Textes de l'avis (PDF_SCAN_MESSAGE, apps/web/src/app/pdf-editable.ts) ou de l'îlot de lecture (OI77), cherchés dans le texte de la page. */
export const SCAN_NOTICES = ["image scannée", "Lecture du texte en cours"];
export const SCAN_NOTICE = SCAN_NOTICES[0];

/** Attend l'une des deux fins ; rend « posed » ou « scan ». Échec au délai, avec le nombre de pages posées vues. */
export async function waitImported(page, pages, { timeout = 600000, interval = 100 } = {}) {
  const snapshot = () => ({
    measures: performance.getEntriesByType("measure").map((m) => m.name),
    text: document.body.innerText,
  });
  const until = Date.now() + timeout;
  let posed = 0;
  for (;;) {
    const s = await page.evaluate(snapshot);
    posed = s.measures.filter((n) => /^pdf-pose p\d+$/.test(n)).length;
    if (posed >= pages) return "posed";
    if (SCAN_NOTICES.some((t) => s.text.includes(t))) return "scan";
    if (Date.now() >= until) throw new Error(`import non terminé après ${timeout} ms : ${posed} / ${pages} pages posées, aucun avis de PDF scanné`);
    await page.waitForTimeout(interval);
  }
}
