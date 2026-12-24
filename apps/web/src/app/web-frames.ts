// Calque des cadres de page web (OI69, T5) : une page web est une image dont les octets portent l'adresse ; ce calque
// pose, au-dessus des canvas, un cadre vivant par page montrée, placé par la caméra, avec sa bande (poignée, titre,
// actions). Un cadre est au repos par défaut (décision 38) : il laisse tout au tableau. Une page venue d'ailleurs
// (marque fausse) reste en carte : aucune requête vers son adresse tant que « Oui, afficher la page » n'a pas été touché (avertissement d'abord, décision 25).
import type { ActivityRef } from "../activities/activity-file";
import { CARTES, QUIZ, VRAI_FAUX } from "../activities/catalog";
import type { Matrix } from "../core/api";
import type { Camera } from "../engine/camera";
import { iconElement } from "../ui/icons";
import { createBlocBridge, type BlocBridge, type BlocSignal, type FinResult } from "../web/bloc-bridge";
import { qrMatrix } from "../engine/qr";
import { httpsUrl } from "../web/web-address";
import { pageTitle, shortAddress } from "../web/web-card";
import { blockTitle, settingValues, type CodeBlock, type WebContent, type WebPage } from "../web/web-file";
import type { WebEntry, WebIndex } from "../web/web-index";
import { isSiteAllowed, rewriteUrl, siteVerdict } from "../web/web-sites";
import { cssMatrix } from "./text-editor";

export type FrameState = "cadre" | "carte" | "hors-ligne" | "ne-repond-pas" | "masque" | "attente" | "pause" | "actif" | "arrete" | "navigation" | "trop-long";
export interface WebFramesDeps {
  readonly stage: HTMLElement;
  readonly index: WebIndex;
  camera(): Camera;
  /** Page montrée : un changement de page n'est pas une pose. */
  page?(): string;
  visible(): readonly { id: string; assetId: string; assetName: string; matrix: Matrix; w: number; h: number }[];
  selection(): readonly string[];
  replace(id: string, c: WebContent, trust: "marquer" | "garder"): Promise<unknown>;
  open(url: string): void;
  select(id: string): void;
  /** Vide la sélection du tableau : « Utiliser la page » d'un cadre sélectionné le désélectionne avant de l'activer. */
  deselect?(): void;
  menu(id: string, at: { x: number; y: number }): void;
  edit(id: string): void;
  /** Déplacement en unités monde, une étape d'annulation (poignée de la bande). */
  move?(id: string, dx: number, dy: number): void;
  online(): boolean;
  /** OJ41 (T14 d'OI69) : sites autorisés des Réglages, lus à chaque rendu ; vide ou absent : tout permis. Un site hors liste reste en carte, sans requête. */
  sites?(): readonly string[];
  /** OI69 (T12, DA-8) : l'ensemble des cadres au repos (`live`) a changé ; le tableau se redessine pour percer ou refermer les trous. */
  onHoles?(): void;
  timers?: { set(fn: () => void, ms: number): number; clear(h: number): void };
  blocHostUrl: string;
  /** OI82 (DA-4) : geste à deux doigts reçu d'une activité connue ; déplacement et rapport d'écarts, autour du point
   *  (`cx`, `cy`) de la scène (milieu de la boîte de l'activité). Vue seule, jamais une étape. */
  gesture?(dx: number, dy: number, scale: number, cx: number, cy: number): void;
}
export interface WebFrames {
  sync(): void;
  hide(): void;
  show(): void;
  dispose(): void;
  activate(id: string): void;
  rest(): void;
  /** Dernière fin de partie d'un bloc, en séance seulement (DA-6) : jamais écrite dans le document. */
  lastResult(id: string): FinResult | null;
  /** Vrai si le cadre vivant de l'élément est monté au repos, sous les canvas : le canvas de scène en perce la boîte (DA-8). */
  live(id: string): boolean;
  /** OI82 (D19) : main donnée au jeu d'une activité connue dont le code est parti ; faux sinon, et rien n'est envoyé. */
  play(id: string): boolean;
  /** OI82 (D21) : élément dont le cadre occupe la scène, ou null. */
  fullscreen(): string | null;
}

export const MAX_LIVE = 6; // H2-2
export const LOAD_TIMEOUT_MS = 10_000; // H2-4
export const LONG_PRESS_MS = 500;
/** OI82 (D11, DA-5) : notes d'une activité sans cadre. */
export const ACTIVITY_NOTE_NEWER = "Cette activité demande une version plus récente de RoomBoard.";
export const ACTIVITY_NOTE_NO_CODE = "Le type de cette activité n'a pas pu être lu.";
export const SITE_NOT_ALLOWED = "Site non autorisé dans les Réglages";
/** OI82 (D21) : bouton de sortie posé par le tableau, hors du cadre, au-dessus de lui. */
export const FULL_QUIT_LABEL = "Quitter le plein écran";
export const FULL_Z = "100000";
/** Hauteur de la bande au-dessus de la boîte (`--rb-btn-m`, 48 px) : sous ce haut d'écran, la bande passe sous la boîte. */
const BAND_ROOM = 48;
const BTN = "var(--rb-btn-m)";
/** Taille minimale du corps à l'écran : un petit cadre garde un avertissement lisible et des boutons atteignables. */
const BODY_MIN_W = 300;
const BODY_MIN_H = 220;
// vocabulaire : attributs du cadre de la décision 15, jamais montrés
const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-presentation";
// vocabulaire : attribut du cadre, jamais montré
const ALLOW = "fullscreen; picture-in-picture; encrypted-media; autoplay";
// vocabulaire : attribut du cadre d'un bloc de code (G6 : ce seul jeton, jamais allow-same-origin), jamais montré
const BLOC_SANDBOX = "allow-scripts";

/** Adresse de la page hôte du bloc de code : jeton `rbbloc` dans la coque, sinon à côté de la page de l'application. */
export function blocHostUrlFor(g: typeof globalThis): string {
  const internals = (g as unknown as Record<string, unknown>)["__TAURI_INTERNALS__"] as { convertFileSrc?: (p: string, proto?: string) => string } | undefined;
  // vocabulaire : nom de fichier ou type technique, jamais montré
  // OS9 (H10) : Windows donne `http://rbbloc.localhost`, que Tauri tient pour local (toutes les commandes permises). Sous
  // `rbbloc.cadre.localhost`, la coque sert la même page, mais un appel venu du cadre est distant : toute commande refusée.
  // vocabulaire : nom de fichier ou type technique, jamais montré
  if (typeof internals?.convertFileSrc === "function") return internals.convertFileSrc("bloc-hote.html", "rbbloc").replace("//rbbloc.localhost/", "//rbbloc.cadre.localhost/");
  // vocabulaire : nom de fichier ou type technique, jamais montré
  return new URL("bloc-hote.html", g.location.href).href;
}

/** Mode d'un bloc de code, en séance (décisions 26, 27) : jamais enregistré. « ne-repond-pas » : poignée de main
 *  absente au bout de `LOAD_TIMEOUT_MS` ; comme « navigation », le cadre est retiré et la bande offre « Relancer ». */
type BlocMode = "auto" | "arrete" | "navigation" | "ne-repond-pas" | "trop-long";
type Parked = "navigation" | "ne-repond-pas" | "trop-long";
const parked = (m: BlocMode): m is Parked => m === "navigation" || m === "ne-repond-pas" || m === "trop-long";
interface Rec {
  id: string;
  assetId: string;
  content: WebContent;
  trusted: boolean;
  box: { matrix: Matrix; w: number; h: number };
  band: HTMLElement;
  actions: HTMLElement;
  note: HTMLElement;
  title: HTMLButtonElement;
  /** Corps du cadre : la carte d'une page non affichée, ou l'avertissement du geste de confiance (sur la carte, pas dans la bande). */
  body: HTMLElement;
  bodyKey: string;
  warn: { steps: TrustSteps; grant(): void } | null;
  signature: string;
  frame: HTMLIFrameElement | null;
  loaded: boolean;
  timedOut: boolean;
  timer: number | null;
  active: boolean;
  forced: number;
  drag: { x: number; y: number; dx: number; dy: number } | null;
  score: HTMLElement;
  bridge: BlocBridge | null;
  mode: BlocMode;
  confirming: boolean;
  /** Le cadre propose le geste de confiance (« ask » dans la bande, ou l'avertissement ouvert) : la bande garde la place du corps. */
  offers: boolean;
  /** Code monté (html, css, js, scripts permis) : un changement recrée le cadre ; réglages seuls : message `reglages`. */
  codeKey: string;
  settingsKey: string;
  /** OI82 (DA-5) : activité portée par l'élément, ou null (page, bloc ordinaire). */
  activity: ActivityRef | null;
  /** OI82 (D18) : activité en jeu (vrai par défaut) ; « Écrire dessus » la met hors jeu, « Jouer » l'y remet. */
  play: boolean;
}

type Plan = "carte" | "hors-ligne" | "vivant";
const NOTE: Record<string, string> = {
  "hors-ligne": "Pas de connexion",
  "ne-repond-pas": "La page ne répond pas",
  pause: "Programme en pause",
  arrete: "Programme arrêté",
  navigation: "Ce bloc a voulu changer de page : arrêté",
  "trop-long": "Ce programme tournait trop longtemps : arrêté",
};
/** Geste qui accorde la confiance (décision 25, DA-7) : deux temps, l'avertissement avant la marque réécrite. Seule
 *  source de ces mots : le tableau (bloc et page) et l'éditeur du bloc les reprennent d'ici. */
export const TRUST_STEPS = {
  bloc: {
    ask: "Activer le programme de ce bloc",
    warn: "Ce bloc vient d'un autre appareil ou a été changé hors de RoomBoard : activez son programme seulement si vous savez d'où il vient.",
    yes: "Oui, activer le programme",
    no: "Annuler",
  },
  page: {
    ask: "Afficher la page reçue",
    warn: "Cette page vient d'un fichier reçu. L'afficher la chargera depuis Internet, maintenant et aux prochaines ouvertures.",
    yes: "Oui, afficher la page",
    no: "Annuler",
  },
} as const;
export type TrustSteps = (typeof TRUST_STEPS)[keyof typeof TRUST_STEPS];
export const WARN_ACTIVATE = TRUST_STEPS.bloc.warn;
type Item = { label: string; icon: string; run(): void; trust?: true };
type Acts = { sig: string; items: Item[]; warn?: { steps: TrustSteps; grant(): void }; cause?: string };
const isCode = (r: Rec): r is Rec & { content: CodeBlock } => r.content.type === "code";
const pageOf = (r: Rec): WebPage => r.content as WebPage;
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const scoreText = (x: FinResult | null): string =>
  x === null ? "" : x.score === undefined ? "Partie terminée" : `Score : ${number.format(x.score)}` + (x.total === undefined ? "" : ` sur ${number.format(x.total)}`);
const codeKeyOf = (c: CodeBlock, active: boolean): string => JSON.stringify([c.html, c.css, c.js, active]);
const settingsKeyOf = (c: CodeBlock): string => JSON.stringify(c.settings);
const MODELS = [QUIZ, VRAI_FAUX, CARTES];
/** Titre de la bande d'une activité (DA-5) : « Quiz · <titre> » ; une activité inconnue n'a que « Activité ». */
function activityTitle(a: ActivityRef): string {
  if (a.etat !== "connue") return "Activité";
  const label = MODELS.find((m) => m.id === a.modele)?.label ?? "Activité";
  return a.titre === "" ? label : `${label} · ${a.titre}`;
}
/** Clé de la nature d'une activité : un changement recrée le cadre (le pont ne reçoit `onSignal` qu'à sa création). */
const activityKey = (a: ActivityRef | null | undefined): string => (a == null ? "" : a.etat === "connue" ? (a.code ? "connue" : "sans-code") : "inconnue");
const isAct = (r: Rec): boolean => r.activity !== null;
/** Activité connue dont le code des types a été lu : seule à avoir un cadre et seule à qui le tableau croit des signaux. */
const playable = (r: Rec): boolean => r.activity?.etat === "connue" && r.activity.code;

export function createWebFrames(deps: WebFramesDeps): WebFrames {
  const doc = deps.stage.ownerDocument;
  const win = doc.defaultView;
  const timers = deps.timers ?? { set: (fn, ms) => globalThis.setTimeout(fn, ms) as unknown as number, clear: (h) => globalThis.clearTimeout(h) };
  /** Page hôte servie par la coque (`rbbloc`) : le bloc se monte sans réseau ; dans le navigateur, il en faut un. */
  const blocLocal = /^(?:rbbloc:|http:\/\/rbbloc\.cadre\.localhost\/)/i.test(deps.blocHostUrl);
  const results = new Map<string, FinResult>();
  const host = doc.createElement("div");
  host.className = "rb-web-host";
  host.style.pointerEvents = "none";
  deps.stage.append(host);
  const recs = new Map<string, Rec>();
  let hidden = false;
  /** Éléments montrés au rendu d'avant ; null avant le premier rendu montré et après un masquage (rien n'est « posé »). */
  let prevIds: Set<string> | null = null;
  let prevPage = "";
  /** Ids posés ici et pas encore ouverts actifs (leur contenu peut se charger après le rendu qui les voit apparaître). */
  const pendingFresh = new Set<string>();
  let tick = 0;
  let disposed = false;
  /** Cadres montés au repos au dernier rendu (clé triée) : leurs boîtes sont percées dans le canvas de scène. */
  let holeKey = "";

  const isLive = (r: Rec | undefined): boolean => r !== undefined && !hidden && !disposed && r.frame !== null && !r.active && !r.timedOut;
  const sized = (el: HTMLElement): void => {
    el.style.minHeight = BTN;
    el.style.minWidth = BTN;
  };
  const stateOf = (r: Rec, plan: Plan): FrameState => {
    if (hidden) return "masque";
    // Sélectionné : le cadre garde son état et reste visible ; seul l'usage tombe (repos, voir `render`).
    if (isCode(r)) {
      if (parked(r.mode)) return r.mode;
      if (r.frame === null) return plan === "hors-ligne" ? "hors-ligne" : "carte";
      return r.mode === "arrete" ? "arrete" : r.trusted ? "actif" : "pause";
    }
    if (r.frame !== null) return r.timedOut ? "ne-repond-pas" : r.loaded ? "cadre" : "attente";
    return plan === "hors-ligne" ? "hors-ligne" : "carte";
  };
  const plans = new Map<string, Plan>();
  const stateById = (r: Rec): FrameState => stateOf(r, plans.get(r.id) ?? "carte");
  /** OI82 (D21) : élément en plein écran, un seul à la fois. */
  let full: string | null = null;
  // Verdict par adresse, gardé tant que la liste (même tableau) ne change pas : `sync` repart à chaque geste de caméra.
  const NO_SITES: readonly string[] = [];
  let verdictSites: readonly string[] = NO_SITES;
  const verdicts = new Map<string, boolean>();
  const notAllowed = (r: Rec): boolean => {
    if (isCode(r) || isAct(r)) return false;
    const sites = deps.sites?.() ?? NO_SITES;
    if (sites !== verdictSites) {
      verdictSites = sites;
      verdicts.clear();
    }
    const url = pageOf(r).url;
    let ok = verdicts.get(url);
    if (ok === undefined) verdicts.set(url, (ok = isSiteAllowed(url, sites)));
    return !ok;
  };
  const noteOf = (r: Rec, st: FrameState): string =>
    r.trusted && r.frame === null && notAllowed(r) ? SITE_NOT_ALLOWED : r.activity?.etat === "inconnue" ? ACTIVITY_NOTE_NEWER : r.activity?.etat === "connue" && !r.activity.code ? ACTIVITY_NOTE_NO_CODE : NOTE[st] ?? "";
  /** Bouton de sortie du plein écran (D21) : dans le calque, hors du cadre, au-dessus de lui ; il marche même si le jeu ne
   *  répond plus. Style : `.rb-act-quit` (`rb.css`). */
  const quitButton = doc.createElement("button");
  quitButton.type = "button";
  quitButton.className = "rb-act-quit";
  quitButton.setAttribute("aria-label", FULL_QUIT_LABEL);
  quitButton.textContent = FULL_QUIT_LABEL;
  quitButton.hidden = true;
  quitButton.style.position = "fixed";
  quitButton.style.zIndex = String(Number(FULL_Z) + 1);
  quitButton.style.pointerEvents = "auto";
  sized(quitButton);
  quitButton.addEventListener("click", () => {
    leaveFull();
    focusBoard();
  });
  keepOff(quitButton);
  host.append(quitButton);

  function enterFull(r: Rec): void {
    if (full === r.id) return;
    const prev = full === null ? undefined : recs.get(full);
    full = r.id;
    prev?.bridge?.setFull(false);
    r.bridge?.setFull(true);
    render();
  }
  function leaveFull(): void {
    if (full === null) return;
    const r = recs.get(full);
    full = null;
    r?.bridge?.setFull(false);
    render();
  }
  /** Milieu de la boîte de l'activité dans la scène (caméra ∘ matrice), ou de la scène en plein écran. */
  function centerOf(r: Rec): { x: number; y: number } {
    if (full === r.id) {
      const b = deps.stage.getBoundingClientRect();
      return { x: b.width / 2, y: b.height / 2 };
    }
    const cam = deps.camera();
    const [a, b, c, d, e, f] = r.box.matrix;
    const wx = (a * r.box.w) / 2 + (c * r.box.h) / 2 + e;
    const wy = (b * r.box.w) / 2 + (d * r.box.h) / 2 + f;
    return { x: cam.zoom * wx + cam.tx, y: cam.zoom * wy + cam.ty };
  }
  /** Signaux du jeu (DA-4), déjà filtrés par le pont (cette fenêtre, code parti, bloc actif) ; revérifiés ici : élément
   *  encore là, activité connue, cadre monté. `rendre` : focus au tableau, l'activité reste choisie et en jeu. */
  function signal(r: Rec, s: BlocSignal): void {
    if (disposed || hidden || recs.get(r.id) !== r || !playable(r) || r.frame === null) return;
    if (s.type === "geste") {
      if (!r.play) return;
      const c = centerOf(r);
      deps.gesture?.(s.dx, s.dy, s.echelle, c.x, c.y);
      return;
    }
    if (s.type === "plein-ecran") {
      if (s.oui && r.play) enterFull(r);
      else if (!s.oui && full === r.id) leaveFull();
      return;
    }
    if (full === r.id) leaveFull();
    if (!deps.selection().includes(r.id)) deps.select(r.id);
    focusBoard();
    render();
  }

  function stop(r: Rec): void {
    if (r.timer !== null) timers.clear(r.timer);
    r.timer = null;
  }
  function unmount(r: Rec): void {
    stop(r);
    r.bridge?.dispose();
    r.bridge = null;
    r.frame?.remove();
    r.frame = null;
    r.loaded = false;
    r.timedOut = false;
    r.active = false;
  }
  function mount(r: Rec, src: string): void {
    // vocabulaire : nom de balise, jamais montré
    const f = doc.createElement("iframe");
    // vocabulaire : attribut du cadre, jamais montré
    f.setAttribute("sandbox", SANDBOX);
    f.setAttribute("allow", ALLOW);
    // vocabulaire : attribut du cadre, jamais montré
    f.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    // vocabulaire : attribut du cadre, jamais montré
    f.setAttribute("loading", "eager");
    f.setAttribute("title", pageOf(r).title);
    f.style.position = "absolute";
    f.style.left = "0";
    f.style.top = "0";
    f.style.border = "0";
    f.style.transformOrigin = "0 0";
    f.style.pointerEvents = "none";
    f.addEventListener("load", () => {
      stop(r);
      r.loaded = true;
      r.timedOut = false;
      render();
    });
    r.frame = f;
    r.timer = timers.set(() => {
      r.timer = null;
      if (!r.loaded && r.frame !== null) {
        r.timedOut = true;
        render();
      }
    }, LOAD_TIMEOUT_MS);
    f.setAttribute("src", src);
    host.insertBefore(f, host.firstChild);
  }

  /** Cadre d'un bloc (DA-5) : `sandbox="allow-scripts"` seul, aucun `allow`, la page hôte en `src` ; le pont écoute
   *  avant que le cadre entre dans le calque, pour voir le premier `load`. Jamais `srcdoc` (P1). */
  function mountBloc(r: Rec & { content: CodeBlock }): void {
    if (win === null) return;
    const c = r.content;
    const active = r.trusted && r.mode === "auto";
    // vocabulaire : nom de balise, jamais montré
    const f = doc.createElement("iframe");
    // vocabulaire : attribut du cadre, jamais montré
    f.setAttribute("sandbox", BLOC_SANDBOX);
    f.setAttribute("title", r.activity !== null ? activityTitle(r.activity) : blockTitle(c));
    f.style.position = "absolute";
    f.style.left = "0";
    f.style.top = "0";
    f.style.border = "0";
    f.style.transformOrigin = "0 0";
    f.style.pointerEvents = "none";
    r.frame = f;
    r.loaded = true;
    r.codeKey = codeKeyOf(c, active);
    r.settingsKey = settingsKeyOf(c);
    r.bridge = createBlocBridge(f, {
      block: c,
      active,
      win,
      onResult: (x) => {
        results.set(r.id, x);
        render();
      },
      onStopped: (reason) => park(r, reason),
      // DA-4 : signaux crus du seul cadre d'une activité connue ; un bloc ordinaire n'a pas `onSignal`, le pont les ignore.
      ...(playable(r) ? { onSignal: (s: BlocSignal) => signal(r, s) } : {}),
    });
    // Correctif T7 : comme une page, un bloc dont le code n'est pas parti en `LOAD_TIMEOUT_MS` « ne répond pas ».
    r.timer = timers.set(() => {
      r.timer = null;
      if (r.frame === f && r.bridge?.state !== "envoye") park(r, "ne-repond-pas");
    }, LOAD_TIMEOUT_MS);
    f.setAttribute("src", deps.blocHostUrl);
    host.insertBefore(f, host.firstChild);
  }
  /** Décision 27 : le bloc a changé de page (second `load` ou départ annoncé par l'amorce), ou sa poignée de main n'est
   *  pas venue. Le pont est rendu muet ; le cadre est vidé puis retiré du calque ; la bande offre « Relancer ». */
  function park(r: Rec, mode: Parked): void {
    const f = r.frame;
    stop(r);
    r.mode = mode;
    r.confirming = false;
    r.bridge?.dispose();
    r.bridge = null;
    if (f !== null) {
      f.setAttribute("src", "about:blank");
      f.remove();
    }
    r.frame = null;
    r.active = false;
    r.signature = "";
    render();
  }
  /** Contenu du bloc changé sous le même élément : réglages seuls → message `reglages` ; sinon, cadre recréé. */
  function refreshBloc(r: Rec & { content: CodeBlock }): void {
    if (r.frame === null) return;
    const c = r.content;
    const sk = settingsKeyOf(c);
    const sameCode = codeKeyOf(c, r.trusted && r.mode === "auto") === r.codeKey;
    if (sameCode && sk === r.settingsKey) return;
    if (sameCode && r.bridge?.state === "envoye") {
      r.bridge.sendSettings(settingValues(c));
      r.settingsKey = sk;
      return;
    }
    unmount(r);
  }
  function setMode(r: Rec, mode: BlocMode): void {
    r.mode = mode;
    r.confirming = false;
    unmount(r);
    r.signature = "";
    render();
  }

  const srcOf = (c: WebPage): string | null => httpsUrl(rewriteUrl(c.url));
  const wantsCard = (r: Rec): boolean => {
    const c = pageOf(r);
    return !r.trusted || c.card === true || siteVerdict(c.url) === "refuse" || srcOf(c) === null || notAllowed(r);
  };

  /** Confirmation en deux temps du geste de confiance (bloc et page) : « ask » (bande) demande l'avertissement, qui
   *  s'affiche dans le corps du cadre avec « Oui » et « Annuler » ; « Oui » réécrit la marque. */
  function askTrust(r: Rec, v: boolean): void {
    r.confirming = v;
    r.signature = "";
    render();
  }
  function trustItems(r: Rec, steps: TrustSteps, icon: string, grant: () => void): Pick<Acts, "items" | "warn"> {
    if (!r.confirming) return { items: [{ label: steps.ask, icon, run: () => askTrust(r, true), trust: true }] };
    return { items: [], warn: { steps, grant: () => { askTrust(r, false); grant(); } } };
  }

  function blocActions(r: Rec & { content: CodeBlock }, overflow: boolean): Acts {
    const c = r.content;
    const items: Item[] = [];
    let warn: Acts["warn"];
    if (parked(r.mode)) items.push({ label: "Relancer", icon: "play", run: () => setMode(r, "auto") });
    else if (!r.trusted) {
      const t = trustItems(r, TRUST_STEPS.bloc, "play", () => void deps.replace(r.id, c, "marquer"));
      items.push(...t.items);
      warn = t.warn;
    }
    else if (r.mode === "arrete") items.push({ label: "Relancer", icon: "play", run: () => setMode(r, "auto") });
    else if (r.frame !== null) items.push({ label: "Arrêter", icon: "square", run: () => setMode(r, "arrete") });
    if (overflow && r.frame === null && !parked(r.mode)) items.push({ label: "Afficher", icon: "eye", run: () => { r.forced = ++tick; render(); } });
    if (r.frame !== null) items.push({ label: r.active ? "Revenir au tableau" : "Utiliser le bloc", icon: "pointer", run: () => (r.active ? rest() : activate(r.id)) });
    return { sig: items.map((i) => i.label).join("|") + (r.active ? "!" : "") + (r.confirming ? "?" : ""), items, ...(warn === undefined ? {} : { warn }) };
  }

  /** Bande d'une activité (D18) : « Écrire dessus » ou « Jouer » ; ni « Arrêter » ni « Utiliser » : elle est en jeu par défaut. */
  function activityActions(r: Rec & { content: CodeBlock }, overflow: boolean): Acts {
    const items: Item[] = [];
    if (playable(r)) {
      if (parked(r.mode)) items.push({ label: "Relancer", icon: "play", run: () => setMode(r, "auto") });
      else if (overflow && r.frame === null) items.push({ label: "Afficher", icon: "eye", run: () => { r.forced = ++tick; render(); } });
      else if (r.frame !== null) {
        items.push(r.play ? { label: "Écrire dessus", icon: "pen-line", run: () => setPlay(r, false) } : { label: "Jouer", icon: "play", run: () => setPlay(r, true) });
      }
    }
    return { sig: items.map((i) => i.label).join("|"), items };
  }
  function setPlay(r: Rec, v: boolean): void {
    // « Jouer » sur une activité choisie : comme « Utiliser la page », la sélection tombe d'abord (choisie = inerte, D17).
    if (v && deps.selection().includes(r.id)) deps.deselect?.();
    r.play = v;
    if (!v && full === r.id) leaveFull();
    r.signature = "";
    render();
  }

  function actionsOf(r: Rec, plan: Plan, overflow: boolean): Acts {
    if (isCode(r) && isAct(r)) return activityActions(r, overflow);
    if (isCode(r)) return blocActions(r, overflow);
    const c = pageOf(r);
    const items: Item[] = [];
    let warn: Acts["warn"];
    const strip = (): WebContent => {
      const { card: _card, ...rest } = c;
      return rest;
    };
    items.push({ label: "Ouvrir dans le navigateur", icon: "external-link", run: () => deps.open(c.url) });
    // Venue d'ailleurs : accorder la confiance (marque réécrite) passe par l'avertissement ; page sûre en carte : un toucher.
    if (!r.trusted) {
      const t = trustItems(r, TRUST_STEPS.page, "eye", () => void deps.replace(r.id, strip(), "marquer"));
      items.push(...t.items);
      warn = t.warn;
    }
    else if (c.card === true && !notAllowed(r)) items.push({ label: "Afficher la page", icon: "eye", run: () => void deps.replace(r.id, strip(), "garder") });
    else if (overflow) items.push({ label: "Afficher", icon: "eye", run: () => { r.forced = ++tick; render(); } });
    if (r.trusted && c.card !== true && siteVerdict(c.url) !== "refuse" && !notAllowed(r)) {
      if (r.frame !== null) items.push({ label: r.active ? "Revenir au tableau" : "Utiliser la page", icon: "pointer", run: () => (r.active ? rest() : activate(r.id)) });
      if (plan !== "carte" || r.frame !== null) items.push({ label: "Afficher la carte", icon: "id-card", run: () => void deps.replace(r.id, { ...c, card: true }, "garder") });
    }
    const cause = r.trusted ? (c.card === true ? "carte" : siteVerdict(c.url) === "refuse" ? "refuse" : notAllowed(r) ? "interdit" : overflow ? "trop" : srcOf(c) === null ? "adresse" : plan === "hors-ligne" ? "hors-ligne" : "") : "recue";
    return { sig: items.map((i) => i.label).join("|") + (r.active ? "!" : "") + (r.confirming ? "?" : ""), items, cause, ...(warn === undefined ? {} : { warn }) };
  }

  function buildBand(r: Rec): void {
    const band = r.band;
    band.className = "rb-web-band";
    band.setAttribute("role", "toolbar");
    band.setAttribute("aria-label", isAct(r) ? "Activité" : isCode(r) ? "Bloc de code" : "Page web");
    band.dataset["id"] = r.id;
    band.style.pointerEvents = "auto";
    band.style.minHeight = BTN;
    band.style.position = "absolute";
    band.style.left = "0";
    band.style.top = "0";
    const grip = doc.createElement("button");
    grip.type = "button";
    grip.className = "rb-web-grip";
    grip.title = isAct(r) ? "Déplacer l'activité" : isCode(r) ? "Déplacer le bloc" : "Déplacer la page";
    grip.setAttribute("aria-label", grip.title);
    sized(grip);
    const gi = iconElement(doc, "grip-horizontal");
    if (gi !== null) grip.append(gi);
    grip.style.touchAction = "none";
    grip.addEventListener("pointerdown", (e) => {
      const p = e as PointerEvent;
      r.drag = { x: p.clientX, y: p.clientY, dx: 0, dy: 0 };
      try { grip.setPointerCapture?.(p.pointerId); } catch { /* pointeur déjà relâché */ }
      e.preventDefault();
    });
    grip.addEventListener("pointermove", (e) => {
      const p = e as PointerEvent;
      if (r.drag === null) return;
      r.drag.dx = p.clientX - r.drag.x;
      r.drag.dy = p.clientY - r.drag.y;
      place(r);
    });
    const end = (e: Event, commit: boolean): void => {
      const d = r.drag;
      if (d === null) return;
      const p = e as PointerEvent;
      r.drag = null;
      if (commit) {
        const z = deps.camera().zoom || 1;
        const dx = (p.clientX - d.x) / z;
        const dy = (p.clientY - d.y) / z;
        if (dx !== 0 || dy !== 0) deps.move?.(r.id, dx, dy);
      }
      place(r);
    };
    grip.addEventListener("pointerup", (e) => end(e, true));
    grip.addEventListener("pointercancel", (e) => end(e, false));

    const t = r.title;
    t.type = "button";
    t.className = "rb-web-title";
    sized(t);
    let long = false;
    let press: number | null = null;
    const clearPress = (): void => {
      if (press !== null) timers.clear(press);
      press = null;
    };
    t.addEventListener("pointerdown", (e) => {
      const p = e as PointerEvent;
      long = false;
      clearPress();
      press = timers.set(() => {
        press = null;
        if (disposed || recs.get(r.id) !== r) return; // OR90 (W2-11) : cadre retiré pendant l'appui
        long = true;
        deps.menu(r.id, { x: p.clientX, y: p.clientY });
      }, LONG_PRESS_MS);
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) t.addEventListener(type, clearPress);
    t.addEventListener("click", () => {
      if (long) {
        long = false;
        return;
      }
      deps.select(r.id);
      // Focus rendu au tableau : au clavier (Entrée sur le titre), les flèches déplacent alors la sélection.
      focusBoard();
    });
    t.addEventListener("dblclick", () => {
      if ((r.content as WebContent).type === "code") deps.edit(r.id);
    });
    t.addEventListener("keydown", (e) => {
      if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
        e.preventDefault();
        const b = t.getBoundingClientRect();
        deps.menu(r.id, { x: b.left, y: b.bottom });
      }
    });
    r.note.className = "rb-web-note";
    r.note.setAttribute("role", "status");
    r.score.className = "rb-web-score";
    r.score.setAttribute("role", "status");
    r.actions.className = "rb-web-actions";
    band.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      rest();
      focusBoard();
    });
    // La bande est hors de la page et hors du tableau : ses touchers ne tracent rien et ne déplacent pas la vue.
    keepOff(band);
    band.append(grip, t, r.note, r.score, r.actions);
    host.append(band);
  }

  /** Les touchers de la bande et du corps (avertissement, « Oui », « Annuler ») restent à eux : ils ne vont pas au tableau. */
  function keepOff(el: HTMLElement): void {
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "contextmenu"]) el.addEventListener(type, (e) => e.stopPropagation());
  }

  function focusBoard(): void {
    if (!deps.stage.hasAttribute("tabindex")) deps.stage.setAttribute("tabindex", "-1");
    deps.stage.focus({ preventScroll: true });
  }

  function fillActions(r: Rec, list: Item[]): void {
    r.actions.replaceChildren();
    for (const a of list) {
      const b = doc.createElement("button");
      b.type = "button";
      sized(b);
      b.setAttribute("aria-label", a.label);
      const ic = iconElement(doc, a.icon);
      if (ic !== null) b.append(ic);
      const t = doc.createElement("span");
      t.textContent = a.label;
      b.append(t);
      b.addEventListener("click", a.run);
      r.actions.append(b);
    }
  }

  const CAUSE: Record<string, string> = {
    recue: "Page reçue dans un fichier : elle reste en carte tant que vous ne demandez pas de l'afficher.",
    refuse: "Ce site ne se laisse pas afficher dans le tableau.",
    carte: "Cette page est montrée en carte, sans être chargée.",
    trop: "Trop de pages sont affichées en même temps : touchez « Afficher » dans la bande.",
    adresse: "Cette adresse ne peut pas être affichée dans le tableau.",
    "hors-ligne": "Pas de connexion : la page s'affichera au retour du réseau.",
  };
  const SVG_NS = "http://www.w3.org/2000/svg";
  function qrSvg(url: string): SVGElement | null {
    const m = qrMatrix(url);
    if (m === null) return null;
    const n = m.length + 8;
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "rb-web-qr");
    svg.setAttribute("viewBox", `0 0 ${n} ${n}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Code QR de l'adresse");
    svg.setAttribute("shape-rendering", "crispEdges");
    const bg = doc.createElementNS(SVG_NS, "rect");
    bg.setAttribute("width", String(n));
    bg.setAttribute("height", String(n));
    bg.setAttribute("fill", "#FFFFFF");
    const path = doc.createElementNS(SVG_NS, "path");
    let d = "";
    m.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    path.setAttribute("d", d);
    path.setAttribute("fill", "#000000");
    svg.append(bg, path);
    return svg;
  }
  const el = (tag: string, cls: string, text?: string): HTMLElement => {
    const e = doc.createElement(tag);
    e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  /** Corps du cadre : l'avertissement et ses deux boutons (sur la carte, visibles même pour un petit cadre), sinon la carte
   *  de la page qui n'est pas affichée (titre, phrase, adresse, QR). Aucun corps pour une page vivante. */
  function fillBody(r: Rec, a: Acts): void {
    // Carte en DOM seulement pour une page reçue : l'image de la carte d'un fichier reçu peut être vide ; les autres cartes
    // (site qui refuse, carte choisie, image de secours) restent l'image du tableau, que le corps ne doit pas recouvrir.
    const kind = r.warn !== null ? "warn" : !isCode(r) && r.frame === null && !hidden && a.cause === "recue" ? "carte" : "";
    const c = r.content;
    const key = kind === "" ? "" : kind === "warn" ? `warn|${r.warn!.steps.ask}|${c.type === "page" ? c.url : ""}` : `carte|${a.cause}|${c.type === "page" ? c.url + "|" + c.title : ""}`;
    r.body.hidden = kind === "";
    r.body.dataset["kind"] = kind;
    r.body.style.pointerEvents = kind === "warn" ? "auto" : "none";
    if (key === r.bodyKey) return;
    r.bodyKey = key;
    r.body.replaceChildren();
    if (kind === "warn") {
      const w = r.warn!;
      const buttons = el("div", "rb-web-body-buttons");
      buttons.setAttribute("role", "group");
      const yes = el("button", "rb-web-body-yes", w.steps.yes) as HTMLButtonElement;
      const no = el("button", "rb-web-body-no", w.steps.no) as HTMLButtonElement;
      yes.type = no.type = "button";
      sized(yes);
      sized(no);
      // « Oui » n'agit que pour un geste commencé sur lui, donc après l'apparition du corps : le relâcher ou le clic d'un
      // toucher commencé avant (double toucher sur « ask ») n'accorde rien. Au clavier, Entrée ou Espace sur « Oui » arme ;
      // une activation sans pointeur (`detail` nul : clavier, lecteur d'écran) vaut geste sur le bouton lui-même.
      let armed = false;
      yes.addEventListener("pointerdown", () => void (armed = true));
      yes.addEventListener("pointercancel", () => void (armed = false));
      yes.addEventListener("keydown", (e) => void (armed ||= e.key === "Enter" || e.key === " "));
      yes.addEventListener("click", (e) => {
        if (!armed && e.detail !== 0) return;
        armed = false;
        r.warn?.grant();
      });
      no.addEventListener("click", () => {
        askTrust(r, false);
        // Le corps a disparu avec le bouton qui avait le focus : il revient au bouton de la bande qui ouvre la demande.
        const ask = [...r.actions.querySelectorAll("button")].find((x) => x.getAttribute("aria-label") === w.steps.ask);
        ask?.focus({ preventScroll: true });
      });
      buttons.append(yes, no);
      const text = el("p", "rb-web-body-warn", w.steps.warn);
      text.setAttribute("role", "alert");
      r.body.append(text);
      // Le titre vient de l'auteur du fichier : l'adresse courte dit d'où la page sera chargée.
      if (c.type === "page") r.body.append(el("p", "rb-web-body-address", shortAddress(c.url)));
      r.body.append(buttons);
      // Le bouton touché (« ask », dans la bande) vient de disparaître : au clavier, le focus irait au document.
      no.focus({ preventScroll: true });
    } else if (kind === "carte" && c.type === "page") {
      const text = el("div", "rb-web-body-text");
      text.append(el("h3", "rb-web-body-title", pageTitle(c)), el("p", "rb-web-body-sentence", CAUSE[a.cause!] ?? ""), el("p", "rb-web-body-address", shortAddress(c.url)));
      r.body.append(text);
      const q = qrSvg(c.url);
      if (q !== null) r.body.append(q);
    }
  }

  /** Boîte à l'écran : coin haut-gauche de la boîte (caméra ∘ matrice) ; la bande reste droite, à la taille des doigts.
   *  Lit `r.body.hidden` : dans `render`, appelée après `fillBody`, jamais avant. */
  function place(r: Rec): void {
    const cam = deps.camera();
    const [, , , , e, f] = r.box.matrix;
    const dx = r.drag?.dx ?? 0;
    const dy = r.drag?.dy ?? 0;
    const x = cam.zoom * e + cam.tx + dx;
    const y = cam.zoom * f + cam.ty + dy;
    const [a, b, c, d] = r.box.matrix;
    const hs = cam.zoom * r.box.h * Math.hypot(c, d);
    if (r.frame !== null && full === r.id) {
      // D21 : toute la scène, au-dessus des barres ; le bouton de sortie du tableau reste au-dessus du cadre.
      r.frame.style.position = "fixed";
      r.frame.style.width = "100vw";
      r.frame.style.height = "100vh";
      r.frame.style.transform = "none";
    } else if (r.frame !== null) {
      r.frame.style.position = "absolute";
      r.frame.style.width = `${r.box.w}px`;
      r.frame.style.height = `${r.box.h}px`;
      r.frame.style.transform = (dx !== 0 || dy !== 0 ? `translate(${dx}px, ${dy}px) ` : "") + cssMatrix(cam, r.box.matrix);
    }
    const bw = Math.max(BODY_MIN_W, cam.zoom * r.box.w * Math.hypot(a, b));
    const bh = Math.max(BODY_MIN_H, hs);
    r.body.style.minWidth = r.body.style.width = `${bw}px`;
    r.body.style.minHeight = r.body.style.height = `${bh}px`;
    r.body.style.transform = `translate(${x}px, ${y}px)`;
    // Sous le haut d'écran, la bande passe sous la boîte, ou sous le corps s'il est montré (il descend jusqu'à `y + bh`) ;
    // tant que le geste de confiance est proposé, sous la place du corps même caché : « ask » ne doit jamais être là où
    // l'avertissement s'ouvrira, sinon le second toucher d'un double toucher tomberait sur « Oui » sans lecture.
    // Activité : la bande passe toujours sous la boîte, la barre d'outils de sélection (OI61) occupant le dessus.
    const under = r.body.hidden && !r.offers ? hs : bh;
    r.band.style.transform = y < BAND_ROOM || isAct(r) ? `translate(${x}px, ${y + under}px)` : `translate(${x}px, ${y}px) translateY(-100%)`;
  }

  function publish(): void {
    const rows = [...recs.values()]
      .sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0))
      .map((r) => {
        const result = isCode(r) ? results.get(r.id) : undefined;
        const act = r.activity === null ? {} : { activity: true, known: r.activity.etat === "connue", play: r.play, full: full === r.id };
        return { id: r.id, type: r.content.type, state: stateById(r), active: r.active, ...act, ...(result === undefined ? {} : { result }) };
      });
    deps.stage.dataset["web"] = JSON.stringify(rows);
  }

  function render(): void {
    if (disposed) return;
    const sel = new Set(deps.selection());
    const online = deps.online();
    const seen = new Set<string>();
    const shown = deps.visible();
    // Un cadre posé ici (pose, collage) : un id neuf alors que tout ce qui était montré l'est encore ; il s'ouvre actif.
    const ids = new Set(shown.map((x) => x.id));
    const fresh = new Set<string>();
    const pageNow = deps.page?.() ?? "";
    if (pageNow !== prevPage) prevIds = null;
    prevPage = pageNow;
    if (prevIds !== null && !hidden && [...prevIds].every((id) => ids.has(id))) for (const id of ids) if (!prevIds.has(id)) fresh.add(id);
    prevIds = hidden ? null : ids;
    for (const id of pendingFresh) if (!ids.has(id) || hidden) pendingFresh.delete(id);
    for (const id of fresh) pendingFresh.add(id);
    for (const it of shown) {
      const entry: WebEntry | null | undefined = deps.index.peek(it.assetId);
      if (entry === undefined) {
        void deps.index.load(it.assetId, it.assetName).catch(() => {});
        continue;
      }
      if (entry === null) continue;
      seen.add(it.id);
      let r = recs.get(it.id);
      if (r !== undefined && (r.content.type !== entry.content.type || activityKey(r.activity) !== activityKey(entry.activity))) {
        if (full === r.id) full = null;
        unmount(r);
        r.band.remove();
        r.body.remove();
        recs.delete(it.id);
        r = undefined;
      }
      if (r === undefined) {
        r = {
          id: it.id, assetId: it.assetId, content: entry.content, trusted: entry.trusted, box: it,
          band: doc.createElement("div"), actions: doc.createElement("div"), note: doc.createElement("span"), title: doc.createElement("button"), body: doc.createElement("div"), bodyKey: "", warn: null,
          signature: "", frame: null, loaded: false, timedOut: false, timer: null, active: false, forced: 0, drag: null,
          score: doc.createElement("span"), bridge: null, mode: "auto", confirming: false, offers: false, codeKey: "", settingsKey: "",
          activity: entry.activity ?? null, play: true,
        };
        recs.set(it.id, r);
        buildBand(r);
        r.body.className = "rb-web-body";
        r.body.dataset["id"] = r.id;
        r.body.hidden = true;
        r.body.style.position = "absolute";
        r.body.style.left = "0";
        r.body.style.top = "0";
        keepOff(r.body);
        host.insertBefore(r.body, r.band);
      } else {
        r.assetId = it.assetId;
        r.content = entry.content;
        if (entry.trusted && !r.trusted) r.confirming = false;
        r.trusted = entry.trusted;
        r.box = it;
        r.activity = entry.activity ?? null;
      }
    }
    for (const [id, r] of recs) {
      if (seen.has(id)) continue;
      unmount(r);
      r.band.remove();
      r.body.remove();
      recs.delete(id);
    }
    // Plan de chaque page : carte, hors ligne, ou vivante (6 au plus : les touchées par « Afficher » d'abord, puis l'ordre de la page).
    plans.clear();
    const candidates: Rec[] = [];
    for (const r of recs.values()) {
      if (hidden) plans.set(r.id, "carte");
      // Activité inconnue ou dont le type n'a pas pu être lu : aucun cadre, la carte et sa note (DA-5).
      else if (isAct(r) && !playable(r)) plans.set(r.id, "carte");
      else if (isCode(r)) {
        // Bloc : jamais en carte pour sa marque (il monte en pause) ; arrêté par navigation : carte ; dans le
        // navigateur hors ligne, monté seulement s'il l'était déjà (H1-11).
        if (parked(r.mode)) plans.set(r.id, "carte");
        else if (!online && !blocLocal && r.frame === null) plans.set(r.id, "hors-ligne");
        else candidates.push(r);
      } else if (wantsCard(r)) plans.set(r.id, "carte");
      else if (!online) plans.set(r.id, "hors-ligne");
      else candidates.push(r);
    }
    const order = [...candidates].sort((p, q) => q.forced - p.forced);
    const live = new Set(order.slice(0, MAX_LIVE).map((r) => r.id));
    const overflow = new Set<string>();
    for (const r of candidates) {
      if (live.has(r.id)) plans.set(r.id, "vivant");
      else {
        plans.set(r.id, "carte");
        overflow.add(r.id);
      }
    }
    host.style.display = hidden ? "none" : "";
    // D21 : le plein écran ne survit ni au masquage, ni à la disparition du cadre, ni à « Écrire dessus ».
    if (full !== null) {
      const f = recs.get(full);
      if (hidden || f === undefined || plans.get(full) !== "vivant" || !f.play) full = null;
    }
    for (const r of recs.values()) {
      const plan = plans.get(r.id)!;
      if (isCode(r)) refreshBloc(r);
      if (plan === "vivant") {
        if (r.frame === null) {
          if (isCode(r)) mountBloc(r);
          else mount(r, srcOf(pageOf(r))!);
        }
      } else if (r.frame !== null) unmount(r);
      // Règle (correctif T7, bug 1 de l'essai T6) : un cadre sélectionné reste visible mais inerte, au repos, pour que
      // gestes et poignées de sélection aillent au tableau. Un cadre posé ici s'ouvre actif s'il n'est pas sélectionné ;
      // posé et sélectionné (« Poser », Ctrl+V), il s'ouvre au repos ; « Utiliser la page » le désélectionne et l'active.
      // OI82 (D17, D18) : une activité n'a pas d'actif unique ; en jeu tant qu'elle n'est ni hors jeu ni choisie (le plein
      // écran la garde jouable). Les branches d'OI69 ci-dessous ne touchent jamais une activité.
      if (isAct(r)) {
        pendingFresh.delete(r.id);
        r.active = r.frame !== null && r.play && (full === r.id || !sel.has(r.id));
      } else if (sel.has(r.id)) {
        r.active = false;
        pendingFresh.delete(r.id);
      } else if (pendingFresh.has(r.id) && r.frame !== null && !r.active) {
        pendingFresh.delete(r.id);
        for (const o of recs.values()) if (!isAct(o)) o.active = false;
        r.active = true;
        for (const o of recs.values()) o.signature = "";
      } else if (r.frame === null) r.active = false;
      if (r.frame !== null) {
        r.frame.style.pointerEvents = r.active ? "auto" : "none";
        // DA-8 : au repos, le cadre est sous les canvas (z-index négatif dans la scène) et l'encre le recouvre ; actif, il est au-dessus.
        r.frame.style.zIndex = full === r.id ? FULL_Z : r.active ? "" : "-1";
      }
      r.band.hidden = full === r.id;
      const a = actionsOf(r, plan, overflow.has(r.id));
      r.warn = a.warn ?? null;
      r.offers = r.warn !== null || a.items.some((i) => i.trust === true);
      fillBody(r, a);
      place(r);
      r.body.classList.toggle("rb-web-body-selected", sel.has(r.id));
      if (a.sig !== r.signature) {
        r.signature = a.sig;
        fillActions(r, a.items);
      }
      const st = stateById(r);
      r.title.textContent = r.activity !== null ? activityTitle(r.activity) : isCode(r) ? blockTitle(r.content) : pageTitle(pageOf(r));
      r.title.setAttribute("aria-label", r.title.textContent);
      r.note.textContent = r.confirming ? "" : noteOf(r, st);
      r.score.textContent = isCode(r) ? scoreText(results.get(r.id) ?? null) : "";
    }
    quitButton.hidden = full === null;
    // La scène isole son empilement : en plein écran elle monte au-dessus des barres (rb.css, `[data-act-full]`), sinon le
    // bouton de sortie reste sous l'îlot du haut.
    deps.stage.toggleAttribute("data-act-full", full !== null);
    publish();
    const key = [...recs.values()].filter(isLive).map((r) => r.id).sort().join("|");
    if (key !== holeKey) {
      holeKey = key;
      deps.onHoles?.();
    }
  }

  function rest(): void {
    for (const r of recs.values()) {
      if (!r.active || isAct(r)) continue;
      r.active = false;
      if (r.frame !== null) r.frame.style.pointerEvents = "none";
      r.signature = "";
    }
    render();
  }
  function activate(id: string): void {
    const t = recs.get(id);
    if (t === undefined || t.frame === null || isAct(t)) return;
    if (deps.selection().includes(id)) deps.deselect?.();
    if (deps.selection().includes(id)) return;
    for (const r of recs.values()) if (r !== t && !isAct(r)) r.active = false;
    t.active = true;
    for (const r of recs.values()) r.signature = "";
    render();
  }

  const outside = (e: Event): void => {
    const t = e.target;
    if (t instanceof Node && host.contains(t)) return;
    if ([...recs.values()].some((r) => r.active && !isAct(r))) rest();
  };
  /** D21 : Échap sur le tableau rend la page (dans le jeu, Échap n'atteint pas ce document : le jeu envoie `plein-ecran`). */
  const onKey = (e: Event): void => {
    if (full === null || (e as KeyboardEvent).key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    leaveFull();
    focusBoard();
  };
  doc.addEventListener("keydown", onKey, true);
  const onNet = (): void => render();
  doc.addEventListener("pointerdown", outside, true);
  win?.addEventListener("online", onNet);
  win?.addEventListener("offline", onNet);

  return {
    sync() {
      // Changement de page : une page active qui n'est plus montrée est retirée par `render` ; l'usage ne survit pas.
      render();
    },
    hide() {
      hidden = true;
      render();
    },
    show() {
      hidden = false;
      render();
    },
    dispose() {
      if (disposed) return;
      for (const r of recs.values()) unmount(r);
      disposed = true;
      doc.removeEventListener("pointerdown", outside, true);
      doc.removeEventListener("keydown", onKey, true);
      win?.removeEventListener("online", onNet);
      win?.removeEventListener("offline", onNet);
      recs.clear();
      host.remove();
    },
    activate,
    rest,
    lastResult(id) {
      return results.get(id) ?? null;
    },
    live: (id) => isLive(recs.get(id)),
    play(id) {
      const r = recs.get(id);
      // DA-4 : seulement une activité connue dont le code est parti (pont `envoye`) ; sinon faux, aucun message.
      if (disposed || hidden || r === undefined || !playable(r) || r.frame === null || r.bridge?.state !== "envoye") return false;
      r.play = true;
      r.signature = "";
      render();
      if (r.frame === null || r.bridge === null) return false;
      r.bridge.giveHand();
      r.frame.focus({ preventScroll: true });
      return true;
    },
    fullscreen: () => full,
  };
}
