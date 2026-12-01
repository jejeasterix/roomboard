// OI68 (T2, D29) : gabarit du cadre, chargé par chaque cœur (le cadre se crée en insérant un fragment, comme un collage :
// une seule étape d'annulation, ids neufs). Un cadre est un inconnu `frame` sans forme (D27) : la vue ne dit que sa boîte.
import type { CoreDocument, CoreFactory } from "../core/api";

/** Ids fixes des trois cadres du gabarit `cadre-modele.rbitem` (libre 1×1, A4 portrait 210×297, A4 paysage 297×210). */
export const FRAME_TEMPLATE_IDS = { free: "cadre", portrait: "cadre-a4-portrait", landscape: "cadre-a4-paysage" } as const;

// vocabulaire : octets du gabarit, jamais montrés
export const FRAME_RBITEM_BASE64: string = "UEsDBBQAAAAIAAAAIQC9Ced2fAAAAM0AAAANAAAAbWFuaWZlc3QuanNvboWLsQ7CMAxE935F5JlWTpEYsvILiIHNNA5EyHHldkP8O2oi0RHplnv37t05B0lNaIXgwFTlrmQRDvtwZVuyFgjOV7pMTxb6VZrn3QAc/IDtPRnTynGjI46n3vv+iBfEUHNrkmjMKf+zXrlUIxk9hMvaaCHhjZ4pGkP3+QJQSwMEFAAAAAgAAAAhAK7vDx3sAAAAzwEAAA0AAABkb2N1bWVudC55YmlulY+/asMwEIfvQmxVBUGLp84dmiVDIHuH5An6Bldb/kMq20gKpuDBm18gD9pHKHemhGaLBqHTd9zvO3zRsMG1s5HSkNfWEY7vE4DCpKfKBtyAxmRoiljjePwB4DqtbVPVEcfjvHysmgKHVb/j9+Mn5afKd+e2wEG9lnLeQOOD/bLOtjGAAp3yYKWjpzaUnXd4TiV3BPi7/pfcjvUix+/1qeGApPTkrMDhCsUnyanwdtaKowzjw4dgI/hZ8Jb2277z0VMTGd1nZG4tDCseLhPM2nBsdtuQ3ReQierTVZW+A1UySJKWhTJZ7jIB/AJQSwECFAMUAAAACAAAACEAvQnndnwAAADNAAAADQAAAAAAAAAAAAAApIEAAAAAbWFuaWZlc3QuanNvblBLAQIUAxQAAAAIAAAAIQCu7w8d7AAAAM8BAAANAAAAAAAAAAAAAACkgacAAABkb2N1bWVudC55YmluUEsFBgAAAAACAAIAdgAAAL4BAAAAAA==";

/** Les mêmes trois cadres, en JSON de la fausse liaison : un inconnu `frame` dont le brut porte sa boîte. */
const FAKE_FRAMES: readonly (readonly [string, number, number])[] = [
  [FRAME_TEMPLATE_IDS.free, 1, 1],
  [FRAME_TEMPLATE_IDS.portrait, 210, 297],
  [FRAME_TEMPLATE_IDS.landscape, 297, 210],
];
const fakeFragment = (): Uint8Array =>
  new TextEncoder().encode(JSON.stringify({
    kind: "fragment",
    name: "Cadre",
    pages: [{ id: "modele", elements: FAKE_FRAMES.map(([id, w, h]) => ({ id, kind: "frame", transform: [1, 0, 0, 1, 0, 0], raw: { w, h } })) }],
  }));

const templates = new WeakMap<CoreFactory, CoreDocument>();

/** Document gabarit du cœur `core`, lu une fois (`extract` et `insertFragment` ne le modifient pas). */
export function frameTemplateFor(core: CoreFactory): CoreDocument {
  const known = templates.get(core);
  if (known !== undefined) return known;
  const bytes = core.version() === "fake" ? fakeFragment() : Uint8Array.from(atob(FRAME_RBITEM_BASE64), (c) => c.charCodeAt(0));
  const doc = core.loadFragment(bytes);
  templates.set(core, doc);
  return doc;
}
