// Essai JETABLE OI82, point 4 : vue imprimable du Quiz dessinée depuis les seuls réglages (aucun cadre, aucun DOM), en
// traits simples qu'un export PDF du tableau ou de la CLI peut poser tels quels. Réutilisable pour le socle : la forme
// `Vue` (texte et case) et l'idée « réponses triées, jamais la bonne en premier ».
import type { Row } from "../../../apps/web/src/web/web-file";
import { lireActivite, valeurs, type Activite } from "./activite";

export { lireActivite };
export type Trace =
  | { k: "texte"; x: number; y: number; taille: number; texte: string; gras: boolean; largeur: number }
  | { k: "case"; x: number; y: number; cote: number };
export type Vue = { largeur: number; hauteur: number; traces: Trace[] };

const A4 = { W: 595, H: 842, M: 56 };
const chaine = (v: unknown): string => (typeof v === "string" ? v : "");

export function vueImprimable(a: Activite): Vue {
  const { W, H, M } = A4;
  const v = valeurs(a);
  const traces: Trace[] = [];
  let y = M;
  const ligne = (texte: string, taille: number, gras = false, x = M): void => {
    if (texte === "") return;
    traces.push({ k: "texte", x, y: y + taille, taille, texte, gras, largeur: W - x - M });
    y += taille * 1.7;
  };
  ligne(chaine(v.titre), 20, true);
  ligne(chaine(v.consigne), 12);
  y += 8;
  const rows = (Array.isArray(v.questions) ? v.questions : []) as Row[];
  rows.slice(0, 12).forEach((r, n) => {
    ligne(`${n + 1}. ${chaine(r.question)}`, 15, true);
    const reps = [r.juste, r.faux1, r.faux2, r.faux3].map(chaine).filter((t) => t !== "").sort((p, q) => p.localeCompare(q, "fr", { numeric: true }));
    for (const t of reps) {
      traces.push({ k: "case", x: M + 12, y: y + 1, cote: 12 });
      ligne(t, 13, false, M + 34);
    }
    y += 10;
  });
  return { largeur: W, hauteur: H, traces };
}

type PdfLib = { PDFDocument: { create(): Promise<any> }; StandardFonts: Record<string, string>; rgb(r: number, g: number, b: number): unknown };
/** Pose la vue sur une page PDF (pdf-lib, déjà dépendance du web) : aucun navigateur. */
export async function pdfDe(vue: Vue, L: PdfLib): Promise<Uint8Array> {
  const doc = await L.PDFDocument.create();
  const page = doc.addPage([vue.largeur, vue.hauteur]);
  const f = await doc.embedFont(L.StandardFonts.Helvetica);
  const fb = await doc.embedFont(L.StandardFonts.HelveticaBold);
  for (const t of vue.traces) {
    if (t.k === "case") page.drawRectangle({ x: t.x, y: vue.hauteur - t.y - t.cote, width: t.cote, height: t.cote, borderWidth: 1, borderColor: L.rgb(0.38, 0.27, 0.92) });
    else page.drawText(t.texte, { x: t.x, y: vue.hauteur - t.y, size: t.taille, font: t.gras ? fb : f, maxWidth: t.largeur, color: L.rgb(0.11, 0.11, 0.16) });
  }
  return doc.save();
}
