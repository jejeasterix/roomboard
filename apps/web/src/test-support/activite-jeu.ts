// Banc des activités : charge le moteur puis le plateau (texte des fichiers de public/activites) dans une fenêtre
// happy-dom neuve, avec un faux prélude `roomboard` et un faux parent qui note les messages reçus. Aucun navigateur.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Window } from "happy-dom";

/** Texte d'un fichier de `public/activites`, chemin relatif (ex. « moteur/1/moteur.js »). */
export function lireJeu(chemin: string): string {
  return readFileSync(fileURLToPath(new URL(`../../public/activites/${chemin}`, import.meta.url)), "utf8");
}

export type Message = Record<string, unknown>;

export type Banc = {
  window: Window;
  document: Document;
  /** Messages postés au parent (le tableau) par le jeu, dans l'ordre. */
  envoyes: Message[];
  /** Appels de `roomboard.finDePartie`. */
  fins: { score: number; total: number }[];
  /** Notes jouées (oscillateurs démarrés) : 0 si le son est coupé. */
  notes: () => number;
  q: (sel: string) => HTMLElement | null;
  qa: (sel: string) => HTMLElement[];
  texte: (sel: string) => string;
  /** Un doigt : pointerdown puis pointerup sur la cible. */
  toucher: (cible: Element) => void;
  /** Un évènement de pointeur isolé (pour les gestes à plusieurs doigts). */
  pointeur: (type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel", id: number, x: number, y: number, cible?: Element) => void;
  /** keydown sur l'élément ayant le focus (ou le corps). */
  touche: (key: string, init?: { ctrlKey?: boolean; metaKey?: boolean }) => void;
  /** Message venant du parent (le tableau) / d'une autre fenêtre. */
  duParent: (data: unknown) => void;
  dAilleurs: (data: unknown) => void;
  /** Nouveaux réglages, comme le fait le tableau à l'enregistrement. */
  reglages: (r: Record<string, unknown>) => void;
  fermer: () => void;
};

export function banc(plateau: string, reglages: Record<string, unknown>, opts: { moteur?: string; son?: boolean } = {}): Banc {
  const window = new Window({ url: "about:blank" });
  const document = window.document as unknown as Document;
  const envoyes: Message[] = [];
  const fins: { score: number; total: number }[] = [];
  const parent = { postMessage: (m: Message) => envoyes.push(JSON.parse(JSON.stringify(m)) as Message) };
  Object.defineProperty(window, "parent", { value: parent, configurable: true });
  let notes = 0;
  const ecouteurs: ((r: Record<string, unknown>) => void)[] = [];
  const w = window as unknown as Record<string, unknown>;
  w.roomboard = {
    reglages,
    surReglages: (fn: (r: Record<string, unknown>) => void) => ecouteurs.push(fn),
    finDePartie: (r: { score: number; total: number }) => fins.push({ score: r.score, total: r.total }),
  };
  if (opts.son !== false) {
    const param = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
    w.AudioContext = class {
      currentTime = 0;
      state = "running";
      destination = {};
      resume() {}
      createGain() { return { gain: { ...param }, connect() {} }; }
      createOscillator() { return { type: "", frequency: { ...param }, connect() {}, start() { notes += 1; }, stop() {} }; }
    };
  }
  let sous: Element | null = null;
  (document as unknown as { elementFromPoint: () => Element | null }).elementFromPoint = () => sous;
  const charger = (code: string) => (window as unknown as { eval: (c: string) => unknown }).eval(code);
  charger(opts.moteur ?? lireJeu("moteur/1/moteur.js"));
  charger(plateau);

  const pointeur: Banc["pointeur"] = (type, id, x, y, cible) => {
    const e = new window.MouseEvent(type, { bubbles: true, cancelable: true, screenX: x, screenY: y, clientX: x, clientY: y });
    Object.defineProperty(e, "pointerId", { value: id });
    Object.defineProperty(e, "pointerType", { value: "touch" });
    if (cible) sous = cible;
    (cible ?? sous ?? document.body).dispatchEvent(e as unknown as Event);
  };
  const message = (data: unknown, source: unknown) => {
    const e = new window.MessageEvent("message", { data });
    Object.defineProperty(e, "source", { value: source });
    window.dispatchEvent(e as unknown as Event);
  };
  return {
    window,
    document,
    envoyes,
    fins,
    notes: () => notes,
    q: (sel) => document.querySelector(sel) as HTMLElement | null,
    qa: (sel) => [...document.querySelectorAll(sel)] as HTMLElement[],
    texte: (sel) => document.querySelector(sel)?.textContent ?? "",
    toucher: (cible) => {
      pointeur("pointerdown", 1, 10, 10, cible);
      pointeur("pointerup", 1, 10, 10, cible);
    },
    pointeur,
    touche: (key, init = {}) => {
      const e = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
      ((document.activeElement as Element | null) ?? document.body).dispatchEvent(e as unknown as Event);
    },
    duParent: (data) => message(data, parent),
    dAilleurs: (data) => message(data, { postMessage() {} }),
    reglages: (r) => {
      for (const fn of ecouteurs) fn(r);
    },
    fermer: () => window.close(),
  };
}
