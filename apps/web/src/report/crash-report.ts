/**
 * OV81 : rapport de panne. Liste fermée : rien de ce que l'enseignant a écrit ou nommé n'y entre. Le message d'une erreur
 * peut citer un chemin ou un texte : il n'est jamais gardé, seuls le type (d'une liste fixe) et les positions dans les
 * fichiers de l'application le sont (aucune adresse, aucun nom de fonction).
 */
import { CoreLostError } from "../core/panic";
import type { CoreDocument, ElementKind } from "../core/api";
import { detectPlatform, type PlatformName } from "../runtime-capabilities";

export const ERRORS_MAX = 10;
const FRAMES_MAX = 12;

export interface ErrorEntry {
  readonly at: number;
  readonly type: string;
  readonly frames: readonly string[];
  /** Répétitions de la même erreur (même type, mêmes positions) ; absent : une seule. */
  readonly count?: number;
}

const TYPES: ReadonlySet<string> = new Set(["Error", "TypeError", "RangeError", "ReferenceError", "SyntaxError", "URIError", "EvalError", "AggregateError", "RuntimeError", "CompileError"]);
const typeOf = (e: Error): string => (e instanceof CoreLostError ? "CoreLostError" : TYPES.has(e.name) ? e.name : "Error");

const escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `fichier.js:ligne:colonne` des seuls fichiers servis par l'application (`origin`) ou du module de calcul. */
export function framesOf(error: Error, origin: string): string[] {
  const message = typeof error.message === "string" ? error.message : "";
  // Le message ouvre la pile sous Chromium : retiré en tête seulement, pour ne pas abîmer les positions.
  const raw = typeof error.stack === "string" ? error.stack : "";
  const head = message === "" ? -1 : raw.indexOf(message);
  const stack = head >= 0 && !raw.slice(0, head).includes("\n") ? raw.slice(head + message.length) : raw;
  // vocabulaire : motif des fichiers de l'application, jamais montré
  const file = new RegExp(`${escaped(origin)}/(?:[\\w.-]+/)*([\\w.-]{1,80}\\.(?:js|mjs|ts|tsx|wasm))(?:\\?[\\w=&.-]*)?:(\\d+|wasm-function\\[\\d+\\]):(\\d+|0x[0-9a-f]+)`);
  const wasm = /wasm:\/\/wasm\/[0-9a-f]+:(wasm-function\[\d+\]):(0x[0-9a-f]+)/;
  // WebKit (macOS) : la fonction du module précède « @[wasm code] ».
  const webkit = /(wasm-function\[\d+\])@\[wasm code\]/;
  const out: string[] = [];
  for (const line of stack.split("\n")) {
    const f = file.exec(line);
    const w = f === null ? wasm.exec(line) : null;
    if (f !== null) out.push(`${f[1]}:${f[2]}:${f[3]}`);
    else if (w !== null) out.push(`calcul:${w[1]}:${w[2]}`);
    else if (webkit.test(line)) out.push(`calcul:${webkit.exec(line)![1]}`);
    if (out.length === FRAMES_MAX) break;
  }
  return out;
}

export interface ErrorLog {
  /** L'entrée si cette erreur est nouvelle ; null pour une répétition ou autre chose qu'une erreur. */
  record(error: unknown): ErrorEntry | null;
  /** Entrée déjà nettoyée, reçue de la fenêtre d'annotation ; vrai si nouvelle. */
  add(entry: ErrorEntry): boolean;
  list(): readonly ErrorEntry[];
}

export function errorEntry(error: Error, origin: string, now: number): ErrorEntry {
  const frames = framesOf(error, origin);
  const cause = error instanceof CoreLostError && error.cause instanceof Error ? error.cause : null;
  return { at: now, type: typeOf(error), frames: cause === null ? frames : [...frames, `cause : ${typeOf(cause)}`, ...framesOf(cause, origin)] };
}

export function createErrorLog(origin: string, now: () => number = Date.now): ErrorLog {
  const entries: ErrorEntry[] = [];
  const key = (e: ErrorEntry): string => `${e.type}|${e.frames.join()}`;
  const grave = (e: ErrorEntry): boolean => e.type === "RuntimeError" || e.type === "CoreLostError";
  const add = (entry: ErrorEntry): boolean => {
    const at = entries.findIndex((e) => key(e) === key(entry));
    const before = at < 0 ? undefined : entries.splice(at, 1)[0];
    entries.push(before === undefined ? entry : { ...entry, count: (before.count ?? 1) + 1 });
    if (entries.length > ERRORS_MAX) {
      // Les échos d'une panne ne la chassent pas : la première de chaque sorte grave reste.
      const kept = new Set(["RuntimeError", "CoreLostError"].map((t) => entries.find((e) => e.type === t)));
      entries.splice(entries.findIndex((e) => !grave(e) || !kept.has(e)), 1);
    }
    return before === undefined;
  };
  return {
    record(error) {
      try {
        if (!(error instanceof Error)) return null;
        const entry = errorEntry(error, origin, now());
        return add(entry) ? entry : null;
      } catch {
        // Le rapport n'aggrave jamais la panne.
        return null;
      }
    },
    add,
    list: () => [...entries],
  };
}

const KINDS: Readonly<Record<ElementKind, string>> = {
  stroke: "traits", shape: "formes", text: "textes", image: "images", media: "vidéos et sons", model3d: "modèles 3D",
  table: "tableaux de cases", fill: "remplissages", unknown: "autres",
};

export interface BoardCounts {
  readonly pages: number;
  readonly kinds: readonly (readonly [string, number])[];
}

export function countBoard(doc: Pick<CoreDocument, "pageIds" | "elementIdsOfKind">): BoardCounts {
  const pages = doc.pageIds();
  const kinds = (Object.keys(KINDS) as ElementKind[]).map((k) => [KINDS[k], pages.reduce((n, p) => n + doc.elementIdsOfKind(p, k).length, 0)] as const);
  return { pages: pages.length, kinds: kinds.filter(([, n]) => n > 0) };
}

export interface ReportContext {
  readonly version: string;
  readonly platform: PlatformName;
  readonly userAgent: string;
  readonly language: string;
  readonly viewport: readonly [number, number];
  readonly screen: readonly [number, number, number];
  /** Libellé de l'outil actif, pris dans la table des outils ; lève si l'onglet ne répond plus. */
  tool(): string;
  /** Comptage du tableau montré ; lève si le cœur ne répond plus. */
  board(): BoardCounts;
}

const SYSTEMS: Readonly<Record<PlatformName, string>> = { windows: "Windows", macos: "macOS", ipados: "iPadOS", linux: "Linux", android: "Android", web: "inconnu" };

function systemLine(platform: PlatformName, userAgent: string): string {
  const os = SYSTEMS[detectPlatform({ tauri: true, userAgent })];
  // Du plus précis au plus général : tous les agents citent AppleWebKit.
  const engine = ["Edg", "Firefox", "Chrome", "Version", "AppleWebKit"].map((n) => new RegExp(`(${n})/(\\d{1,4})`).exec(userAgent)).find((m) => m !== null);
  const name = !engine ? "" : `, moteur ${engine[1] === "Version" ? "Safari" : engine[1]} ${engine[2]}`;
  return `${os}, ${platform === "web" ? "dans le navigateur" : "application de bureau"}${name}`;
}

const two = (n: number): string => String(n).padStart(2, "0");
function stamp(at: number): string {
  const d = new Date(at);
  const off = -d.getTimezoneOffset();
  const zone = `UTC${off < 0 ? "-" : "+"}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)}`;
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} (${zone})`;
}

const attempt = <T>(read: () => T): T | null => {
  try {
    return read();
  } catch {
    return null;
  }
};

export function buildReport(entries: readonly ErrorEntry[], ctx: ReportContext, now: number): string {
  // Tableau perdu : le cœur n'est plus interrogé.
  const board = entries.some((e) => e.type === "CoreLostError") ? null : attempt(() => ctx.board());
  const language = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(ctx.language) ? ctx.language : "inconnue";
  const [w, h, ratio] = ctx.screen;
  return [
    "Rapport de panne RoomBoard",
    "",
    `Version : ${ctx.version}`,
    `Système : ${systemLine(ctx.platform, ctx.userAgent)}`,
    `Langue : ${language}`,
    `Date : ${stamp(now)}`,
    `Fenêtre : ${ctx.viewport[0]} × ${ctx.viewport[1]}`,
    `Écran : ${w} × ${h} (échelle ${ratio})`,
    `Outil actif : ${attempt(() => ctx.tool()) ?? "inconnu"}`,
    ...(board === null
      ? ["Tableau affiché : comptage impossible après cette panne."]
      : [`Pages du tableau affiché : ${board.pages}`, `Éléments : ${board.kinds.length === 0 ? "aucun" : board.kinds.map(([k, n]) => `${k} ${n}`).join(", ")}`]),
    "",
    entries.length === 0 ? "Aucune erreur relevée depuis le lancement." : "Dernières erreurs (la plus récente en dernier) :",
    ...entries.flatMap((e, i) => [`${i + 1}. ${stamp(e.at)} ${e.type}${e.count === undefined ? "" : ` (× ${e.count})`}`, ...e.frames.map((f) => `   ${f}`)]),
    "",
  ].join("\n");
}

export const reportName = (now: number): string => `rapport-roomboard-${stamp(now).slice(0, 10)}.txt`;
