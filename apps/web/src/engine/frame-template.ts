// OI68 (T2, D29) : gabarit du cadre, chargé par chaque cœur. Souche du jalon rouge : les signatures sont les finales.
import type { CoreDocument, CoreFactory } from "../core/api";

/** Ids fixes des trois cadres du gabarit `cadre-modele.rbitem` (libre 1×1, A4 portrait 210×297, A4 paysage 297×210). */
export const FRAME_TEMPLATE_IDS = { free: "cadre", portrait: "cadre-a4-portrait", landscape: "cadre-a4-paysage" } as const;

export const FRAME_RBITEM_BASE64 = "";

export function frameTemplateFor(_core: CoreFactory): CoreDocument {
  throw new Error("OI68 T2 : gabarit du cadre pas encore écrit");
}
