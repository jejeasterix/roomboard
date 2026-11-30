// Calque des cadres de page web (OI69, T5) : une page web est une image dont les octets portent l'adresse ; ce calque
// pose, au-dessus des canvas, un cadre vivant par page montrée, placé par la caméra, avec sa bande (poignée, titre,
// actions). Un cadre est au repos par défaut (décision 38) : il laisse tout au tableau. Une page venue d'ailleurs
// (marque fausse) reste en carte : aucune requête vers son adresse tant que « Afficher la page » n'a pas été touché.
import type { Matrix } from "../core/api";
import type { Camera } from "../engine/camera";
import { iconElement } from "../ui/icons";
import { httpsUrl } from "../web/web-address";
import type { WebContent, WebPage } from "../web/web-file";
import type { WebEntry, WebIndex } from "../web/web-index";
import { rewriteUrl, siteVerdict } from "../web/web-sites";
import { cssMatrix } from "./text-editor";

export type FrameState = "cadre" | "carte" | "hors-ligne" | "ne-repond-pas" | "masque" | "attente";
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
  menu(id: string, at: { x: number; y: number }): void;
  edit(id: string): void;
  /** Déplacement en unités monde, une étape d'annulation (poignée de la bande). */
  move?(id: string, dx: number, dy: number): void;
  online(): boolean;
  timers?: { set(fn: () => void, ms: number): number; clear(h: number): void };
  blocHostUrl: string;
}
export interface WebFrames { sync(): void; hide(): void; show(): void; dispose(): void; activate(id: string): void; rest(): void }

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

/** Adresse de la page hôte du bloc de code : jeton `rbbloc` dans la coque, sinon à côté de la page de l'application. */
export function blocHostUrlFor(g: typeof globalThis): string {
  const internals = (g as unknown as Record<string, unknown>)["__TAURI_INTERNALS__"] as { convertFileSrc?: (p: string, proto?: string) => string } | undefined;
  if (typeof internals?.convertFileSrc === "function") return internals.convertFileSrc("bloc-hote.html", "rbbloc");
  return new URL("bloc-hote.html", g.location.href).href;
}

interface Rec {
  id: string;
  assetId: string;
  content: WebPage;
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
}

type Plan = "carte" | "hors-ligne" | "vivant";
const NOTE: Record<string, string> = { "hors-ligne": "Pas de connexion", "ne-repond-pas": "La page ne répond pas" };

export function createWebFrames(deps: WebFramesDeps): WebFrames {
  const doc = deps.stage.ownerDocument;
  const win = doc.defaultView;
  const timers = deps.timers ?? { set: (fn, ms) => globalThis.setTimeout(fn, ms) as unknown as number, clear: (h) => globalThis.clearTimeout(h) };
  const host = doc.createElement("div");
  host.className = "rb-web-host";
  host.style.pointerEvents = "none";
  deps.stage.append(host);
  const recs = new Map<string, Rec>();
  let hidden = false;
  /** Éléments montrés au rendu d'avant ; null avant le premier rendu montré et après un masquage (rien n'est « posé »). */
  let prevIds: Set<string> | null = null;
  let prevPage = "";
  let tick = 0;
  let disposed = false;

  const sized = (el: HTMLElement): void => {
    el.style.minHeight = BTN;
    el.style.minWidth = BTN;
  };
  const stateOf = (r: Rec, plan: Plan): FrameState => {
    if (hidden) return "masque";
    if (r.frame !== null) return deps.selection().includes(r.id) ? "masque" : r.timedOut ? "ne-repond-pas" : r.loaded ? "cadre" : "attente";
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
    f.setAttribute("title", r.content.title);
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

  const srcOf = (c: WebPage): string | null => httpsUrl(rewriteUrl(c.url));
  const wantsCard = (r: Rec): boolean => !r.trusted || r.content.card === true || siteVerdict(r.content.url) === "refuse" || srcOf(r.content) === null;

  function actionsOf(r: Rec, plan: Plan, overflow: boolean): { sig: string; items: { label: string; icon?: string; run(): void; text?: boolean }[] } {
    const c = r.content;
    const items: { label: string; icon?: string; run(): void; text?: boolean }[] = [];
    const strip = (): WebContent => {
      const { card: _card, ...rest } = c;
      return rest;
    };
    items.push({ label: "Ouvrir dans le navigateur", icon: "external-link", run: () => deps.open(c.url) });
    if (!r.trusted) items.push({ label: "Afficher la page", text: true, run: () => void deps.replace(r.id, strip(), "marquer") });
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
    band.setAttribute("aria-label", "Page web");
    band.dataset["id"] = r.id;
    band.style.pointerEvents = "auto";
    band.style.minHeight = BTN;
    band.style.position = "absolute";
    band.style.left = "0";
    band.style.top = "0";
    const grip = doc.createElement("button");
    grip.type = "button";
    grip.className = "rb-web-grip";
    grip.setAttribute("aria-label", "Déplacer la page");
    grip.title = "Déplacer la page";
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
    r.actions.className = "rb-web-actions";
    band.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      rest();
      focusBoard();
    });
    // La bande est hors de la page et hors du tableau : ses touchers ne tracent rien et ne déplacent pas la vue.
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "contextmenu"]) band.addEventListener(type, (e) => e.stopPropagation());
    band.append(grip, t, r.note, r.actions);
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
      .map((r) => ({ id: r.id, type: r.content.type, state: stateById(r), active: r.active }));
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
    for (const it of shown) {
      const entry: WebEntry | null | undefined = deps.index.peek(it.assetId);
      if (entry === undefined) {
        void deps.index.load(it.assetId, it.assetName).catch(() => {});
        continue;
      }
      if (entry === null || entry.content.type !== "page") continue;
      seen.add(it.id);
      let r = recs.get(it.id);
      if (r === undefined) {
        r = {
          id: it.id, assetId: it.assetId, content: entry.content, trusted: entry.trusted, box: it,
          band: doc.createElement("div"), actions: doc.createElement("div"), note: doc.createElement("span"), title: doc.createElement("button"),
          signature: "", frame: null, loaded: false, timedOut: false, timer: null, active: false, forced: 0, drag: null,
        };
        recs.set(it.id, r);
        buildBand(r);
      } else {
        r.assetId = it.assetId;
        r.content = entry.content;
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
      else if (wantsCard(r)) plans.set(r.id, "carte");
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
      if (plan === "vivant") {
        if (r.frame === null) mount(r, srcOf(r.content)!);
      } else if (r.frame !== null) unmount(r);
      if (fresh.has(r.id) && r.frame !== null && !r.active) {
        for (const o of recs.values()) o.active = false;
        r.active = true;
        for (const o of recs.values()) o.signature = "";
      } else if (r.frame === null) r.active = false;
      if (r.frame !== null) {
        r.frame.style.visibility = sel.has(r.id) ? "hidden" : "";
        r.frame.style.pointerEvents = r.active ? "auto" : "none";
      }
      place(r);
      const a = actionsOf(r, plan, overflow.has(r.id));
      if (a.sig !== r.signature) {
        r.signature = a.sig;
        fillActions(r, a.items);
      }
      const st = stateById(r);
      r.title.textContent = r.content.title === "" ? "Page web" : r.content.title;
      r.title.setAttribute("aria-label", r.title.textContent);
      r.note.textContent = NOTE[st] ?? "";
    }
    publish();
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
    if (t === undefined || t.frame === null || deps.selection().includes(id)) return;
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
  };
}
