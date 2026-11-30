// OH15 (#11, H2-2) : liste tapée ou collée, une ligne par nom : lignes vides et bords retirés (BOM compris, `trim`) ;
// tabulation (collage d'un tableur) → espace ; doublons gardés ; au plus MAX_NAMES noms de MAX_NAME_CHARS points de
// code ; `cut` vrai si quelque chose a été coupé (dit par la fenêtre, sans citer de nom).
import { MAX_NAME_CHARS, MAX_NAMES } from "../core/api";

export function parseNames(text: string): { names: string[]; cut: boolean } {
  const names: string[] = [];
  let cut = false;
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.replaceAll("\t", " ").trim();
    if (line === "") continue;
    if (names.length === MAX_NAMES) {
      cut = true;
      break;
    }
    const chars = [...line];
    if (chars.length > MAX_NAME_CHARS) {
      cut = true;
      names.push(chars.slice(0, MAX_NAME_CHARS).join("").trimEnd());
    } else {
      names.push(line);
    }
  }
  return { names, cut };
}

export const namesText = (names: readonly string[]): string => names.join("\n");

/** Collage hors de la zone de texte (H2-7) : ajoute à la fin, jamais ne remplace. */
export const appendNames = (current: readonly string[], text: string): { names: string[]; cut: boolean } =>
  parseNames(`${namesText(current)}\n${text}`);
