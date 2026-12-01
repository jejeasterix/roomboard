// Calque des cadres de page web (OI69, T5) : une page web est une image dont les octets portent l'adresse ; ce calque
// pose, au-dessus des canvas, un cadre vivant par page montrée, placé par la caméra, avec sa bande (poignée, titre,
// actions). Un cadre est au repos par défaut (décision 38) : il laisse tout au tableau. Une page venue d'ailleurs
// (marque fausse) reste en carte : aucune requête vers son adresse tant que « Oui, afficher la page » n'a pas été touché (avertissement d'abord, décision 25).
import type { Matrix } from "../core/api";
import type { Camera } from "../engine/camera";
import { iconElement } from "../ui/icons";
import { createBlocBridge, type BlocBridge, type FinResult } from "../web/bloc-bridge";
import { httpsUrl } from "../web/web-address";
import { blockTitle, settingValues, type CodeBlock, type WebContent, type WebPage } from "../web/web-file";
import type { WebEntry, WebIndex } from "../web/web-index";
import { rewriteUrl, siteVerdict } from "../web/web-sites";
import { cssMatrix } from "./text-editor";

export type FrameState = "cadre" | "carte" | "hors-ligne" | "ne-repond-pas" | "masque" | "attente" | "pause" | "actif" | "arrete" | "navigation";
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
  /** OI69 (T12, DA-8) : l'ensemble des cadres au repos (`live`) a changé ; le tableau se redessine pour percer ou refermer les trous. */
  onHoles?(): void;
  timers?: { set(fn: () => void, ms: number): number; clear(h: number): void };
  blocHostUrl: string;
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
}

export const MAX_LIVE = 6; // H2-2
export const LOAD_TIMEOUT_MS = 10_000; // H2-4
export const LONG_PRESS_MS = 500;
/** Hauteur de la bande au-dessus de la boîte (`--rb-btn-m`, 48 px) : sous ce haut d'écran, la bande passe sous la boîte. */
const BAND_ROOM = 48;
const BTN = "var(--rb-btn-m)";
// vocabulaire : attributs du cadre de la décision 15, jamais montrés
const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-presentation";
// vocabulaire : attribut du cadre, jamais montré
const ALLOW = "fullscreen; picture-in-picture; encrypted-media; autoplay";
// vocabulaire : attribut du cadre d'un bloc de code (G6 : ce seul jeton, jamais allow-same-origin), jamais montré
const BLOC_SANDBOX = "allow-scripts";

/** Adresse de la page hôte du bloc de code : jeton `rbbloc` dans la coque, sinon à côté de la page de l'application. */
export function blocHostUrlFor(g: typeof globalThis): string {
  const internals = (g as unknown as Record<string, unknown>)["__TAURI_INTERNALS__"] as { convertFileSrc?: (p: string, proto?: string) => string } | undefined;
  if (typeof internals?.convertFileSrc === "function") return internals.convertFileSrc("bloc-hote.html", "rbbloc");
  return new URL("bloc-hote.html", g.location.href).href;
}

/** Mode d'un bloc de code, en séance (décisions 26, 27) : jamais enregistré. « ne-repond-pas » : poignée de main
 *  absente au bout de `LOAD_TIMEOUT_MS` ; comme « navigation », le cadre est retiré et la bande offre « Relancer ». */
type BlocMode = "auto" | "arrete" | "navigation" | "ne-repond-pas";
const parked = (m: BlocMode): m is "navigation" | "ne-repond-pas" => m === "navigation" || m === "ne-repond-pas";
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
  /** Code monté (html, css, js, scripts permis) : un changement recrée le cadre ; réglages seuls : message `reglages`. */
  codeKey: string;
  settingsKey: string;
}

type Plan = "carte" | "hors-ligne" | "vivant";
const NOTE: Record<string, string> = {
  "hors-ligne": "Pas de connexion",
  "ne-repond-pas": "La page ne répond pas",
  pause: "Scripts en pause",
  arrete: "Scripts arrêtés",
  navigation: "Ce bloc a voulu changer de page : arrêté",
};
/** Geste qui accorde la confiance (décision 25, DA-7) : deux temps, l'avertissement avant la marque réécrite. Seule
 *  source de ces mots : le tableau (bloc et page) et l'éditeur du bloc les reprennent d'ici. */
export const TRUST_STEPS = {
  bloc: {
    ask: "Activer les scripts de ce bloc",
    warn: "Ce bloc vient d'un autre appareil ou a été changé hors de RoomBoard : activez ses scripts seulement si vous savez d'où il vient.",
    yes: "Oui, activer les scripts",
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
type Item = { label: string; icon?: string; run(): void; text?: boolean };
const isCode = (r: Rec): r is Rec & { content: CodeBlock } => r.content.type === "code";
const pageOf = (r: Rec): WebPage => r.content as WebPage;
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const scoreText = (x: FinResult | null): string =>
  x === null ? "" : x.score === undefined ? "Partie terminée" : `Score : ${number.format(x.score)}` + (x.total === undefined ? "" : ` / ${number.format(x.total)}`);
const codeKeyOf = (c: CodeBlock, active: boolean): string => JSON.stringify([c.html, c.css, c.js, active]);
const settingsKeyOf = (c: CodeBlock): string => JSON.stringify(c.settings);

export function createWebFrames(deps: WebFramesDeps): WebFrames {
  const doc = deps.stage.ownerDocument;
  const win = doc.defaultView;
  const timers = deps.timers ?? { set: (fn, ms) => globalThis.setTimeout(fn, ms) as unknown as number, clear: (h) => globalThis.clearTimeout(h) };
  /** Page hôte servie par la coque (`rbbloc`) : le bloc se monte sans réseau ; dans le navigateur, il en faut un. */
  const blocLocal = /^(?:rbbloc:|http:\/\/rbbloc\.localhost\/)/i.test(deps.blocHostUrl);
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
    f.setAttribute("title", blockTitle(c));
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
      onStopped: () => park(r, "navigation"),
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
  function park(r: Rec, mode: "navigation" | "ne-repond-pas"): void {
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
    return !r.trusted || c.card === true || siteVerdict(c.url) === "refuse" || srcOf(c) === null;
  };

  /** Confirmation en deux temps du geste de confiance (bloc et page) : « ask » montre l'avertissement, « yes » réécrit la marque. */
  function trustItems(r: Rec, steps: TrustSteps, grant: () => void): Item[] {
    const ask = (v: boolean): void => {
      r.confirming = v;
      r.signature = "";
      render();
    };
    if (!r.confirming) return [{ label: steps.ask, text: true, run: () => ask(true) }];
    return [
      { label: steps.yes, text: true, run: () => { ask(false); grant(); } },
      { label: steps.no, text: true, run: () => ask(false) },
    ];
  }

  function blocActions(r: Rec & { content: CodeBlock }, overflow: boolean): { sig: string; items: Item[] } {
    const c = r.content;
    const items: Item[] = [];
    if (parked(r.mode)) items.push({ label: "Relancer", icon: "play", run: () => setMode(r, "auto") });
    else if (!r.trusted) items.push(...trustItems(r, TRUST_STEPS.bloc, () => void deps.replace(r.id, c, "marquer")));
    else if (r.mode === "arrete") items.push({ label: "Relancer", icon: "play", run: () => setMode(r, "auto") });
    else if (r.frame !== null) items.push({ label: "Arrêter", icon: "square", run: () => setMode(r, "arrete") });
    if (overflow && r.frame === null && !parked(r.mode)) items.push({ label: "Afficher", text: true, run: () => { r.forced = ++tick; render(); } });
    if (r.frame !== null) items.push({ label: r.active ? "Revenir au tableau" : "Utiliser le bloc", icon: "pointer", run: () => (r.active ? rest() : activate(r.id)) });
    return { sig: items.map((i) => i.label).join("|") + (r.active ? "!" : ""), items };
  }

  function actionsOf(r: Rec, plan: Plan, overflow: boolean): { sig: string; items: Item[] } {
    if (isCode(r)) return blocActions(r, overflow);
    const c = pageOf(r);
    const items: Item[] = [];
    const strip = (): WebContent => {
      const { card: _card, ...rest } = c;
      return rest;
    };
    items.push({ label: "Ouvrir dans le navigateur", icon: "external-link", run: () => deps.open(c.url) });
    // Venue d'ailleurs : accorder la confiance (marque réécrite) passe par l'avertissement ; page sûre en carte : un toucher.
    if (!r.trusted) items.push(...trustItems(r, TRUST_STEPS.page, () => void deps.replace(r.id, strip(), "marquer")));
    else if (c.card === true) items.push({ label: "Afficher la page", text: true, run: () => void deps.replace(r.id, strip(), "garder") });
    else if (overflow) items.push({ label: "Afficher", text: true, run: () => { r.forced = ++tick; render(); } });
    if (r.trusted && c.card !== true && siteVerdict(c.url) !== "refuse") {
      if (r.frame !== null) items.push({ label: r.active ? "Revenir au tableau" : "Utiliser la page", icon: "pointer", run: () => (r.active ? rest() : activate(r.id)) });
      if (plan !== "carte" || r.frame !== null) items.push({ label: "Afficher la carte", text: true, run: () => void deps.replace(r.id, { ...c, card: true }, "garder") });
    }
    return { sig: items.map((i) => i.label).join("|") + (r.active ? "!" : ""), items };
  }

  function buildBand(r: Rec): void {
    const band = r.band;
    band.className = "rb-web-band";
    band.setAttribute("role", "toolbar");
    band.setAttribute("aria-label", isCode(r) ? "Bloc de code" : "Page web");
    band.dataset["id"] = r.id;
    band.style.pointerEvents = "auto";
    band.style.minHeight = BTN;
    band.style.position = "absolute";
    band.style.left = "0";
    band.style.top = "0";
    const grip = doc.createElement("button");
    grip.type = "button";
    grip.className = "rb-web-grip";
    grip.title = isCode(r) ? "Déplacer le bloc" : "Déplacer la page";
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
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "contextmenu"]) band.addEventListener(type, (e) => e.stopPropagation());
    band.append(grip, t, r.note, r.score, r.actions);
    host.append(band);
  }

  function focusBoard(): void {
    if (!deps.stage.hasAttribute("tabindex")) deps.stage.setAttribute("tabindex", "-1");
    deps.stage.focus({ preventScroll: true });
  }

  function fillActions(r: Rec, list: ReturnType<typeof actionsOf>["items"]): void {
    r.actions.replaceChildren();
    for (const a of list) {
      const b = doc.createElement("button");
      b.type = "button";
      sized(b);
      b.setAttribute("aria-label", a.label);
      if (a.text === true) b.textContent = a.label;
      else {
        b.title = a.label;
        const ic = a.icon === undefined ? null : iconElement(doc, a.icon);
        if (ic !== null) b.append(ic);
      }
      b.addEventListener("click", a.run);
      r.actions.append(b);
    }
  }

  /** Boîte à l'écran : coin haut-gauche de la boîte (caméra ∘ matrice) ; la bande reste droite, à la taille des doigts. */
  function place(r: Rec): void {
    const cam = deps.camera();
    const [, , , , e, f] = r.box.matrix;
    const dx = r.drag?.dx ?? 0;
    const dy = r.drag?.dy ?? 0;
    const x = cam.zoom * e + cam.tx + dx;
    const y = cam.zoom * f + cam.ty + dy;
    const [a, b, c, d] = r.box.matrix;
    const hs = cam.zoom * r.box.h * Math.hypot(c, d);
    void a; void b;
    if (r.frame !== null) {
      r.frame.style.width = `${r.box.w}px`;
      r.frame.style.height = `${r.box.h}px`;
      r.frame.style.transform = (dx !== 0 || dy !== 0 ? `translate(${dx}px, ${dy}px) ` : "") + cssMatrix(cam, r.box.matrix);
    }
    r.band.style.transform = y < BAND_ROOM ? `translate(${x}px, ${y + hs}px)` : `translate(${x}px, ${y}px) translateY(-100%)`;
  }

  function publish(): void {
    const rows = [...recs.values()]
      .sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0))
      .map((r) => {
        const result = isCode(r) ? results.get(r.id) : undefined;
        return { id: r.id, type: r.content.type, state: stateById(r), active: r.active, ...(result === undefined ? {} : { result }) };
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
      if (r !== undefined && r.content.type !== entry.content.type) {
        unmount(r);
        r.band.remove();
        recs.delete(it.id);
        r = undefined;
      }
      if (r === undefined) {
        r = {
          id: it.id, assetId: it.assetId, content: entry.content, trusted: entry.trusted, box: it,
          band: doc.createElement("div"), actions: doc.createElement("div"), note: doc.createElement("span"), title: doc.createElement("button"),
          signature: "", frame: null, loaded: false, timedOut: false, timer: null, active: false, forced: 0, drag: null,
          score: doc.createElement("span"), bridge: null, mode: "auto", confirming: false, codeKey: "", settingsKey: "",
        };
        recs.set(it.id, r);
        buildBand(r);
      } else {
        r.assetId = it.assetId;
        r.content = entry.content;
        if (entry.trusted && !r.trusted) r.confirming = false;
        r.trusted = entry.trusted;
        r.box = it;
      }
    }
    for (const [id, r] of recs) {
      if (seen.has(id)) continue;
      unmount(r);
      r.band.remove();
      recs.delete(id);
    }
    // Plan de chaque page : carte, hors ligne, ou vivante (6 au plus : les touchées par « Afficher » d'abord, puis l'ordre de la page).
    plans.clear();
    const candidates: Rec[] = [];
    for (const r of recs.values()) {
      if (hidden) plans.set(r.id, "carte");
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
      if (sel.has(r.id)) {
        r.active = false;
        pendingFresh.delete(r.id);
      } else if (pendingFresh.has(r.id) && r.frame !== null && !r.active) {
        pendingFresh.delete(r.id);
        for (const o of recs.values()) o.active = false;
        r.active = true;
        for (const o of recs.values()) o.signature = "";
      } else if (r.frame === null) r.active = false;
      if (r.frame !== null) {
        r.frame.style.pointerEvents = r.active ? "auto" : "none";
        // DA-8 : au repos, le cadre est sous les canvas (z-index négatif dans la scène) et l'encre le recouvre ; actif, il est au-dessus.
        r.frame.style.zIndex = r.active ? "" : "-1";
      }
      place(r);
      const a = actionsOf(r, plan, overflow.has(r.id));
      if (a.sig !== r.signature) {
        r.signature = a.sig;
        fillActions(r, a.items);
      }
      const st = stateById(r);
      r.title.textContent = isCode(r) ? blockTitle(r.content) : pageOf(r).title === "" ? "Page web" : pageOf(r).title;
      r.title.setAttribute("aria-label", r.title.textContent);
      r.note.textContent = r.confirming ? (isCode(r) ? TRUST_STEPS.bloc : TRUST_STEPS.page).warn : NOTE[st] ?? "";
      r.score.textContent = isCode(r) ? scoreText(results.get(r.id) ?? null) : "";
    }
    publish();
    const key = [...recs.values()].filter(isLive).map((r) => r.id).sort().join("|");
    if (key !== holeKey) {
      holeKey = key;
      deps.onHoles?.();
    }
  }

  function rest(): void {
    for (const r of recs.values()) {
      if (!r.active) continue;
      r.active = false;
      if (r.frame !== null) r.frame.style.pointerEvents = "none";
      r.signature = "";
    }
    render();
  }
  function activate(id: string): void {
    const t = recs.get(id);
    if (t === undefined || t.frame === null) return;
    if (deps.selection().includes(id)) deps.deselect?.();
    if (deps.selection().includes(id)) return;
    for (const r of recs.values()) if (r !== t) r.active = false;
    t.active = true;
    for (const r of recs.values()) r.signature = "";
    render();
  }

  const outside = (e: Event): void => {
    const t = e.target;
    if (t instanceof Node && host.contains(t)) return;
    if ([...recs.values()].some((r) => r.active)) rest();
  };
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
  };
}
