// OT76 : couleurs des dés, une par sorte, toutes de la charte (docs/design/charte.md) : elles aident à dire de quel dé vient
// chaque valeur, à l'écran comme dans la fenêtre. La silhouette le dit aussi, pour qui ne voit pas les couleurs.
import type { DieKind } from "./kinds";

export interface DieLook {
  readonly body: string;
  readonly ink: string;
}
export const DIE_LOOK: Readonly<Record<DieKind, DieLook>> = {
  d4: { body: "#6044EB", ink: "#FFFFFF" },
  d6: { body: "#FFFFFF", ink: "#182946" },
  // OT79 : gris clair et chiffres bleu nuit (13:1) ; sur le violet clair d'OT76, le noir se lisait mal de loin.
  d8: { body: "#E0E0E8", ink: "#0D1B2A" },
  d10: { body: "#EDE8FD", ink: "#4F35C4" },
  d12: { body: "#1E3355", ink: "#FFFFFF" },
  d20: { body: "#4F35C4", ink: "#FFFFFF" },
};

/** OT79 : dizaines et unités du dé à cent faces, une paire de couleurs par dé à cent faces du jet. */
export const HUNDRED_LOOKS: readonly { readonly tens: DieLook; readonly units: DieLook }[] = [
  { tens: { body: "#182946", ink: "#FFFFFF" }, units: { body: "#FFFFFF", ink: "#182946" } },
  { tens: { body: "#6044EB", ink: "#FFFFFF" }, units: { body: "#EDE8FD", ink: "#4F35C4" } },
  { tens: { body: "#333333", ink: "#FFFFFF" }, units: { body: "#E0E0E8", ink: "#333333" } },
];
/** OT79 : dé de l'enseignant ; blanc, pour ses images. */
export const MY_LOOK: DieLook = { body: "#FFFFFF", ink: "#182946" };

/** Points d'une face, de -1 à 1 (x vers la droite, y vers le bas). */
const at = 0.5;
export const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[0, 0]],
  2: [[-at, -at], [at, at]],
  3: [[-at, -at], [0, 0], [at, at]],
  4: [[-at, -at], [at, -at], [-at, at], [at, at]],
  5: [[-at, -at], [at, -at], [0, 0], [-at, at], [at, at]],
  6: [[-at, -at], [at, -at], [-at, 0], [at, 0], [-at, at], [at, at]],
};
