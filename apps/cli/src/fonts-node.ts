/**
 * OI9 : polices de la machine pour l'avis des polices d'un document Word (`openPdfDocument`, `fontAvailable`). LibreOffice
 * prend ses polices dans fontconfig (Linux, macOS avec fontconfig) : la liste de `fc-list : family`, plus les polices
 * livrées que roomboard-office lui donne (`FONTS_DIR`, `SHIPPED_FACES`). Sans `fc-list` (liste illisible) : règle
 * prudente de la page (`prudentFontAvailable` : avis pour toute police hors des polices courantes). Lue une fois.
 */
import { execFileSync } from "node:child_process";
import { cleanFamily, isShipped } from "../../web/src/core/fonts";
import { prudentFontAvailable } from "../../web/src/app/word-fonts";

const key = (s: string): string => cleanFamily(s).toLowerCase().replace(/[\s_-]+/g, "");

/** Familles de la sortie de `fc-list : family` (une ligne par police, noms séparés par des virgules, `\,` échappé). */
export function parseFcList(out: string): Set<string> {
  const set = new Set<string>();
  for (const line of out.split("\n")) {
    for (const name of line.split(/(?<!\\),/)) {
      const k = key(name.replace(/\\,/g, ","));
      if (k !== "") set.add(k);
    }
  }
  return set;
}

/** `list` : lecture de la liste (remplacée dans les tests) ; elle rend null quand la liste ne se lit pas. */
export function machineFontAvailable(list: () => string | null = readFcList): (family: string) => boolean {
  let known: Set<string> | null | undefined;
  const prudent = prudentFontAvailable();
  return (family) => {
    if (known === undefined) {
      const out = list();
      known = out === null ? null : parseFcList(out);
    }
    if (known === null) return prudent(family);
    return known.has(key(family)) || isShipped(family);
  };
}

function readFcList(): string | null {
  try {
    return execFileSync("fc-list", [":", "family"], { encoding: "utf8", timeout: 10_000, maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}
