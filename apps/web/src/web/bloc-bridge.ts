// Pont du bloc de code (OI69, T7 ; DA-5, DA-6, décision 27) : poignée de main avec l'amorce de `bloc-hote.html`,
// envoi unique du code, réglages, fin de partie. Le seul filtre d'entrée est la fenêtre de CE cadre
// (`event.source === frame.contentWindow`) : jamais `event.origin` (« null » pour tout cadre opaque), jamais `data.type`
// seul. Le code ne part qu'une fois `pret` reçu ET le premier `load` vu ; tout `load` suivant est une navigation du
// bloc : arrêt, silence. Chaque message envoyé est un objet neuf, copié ici champ par champ (DA-6).
// Départ annoncé : l'amorce envoie `{rb:1,type:"depart"}` sur `pagehide` (et `beforeunload`), traité comme le second
// `load` ; une page étrangère qui retarde son `load` n'est donc plus montrée « en pause » pendant qu'elle tourne.
// Limite : un bloc actif peut effacer cet écouteur (`document.open` vide les écouteurs de la fenêtre) ; reste alors le
// second `load`. Un bloc en pause ne le peut pas (aucun script du bloc) et ses liens sont neutralisés par l'amorce.
// Signaux d'activité (OI82, T4, DA-4) : `rendre`, `plein-ecran`, `geste`, crus par le SEUL pont de leur cadre, aux mêmes
// filtres que `fin` (cette fenêtre, code envoyé, bloc actif), et seulement si l'appelant donne `onSignal` (cadre
// d'activité connue). Forme hors contrat ou valeur hors bornes : refusée, jamais ramenée dans les bornes. Sens inverse :
// `giveHand()` (`main`) et `setFull()` (`plein-ecran`), seulement en état `envoye`.
import { settingValues, type CodeBlock, type Row, type SettingValue } from "./web-file";

export type FinResult = { readonly score?: number; readonly total?: number; readonly elements?: number };
/** DA-6 : objet simple, clés `rb`, `type`, `score`, `total`, `elements` seulement ; nombres finis bornés ; score ≤ total. */
export function readFin(data: unknown): FinResult | null {
  if (data === null || typeof data !== "object" || Array.isArray(data)) return null;
  if (Object.getPrototypeOf(data) !== Object.prototype) return null;
  const o = data as Record<string, unknown>;
  if (o.rb !== 1 || o.type !== "fin") return null;
  const out: { score?: number; total?: number; elements?: number } = {};
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (k === "rb" || k === "type") continue;
    if (k === "score") {
      if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 1e6) return null;
      out.score = v;
    } else if (k === "total" || k === "elements") {
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 1e6) return null;
      out[k] = v;
    } else return null;
  }
  // Un score ne dépasse jamais son total : une fin « 13 sur 12 » est refusée.
  if (out.score !== undefined && out.total !== undefined && out.score > out.total) return null;
  return out;
}
const isSignal = (data: unknown, type: string): boolean =>
  data !== null && typeof data === "object" && !Array.isArray(data) && (data as Record<string, unknown>).rb === 1 && (data as Record<string, unknown>).type === type && Object.keys(data).length === 2;
export const isPret = (data: unknown): boolean => isSignal(data, "pret");
/** Départ du document de l'amorce (`pagehide`, `beforeunload`) : deux clés exactement. */
export const isDepart = (data: unknown): boolean => isSignal(data, "depart");
/** OJ41 : la garde de durée de l'amorce a coupé le programme du bloc (il tournait trop longtemps) ; deux clés exactement. */
export const isTropLong = (data: unknown): boolean => isSignal(data, "trop-long");

export interface BlocBridgeOptions {
  readonly block: CodeBlock;
  readonly active: boolean; // marque sûre et non arrêté
  readonly win: Pick<Window, "addEventListener" | "removeEventListener">; // fenêtre de l'application
  onResult(r: FinResult): void;
  onStopped(reason: "navigation" | "trop-long"): void;
  now?: () => number; // fenêtre d'un message par seconde
  onSignal?(s: BlocSignal): void; // OI82 : seul le cadre d'une activité connue la donne ; absente, aucun signal n'est cru
}
export interface BlocBridge {
  readonly state: "attente" | "envoye" | "arrete";
  sendSettings(values: Record<string, SettingValue>): void; // seulement en "envoye"
  giveHand(): void; // OI82 : `{ rb: 1, type: "main" }`, seulement en "envoye"
  setFull(oui: boolean): void; // OI82 : `{ rb: 1, type: "plein-ecran", oui }`, seulement en "envoye"
  dispose(): void;
}

/** Écart minimal entre deux fins de partie acceptées (DA-6 : un message par seconde). */
export const FIN_GAP_MS = 1000;

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const plain = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;

/** Signaux d'une activité vers le tableau (OI82, DA-4). */
export type BlocSignal = { type: "rendre" } | { type: "plein-ecran"; oui: boolean } | { type: "geste"; dx: number; dy: number; echelle: number };
/** Bornes d'un geste à deux doigts : déplacement en points d'écran, rapport d'écarts des doigts (bornes incluses). */
export const GESTE_MAX = 500;
export const ECHELLE_MIN = 0.5;
export const ECHELLE_MAX = 2;
const exactKeys = (o: Record<string, unknown>, keys: readonly string[]): boolean => {
  const own = Object.keys(o);
  return own.length === keys.length && keys.every((k) => Object.prototype.hasOwnProperty.call(o, k));
};
const within = (v: unknown, min: number, max: number): v is number => finite(v) && v >= min && v <= max;
/** DA-4 : objet simple, `rb === 1`, clés exactes, nombres finis dans leurs bornes ; rend un objet neuf (sans `rb`). */
export function readSignal(data: unknown): BlocSignal | null {
  if (!plain(data) || data.rb !== 1) return null;
  const type = data.type;
  if (type === "rendre") return exactKeys(data, ["rb", "type"]) ? { type: "rendre" } : null;
  if (type === "plein-ecran") {
    if (!exactKeys(data, ["rb", "type", "oui"])) return null;
    const oui = data.oui;
    return typeof oui === "boolean" ? { type: "plein-ecran", oui } : null;
  }
  if (type === "geste") {
    if (!exactKeys(data, ["rb", "type", "dx", "dy", "echelle"])) return null;
    const { dx, dy, echelle } = data;
    if (!within(dx, -GESTE_MAX, GESTE_MAX) || !within(dy, -GESTE_MAX, GESTE_MAX) || !within(echelle, ECHELLE_MIN, ECHELLE_MAX)) return null;
    return { type: "geste", dx, dy, echelle };
  }
  return null;
}

/** Copie à la main d'une valeur de réglage (DA-6) : chaîne, nombre fini, liste de chaînes, lignes de chaînes ou de
 *  nombres finis ; toute autre forme (fonction, objet, infini) est écartée. `Object.fromEntries` pose des clés propres :
 *  un nom « __proto__ » reste une donnée et ne touche jamais au prototype. */
function cloneValue(v: unknown): SettingValue | undefined {
  if (typeof v === "string") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (!Array.isArray(v)) return undefined;
  if (v.every((x) => typeof x === "string")) return v.map((x: string) => x);
  const rows: Row[] = [];
  for (const x of v) {
    if (!plain(x)) return undefined;
    const cells: [string, string | number][] = [];
    for (const [k, c] of Object.entries(x)) {
      if (typeof c === "string" || finite(c)) cells.push([k, c]);
      else return undefined;
    }
    rows.push(Object.fromEntries(cells));
  }
  return rows;
}
function cloneValues(values: Record<string, SettingValue>): Record<string, SettingValue> {
  const out: [string, SettingValue][] = [];
  for (const [k, v] of Object.entries(values)) {
    const c = cloneValue(v);
    if (c !== undefined) out.push([k, c]);
  }
  return Object.fromEntries(out);
}
const text = (s: unknown): string => (typeof s === "string" ? s : "");

export function createBlocBridge(frame: HTMLIFrameElement, opts: BlocBridgeOptions): BlocBridge {
  const now = opts.now ?? ((): number => globalThis.performance?.now() ?? Date.now());
  let state: BlocBridge["state"] = "attente";
  let pret = false;
  let loads = 0;
  let lastFin: number | null = null;
  let disposed = false;

  const send = (m: Record<string, unknown>): void => {
    const w = frame.contentWindow;
    if (disposed || state === "arrete" || w === null) return;
    w.postMessage(m, "*"); // origine opaque : « * » obligatoire, le message ne vise que ce contentWindow
  };
  const trySend = (): void => {
    if (state !== "attente" || !pret || loads !== 1) return;
    state = "envoye";
    const b = opts.block;
    const active = opts.active === true;
    send({ rb: 1, type: "code", html: text(b.html), css: text(b.css), js: active ? text(b.js) : "", actif: active, settings: cloneValues(settingValues(b)) });
  };
  const stopNow = (reason: "navigation" | "trop-long" = "navigation"): void => {
    state = "arrete";
    opts.onStopped(reason);
  };
  const onLoad = (): void => {
    if (disposed || state === "arrete") return;
    loads += 1;
    if (loads > 1) return stopNow();
    trySend();
  };
  const onMessage = (e: Event): void => {
    if (disposed || state === "arrete") return;
    const w = frame.contentWindow;
    const m = e as MessageEvent;
    if (w === null || m.source !== w) return;
    const data: unknown = m.data;
    if (isDepart(data)) return stopNow();
    if (isTropLong(data) && state === "envoye") return stopNow("trop-long");
    if (isPret(data)) {
      if (pret) return;
      pret = true;
      trySend();
      return;
    }
    // Fin de partie : seulement d'un bloc actif dont le code est parti (un bloc en pause n'a aucun script à croire).
    if (state !== "envoye" || opts.active !== true) return;
    const r = readFin(data);
    if (r === null) {
      // Signal d'activité : mêmes filtres que `fin` ci-dessus, plus `onSignal` (cadre d'activité connue seulement).
      const onSignal = opts.onSignal;
      if (onSignal === undefined) return;
      const s = readSignal(data);
      if (s !== null) onSignal(s);
      return;
    }
    const t = now();
    if (lastFin !== null && t - lastFin < FIN_GAP_MS) return;
    lastFin = t;
    opts.onResult(r);
  };
  opts.win.addEventListener("message", onMessage);
  frame.addEventListener("load", onLoad);

  return {
    get state() {
      return state;
    },
    sendSettings(values) {
      if (state !== "envoye") return;
      send({ rb: 1, type: "reglages", settings: cloneValues(values) });
    },
    giveHand() {
      if (state !== "envoye") return;
      send({ rb: 1, type: "main" });
    },
    setFull(oui) {
      if (state !== "envoye") return;
      send({ rb: 1, type: "plein-ecran", oui: oui === true });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      opts.win.removeEventListener("message", onMessage);
      frame.removeEventListener("load", onLoad);
    },
  };
}
