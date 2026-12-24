// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Matrix } from "../core/api";
import type { ActivityRef } from "../activities/activity-file";
import type { CodeBlock, WebContent } from "../web/web-file";
import type { WebEntry, WebIndex } from "../web/web-index";
import { cssMatrix } from "./text-editor";
import {
  ACTIVITY_NOTE_NEWER, ACTIVITY_NOTE_NO_CODE, blocHostUrlFor, createWebFrames, FULL_QUIT_LABEL, FULL_Z, LOAD_TIMEOUT_MS, MAX_LIVE, TRUST_STEPS, WARN_ACTIVATE, type WebFrames, type WebFramesDeps,
} from "./web-frames";

const ID: Matrix = [1, 0, 0, 1, 0, 0];
const page = (url: string, extra: Partial<{ title: string; card: true }> = {}): WebContent => ({ v: 1, type: "page", url, title: extra.title ?? "Ma page", ...(extra.card === true ? { card: true as const } : {}) });

interface Rig {
  readonly stage: HTMLElement;
  readonly deps: WebFramesDeps;
  readonly frames: WebFrames;
  readonly entries: Map<string, WebEntry | null>;
  readonly items: { id: string; assetId: string; assetName: string; matrix: Matrix; w: number; h: number }[];
  readonly state: { page: string; selection: string[]; online: boolean; camera: { zoom: number; tx: number; ty: number }; sites: string[] };
  readonly calls: { replace: unknown[][]; open: string[]; select: string[]; menu: unknown[][]; edit: string[]; move: unknown[][]; deselect: string[]; gesture: unknown[][] };
  fire(ms: number): void;
  pending(): number;
}
const rigs: Rig[] = [];
afterEach(() => {
  for (const r of rigs.splice(0)) {
    r.frames.dispose();
    r.stage.remove();
  }
});

function rig(pages: readonly { id: string; content: WebContent | null; trusted?: boolean; activity?: ActivityRef }[], sites: string[] = []): Rig {
  const stage = document.createElement("div");
  stage.id = "stage";
  document.body.append(stage);
  const entries = new Map<string, WebEntry | null>();
  const items: Rig["items"] = [];
  for (const p of pages) {
    entries.set(`a-${p.id}`, p.content === null ? null : { content: p.content, trusted: p.trusted ?? true, ...(p.activity === undefined ? {} : { activity: p.activity }) });
    // vocabulaire : nom de fichier, jamais montré
    const name = p.content === null ? "photo.png" : p.activity !== undefined ? "activite.png" : "page-web.png";
    items.push({ id: p.id, assetId: `a-${p.id}`, assetName: name, matrix: ID, w: 960, h: 540 });
  }
  const state = { page: "pg1", selection: [] as string[], online: true, camera: { zoom: 1, tx: 0, ty: 0 }, sites };
  const calls: Rig["calls"] = { replace: [], open: [], select: [], menu: [], edit: [], move: [], deselect: [], gesture: [] };
  const index: WebIndex = { peek: (a) => entries.get(a), load: async (a) => entries.get(a) ?? null, onChange: () => () => {} };
  const timers: { h: number; fn: () => void; ms: number }[] = [];
  let next = 1;
  const deps: WebFramesDeps = {
    stage,
    index,
    camera: () => state.camera,
    visible: () => items,
    page: () => state.page,
    selection: () => state.selection,
    replace: async (...a) => void calls.replace.push(a),
    open: (u) => void calls.open.push(u),
    select: (id) => void calls.select.push(id),
    menu: (...a) => void calls.menu.push(a),
    edit: (id) => void calls.edit.push(id),
    move: (...a) => void calls.move.push(a),
    gesture: (...a) => void calls.gesture.push(a),
    deselect: () => {
      calls.deselect.push(state.selection.join(","));
      state.selection = [];
    },
    online: () => state.online,
    sites: () => state.sites,
    timers: { set: (fn, ms) => (timers.push({ h: next, fn, ms }), next++), clear: (h) => void timers.splice(0, timers.length, ...timers.filter((t) => t.h !== h)) },
    blocHostUrl: "http://localhost/bloc-hote.html",
  };
  const frames = createWebFrames(deps);
  frames.sync();
  const r: Rig = {
    stage, deps, frames, entries, items, state, calls,
    fire(ms) { for (const t of timers.filter((x) => x.ms === ms)) { timers.splice(timers.indexOf(t), 1); t.fn(); } },
    pending: () => timers.length,
  };
  rigs.push(r);
  return r;
}
const iframes = (r: Rig): HTMLIFrameElement[] => [...r.stage.querySelectorAll("iframe")];
const oracle = (r: Rig): { id: string; type: string; state: string; active: boolean }[] => JSON.parse(r.stage.dataset["web"] ?? "null");
const band = (r: Rig, id: string): HTMLElement => r.stage.querySelector(`.rb-web-band[data-id="${id}"]`)!;
const body = (r: Rig, id: string): HTMLElement | null => r.stage.querySelector(`.rb-web-body[data-id="${id}"]`);
/** Texte montré par un cadre : bande et corps (OI69, rendu : l'avertissement et ses boutons sont dans le corps). */
const shownText = (r: Rig, id: string): string => (band(r, id).textContent ?? "") + (body(r, id)?.textContent ?? "");
const button = (r: Rig, id: string, label: string): HTMLButtonElement =>
  [...band(r, id).querySelectorAll("button"), ...(body(r, id)?.querySelectorAll("button") ?? [])].find((b) => b.getAttribute("aria-label") === label || b.textContent === label)! as HTMLButtonElement;
const loaded = (f: HTMLIFrameElement): void => void f.dispatchEvent(new Event("load"));
/** Toucher entier sur un bouton : appui puis clic (OI69 : « Oui » n'agit que pour un geste commencé sur lui, après son apparition). */
const press = (b: HTMLElement): void => {
  b.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  b.dispatchEvent(new Event("pointerup", { bubbles: true }));
  b.click();
};

describe("calque des cadres de page web", () => {
  it("monte un cadre par page web visible, attributs exacts de la décision 15", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x", { title: "Ma page" }) }]);
    const [f] = iframes(r);
    expect(iframes(r)).toHaveLength(1);
    expect(f!.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin allow-forms allow-presentation");
    expect(f!.getAttribute("allow")).toBe("fullscreen; picture-in-picture; encrypted-media; autoplay");
    expect(f!.getAttribute("referrerpolicy")).toBe("strict-origin-when-cross-origin");
    expect(f!.getAttribute("loading")).toBe("eager");
    expect(f!.getAttribute("title")).toBe("Ma page");
    expect(f!.getAttribute("src")).toBe("https://example.org/x");
    expect(f!.getAttribute("sandbox")).not.toMatch(/top-navigation|popups/);
    expect(r.stage.querySelector(".rb-web-host")).not.toBeNull();
  });

  it("image ordinaire : rien", () => {
    const r = rig([{ id: "i1", content: null }]);
    expect(iframes(r)).toHaveLength(0);
    expect(r.stage.querySelector(".rb-web-band")).toBeNull();
    expect(oracle(r)).toEqual([]);
  });

  it("marque fausse : carte, aucun cadre créé, aucune adresse posée en src", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x"), trusted: false }]);
    expect(iframes(r)).toHaveLength(0);
    expect(r.stage.querySelector("[src]")).toBeNull();
    // L'adresse est lue dans la carte (corps du cadre, OI69 rendu) : ce qui compte, c'est qu'aucune requête ne parte (`src`).
    expect(oracle(r)[0]!.state).toBe("carte");
  });

  // I1 (relecture finale) : ce test figeait « Afficher la page » → replace marquer en un toucher, sans avertissement.
  // Changé exprès : le geste qui accorde la confiance passe par la même confirmation en deux temps que le bloc.
  it("page venue d'ailleurs : avertissement de provenance d'abord, rien n'est chargé, puis Oui → replace marquer", () => {
    const c = page("https://example.org/x");
    const r = rig([{ id: "p1", content: c, trusted: false }]);
    expect(button(r, "p1", "Afficher la page")).toBeUndefined();
    button(r, "p1", "Afficher la page reçue").click();
    expect(r.calls.replace).toEqual([]);
    expect(shownText(r, "p1")).toContain("Cette page vient d'un fichier reçu. L'afficher la chargera depuis Internet, maintenant et aux prochaines ouvertures.");
    expect(r.stage.querySelector("[src]")).toBeNull();
    button(r, "p1", "Annuler").click();
    expect(r.calls.replace).toEqual([]);
    expect(shownText(r, "p1")).not.toContain("Cette page vient d'un fichier reçu");
    button(r, "p1", "Afficher la page reçue").click();
    press(button(r, "p1", "Oui, afficher la page"));
    expect(r.calls.replace).toEqual([["p1", c, "marquer"]]);
  });

  it("page sûre en carte : « Afficher la page » en un toucher, sans avertissement, marque gardée", () => {
    const c = page("https://example.org/x", { card: true });
    const r = rig([{ id: "p1", content: c }]);
    expect(button(r, "p1", "Afficher la page reçue")).toBeUndefined();
    button(r, "p1", "Afficher la page").click();
    expect(r.calls.replace).toEqual([["p1", page("https://example.org/x"), "garder"]]);
    expect(shownText(r, "p1")).not.toContain("Cette page vient d'un fichier reçu");
  });

  it("une seule source pour les mots du geste de confiance : le bloc reprend TRUST_STEPS", () => {
    expect(WARN_ACTIVATE).toBe(TRUST_STEPS.bloc.warn);
    const r = rig([{ id: "c1", content: { v: 1, type: "code", html: "", css: "", js: "", settings: [] }, trusted: false }]);
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    expect(shownText(r, "c1")).toContain(TRUST_STEPS.bloc.warn);
    expect(button(r, "c1", TRUST_STEPS.bloc.yes)).toBeTruthy();
  });

  it("card:true → carte", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x", { card: true }) }]);
    expect(iframes(r)).toHaveLength(0);
    expect(oracle(r)[0]!.state).toBe("carte");
  });

  it("site qui refuse → carte", () => {
    const r = rig([{ id: "p1", content: page("https://www.google.com/search?q=a") }]);
    expect(iframes(r)).toHaveLength(0);
    expect(oracle(r)[0]!.state).toBe("carte");
  });

  it("sans load en 10 s → ne-repond-pas", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    expect(oracle(r)[0]!.state).toBe("attente");
    r.fire(LOAD_TIMEOUT_MS);
    expect(oracle(r)[0]!.state).toBe("ne-repond-pas");
    expect(r.stage.textContent).toContain("La page ne répond pas");
    loaded(iframes(r)[0]!);
    expect(oracle(r)[0]!.state).toBe("cadre");
  });

  it("un load arrête la minuterie : le cadre reste", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    loaded(iframes(r)[0]!);
    expect(r.pending()).toBe(0);
    expect(oracle(r)[0]!.state).toBe("cadre");
  });

  it("offline → hors-ligne, online → remonté", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.state.online = false;
    window.dispatchEvent(new Event("offline"));
    expect(iframes(r)).toHaveLength(0);
    expect(oracle(r)[0]!.state).toBe("hors-ligne");
    expect(r.stage.textContent).toContain("Pas de connexion");
    r.state.online = true;
    window.dispatchEvent(new Event("online"));
    expect(iframes(r)).toHaveLength(1);
    expect(oracle(r)[0]!.state).not.toBe("hors-ligne");
  });

  it("sélection : cadre visible et inerte (pointer-events none, au repos), même élément, état de la page gardé", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    const f = iframes(r)[0]!;
    loaded(f);
    r.frames.activate("p1");
    expect(f.style.pointerEvents).toBe("auto");
    r.state.selection = ["p1"];
    r.frames.sync();
    expect(iframes(r)[0]).toBe(f);
    expect(f.style.visibility).not.toBe("hidden");
    expect(f.style.pointerEvents).toBe("none");
    expect(oracle(r)[0]).toMatchObject({ state: "cadre", active: false });
    r.state.selection = [];
    r.frames.sync();
    expect(iframes(r)[0]).toBe(f);
    expect(f.style.visibility).not.toBe("hidden");
    expect(f.style.pointerEvents).toBe("none");
  });

  it("cadre posé et sélectionné (Poser, Ctrl+V) : visible, au repos ; « Utiliser la page » désélectionne puis rend actif", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.entries.set("a-p2", { content: page("https://example.org/y"), trusted: true });
    r.items.push({ id: "p2", assetId: "a-p2", assetName: "page-web.png", matrix: ID, w: 960, h: 540 });
    r.state.selection = ["p2"];
    r.frames.sync();
    const f2 = iframes(r).find((f) => f.getAttribute("src") === "https://example.org/y")!;
    loaded(f2);
    expect(f2.style.visibility).not.toBe("hidden");
    expect(f2.style.pointerEvents).toBe("none");
    expect(oracle(r).find((o) => o.id === "p2")).toMatchObject({ state: "cadre", active: false });
    button(r, "p2", "Utiliser la page").click();
    expect(r.calls.deselect).toEqual(["p2"]);
    expect(f2.style.pointerEvents).toBe("auto");
    expect(oracle(r).find((o) => o.id === "p2")!.active).toBe(true);
  });

  it("OI69 : un cadre posé dont le contenu se charge après le premier rendu s'ouvre quand même actif", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.items.push({ id: "p2", assetId: "a-p2", assetName: "page-web.png", matrix: ID, w: 960, h: 540 });
    r.frames.sync(); // p2 : contenu pas encore lu, rien n'est monté
    r.entries.set("a-p2", { content: page("https://example.org/y"), trusted: true });
    r.frames.sync();
    expect(oracle(r).find((o) => o.id === "p2")!.active).toBe(true);
  });

  it("bloc sélectionné : visible et inerte, état du bloc gardé", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    r.state.selection = ["c1"];
    r.frames.sync();
    expect(f.style.visibility).not.toBe("hidden");
    expect(f.style.pointerEvents).toBe("none");
    expect(oracle(r)[0]).toMatchObject({ state: "actif", active: false });
  });

  it("titre activé (clic, Entrée) : sélection, puis focus rendu au tableau pour que les flèches déplacent la page", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    const t = band(r, "p1").querySelector<HTMLButtonElement>(".rb-web-title")!;
    t.focus();
    expect(document.activeElement).toBe(t);
    t.click();
    expect(r.calls.select).toEqual(["p1"]);
    expect(document.activeElement).toBe(r.stage);
  });

  it("hide démonte, show remonte", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.frames.hide();
    expect(iframes(r)).toHaveLength(0);
    expect(r.pending()).toBe(0);
    expect(oracle(r)[0]!.state).toBe("masque");
    r.frames.sync();
    expect(iframes(r)).toHaveLength(0);
    r.frames.show();
    expect(iframes(r)).toHaveLength(1);
  });

  it("7 pages → 6 cadres + Afficher", () => {
    const r = rig(Array.from({ length: MAX_LIVE + 1 }, (_, i) => ({ id: `p${i}`, content: page(`https://example.org/${i}`) })));
    expect(iframes(r)).toHaveLength(MAX_LIVE);
    expect(oracle(r).filter((o) => o.state === "carte")).toHaveLength(1);
    button(r, `p${MAX_LIVE}`, "Afficher").click();
    expect(iframes(r)).toHaveLength(MAX_LIVE);
    expect(iframes(r).some((f) => f.getAttribute("src") === `https://example.org/${MAX_LIVE}`)).toBe(true);
  });

  it("repos : pointer-events none ; Utiliser la page : auto ; pointerdown hors du cadre : repos", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    const f = iframes(r)[0]!;
    expect(f.style.pointerEvents).toBe("none");
    button(r, "p1", "Utiliser la page").click();
    expect(f.style.pointerEvents).toBe("auto");
    expect(oracle(r)[0]!.active).toBe(true);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(f.style.pointerEvents).toBe("none");
    expect(oracle(r)[0]!.active).toBe(false);
  });

  it("Échap sur la bande : repos, focus au tableau", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.frames.activate("p1");
    expect(iframes(r)[0]!.style.pointerEvents).toBe("auto");
    button(r, "p1", "Ouvrir dans le navigateur").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(iframes(r)[0]!.style.pointerEvents).toBe("none");
    expect(document.activeElement).toBe(r.stage);
  });

  it("cadre posé sur cette machine : actif ; ouverture, onglet remontré : repos", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    expect(oracle(r)[0]!.active).toBe(false);
    r.entries.set("a-p2", { content: page("https://example.org/y"), trusted: true });
    r.items.push({ id: "p2", assetId: "a-p2", assetName: "page-web.png", matrix: ID, w: 960, h: 540 });
    r.frames.sync();
    expect(oracle(r).map((o) => o.active)).toEqual([false, true]);
    expect(iframes(r).find((f) => f.getAttribute("src") === "https://example.org/y")!.style.pointerEvents).toBe("auto");
    r.frames.rest();
    r.frames.hide();
    r.frames.show();
    expect(oracle(r).map((o) => o.active)).toEqual([false, false]);
  });

  it("changement de page : repos, rien d'actif sur la page montrée", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.frames.activate("p1");
    r.state.page = "pg2";
    r.entries.set("a-p2", { content: page("https://example.org/y"), trusted: true });
    r.items.splice(0, r.items.length, { id: "p2", assetId: "a-p2", assetName: "page-web.png", matrix: ID, w: 960, h: 540 });
    r.frames.sync();
    expect(oracle(r).map((o) => [o.id, o.active])).toEqual([["p2", false]]);
  });

  it("appui long sur le titre → menu ; toucher → sélectionner", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x", { title: "Mon titre" }) }]);
    const title = button(r, "p1", "Mon titre");
    title.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 20 }));
    r.fire(500);
    expect(r.calls.menu).toHaveLength(1);
    title.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    title.click();
    expect(r.calls.select).toEqual([]);
    title.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    title.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    title.click();
    expect(r.calls.select).toEqual(["p1"]);
  });

  it("Maj+F10 sur le titre → menu", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x", { title: "Mon titre" }) }]);
    button(r, "p1", "Mon titre").dispatchEvent(new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true }));
    expect(r.calls.menu).toHaveLength(1);
  });

  it("oracle data-web à jour, trié par id", () => {
    const r = rig([
      { id: "b", content: page("https://example.org/b") },
      { id: "a", content: page("https://example.org/a"), trusted: false },
    ]);
    expect(oracle(r).map((o) => [o.id, o.type, o.state, o.active])).toEqual([["a", "page", "carte", false], ["b", "page", "attente", false]]);
    loaded(iframes(r)[0]!);
    expect(oracle(r)[1]!.state).toBe("cadre");
  });

  it("bande : role toolbar, boutons ≥ 48 px (--rb-btn-m)", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    const b = band(r, "p1");
    expect(b.getAttribute("role")).toBe("toolbar");
    expect(b.style.pointerEvents).toBe("auto");
    const buttons = [...b.querySelectorAll("button")];
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    for (const x of buttons) expect(x.style.minHeight).toBe("var(--rb-btn-m)");
    expect(b.style.minHeight).toBe("var(--rb-btn-m)");
  });

  it("placement selon la caméra (cssMatrix)", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.items[0]!.matrix = [1, 0, 0, 1, 40, 50];
    r.state.camera = { zoom: 2, tx: 10, ty: 20 };
    r.frames.sync();
    const f = iframes(r)[0]!;
    expect(f.style.transform).toBe(cssMatrix(r.state.camera, [1, 0, 0, 1, 40, 50]));
    expect(f.style.width).toBe("960px");
    expect(f.style.height).toBe("540px");
  });

  it("poignée : glisser déplace, une seule écriture au relâché", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.state.camera = { zoom: 2, tx: 0, ty: 0 };
    r.frames.sync();
    const grip = band(r, "p1").querySelector(".rb-web-grip")!;
    grip.dispatchEvent(Object.assign(new Event("pointerdown", { bubbles: true }), { pointerId: 1, clientX: 100, clientY: 100 }));
    grip.dispatchEvent(Object.assign(new Event("pointermove", { bubbles: true }), { pointerId: 1, clientX: 140, clientY: 120 }));
    expect(r.calls.move).toEqual([]);
    grip.dispatchEvent(Object.assign(new Event("pointerup", { bubbles: true }), { pointerId: 1, clientX: 140, clientY: 120 }));
    expect(r.calls.move).toEqual([["p1", 20, 10]]);
  });

  it("Ouvrir dans le navigateur → open(adresse)", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    button(r, "p1", "Ouvrir dans le navigateur").click();
    expect(r.calls.open).toEqual(["https://example.org/x"]);
  });

  it("dispose retire le calque et les écouteurs", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    r.frames.dispose();
    expect(r.stage.querySelector(".rb-web-host")).toBeNull();
    expect(r.pending()).toBe(0);
  });

  it("adresse de l'hôte de bloc : relative à la page hors coque", () => {
    expect(blocHostUrlFor({ location: { href: "http://localhost:5173/app/" } } as unknown as typeof globalThis)).toBe("http://localhost:5173/app/bloc-hote.html");
    void vi;
  });

  it("OS9 (H10) : sous Windows, l'hôte du bloc n'est pas une origine locale de Tauri ; ailleurs, son schéma propre", () => {
    const shell = (convertFileSrc: (p: string, proto: string) => string) => ({ __TAURI_INTERNALS__: { convertFileSrc } }) as unknown as typeof globalThis;
    expect(blocHostUrlFor(shell((p, proto) => `http://${proto}.localhost/${p}`))).toBe("http://rbbloc.cadre.localhost/bloc-hote.html");
    expect(blocHostUrlFor(shell((p, proto) => `${proto}://localhost/${p}`))).toBe("rbbloc://localhost/bloc-hote.html");
  });
});

const code = (extra: Partial<CodeBlock> = {}): WebContent => ({ v: 1, type: "code", html: "<h1>Jeu</h1>", css: "", js: "roomboard.finDePartie({ score: 3, total: 5 })", settings: [], ...extra });
/** `contentWindow` espion posé sur le cadre : happy-dom ne charge pas la page hôte. */
const spyWin = (f: HTMLIFrameElement): { postMessage: ReturnType<typeof vi.fn> } => {
  const w = { postMessage: vi.fn() };
  Object.defineProperty(f, "contentWindow", { value: w, configurable: true });
  return w;
};
const post = (data: unknown, source: unknown): void => void window.dispatchEvent(Object.assign(new Event("message"), { data, source }));
const PRET = { rb: 1, type: "pret" };
/** Poignée de main complète (pret puis premier load) ; rend la fenêtre espion. */
const handshake = (f: HTMLIFrameElement): { postMessage: ReturnType<typeof vi.fn> } => {
  const w = spyWin(f);
  post(PRET, w);
  loaded(f);
  return w;
};
const sentCode = (w: { postMessage: ReturnType<typeof vi.fn> }): Record<string, unknown> => w.postMessage.mock.calls[0]![0] as Record<string, unknown>;

describe("calque des cadres : bloc de code", () => {
  it("bloc : sandbox vaut exactement allow-scripts, src = page hôte, aucun allow", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const [f] = iframes(r);
    expect(iframes(r)).toHaveLength(1);
    expect(f!.getAttribute("sandbox")).toBe("allow-scripts");
    expect(f!.hasAttribute("allow")).toBe(false);
    expect(f!.hasAttribute("srcdoc")).toBe(false);
    expect(f!.getAttribute("src")).toBe("http://localhost/bloc-hote.html");
  });

  it("bloc sûr : actif, code avec JS envoyé après pret et premier load seulement", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    const w = spyWin(f);
    post(PRET, w);
    expect(w.postMessage).not.toHaveBeenCalled();
    loaded(f);
    expect(w.postMessage).toHaveBeenCalledTimes(1);
    expect(w.postMessage.mock.calls[0]).toEqual([{ rb: 1, type: "code", html: "<h1>Jeu</h1>", css: "", js: "roomboard.finDePartie({ score: 3, total: 5 })", actif: true, settings: {} }, "*"]);
    expect(oracle(r)[0]).toMatchObject({ id: "c1", type: "code", state: "actif" });
  });

  it("marque fausse → pause, Programme en pause, bouton Activer, code sans JS", () => {
    const r = rig([{ id: "c1", content: code(), trusted: false }]);
    expect(oracle(r)[0]!.state).toBe("pause");
    expect(band(r, "c1").textContent).toContain("Programme en pause");
    expect(button(r, "c1", "Activer le programme de ce bloc")).toBeTruthy();
    expect(button(r, "c1", "Arrêter")).toBeUndefined();
    const w = handshake(iframes(r)[0]!);
    expect(sentCode(w)).toMatchObject({ js: "", actif: false, html: "<h1>Jeu</h1>" });
  });

  it("Activer → avertissement, puis replace marquer", () => {
    const c = code();
    const r = rig([{ id: "c1", content: c, trusted: false }]);
    button(r, "c1", "Activer le programme de ce bloc").click();
    expect(r.calls.replace).toEqual([]);
    expect(shownText(r, "c1")).toContain("Ce bloc vient d'un autre appareil");
    button(r, "c1", "Annuler").click();
    expect(r.calls.replace).toEqual([]);
    expect(button(r, "c1", "Activer le programme de ce bloc")).toBeTruthy();
    button(r, "c1", "Activer le programme de ce bloc").click();
    press(button(r, "c1", "Oui, activer le programme"));
    expect(r.calls.replace).toEqual([["c1", c, "marquer"]]);
  });

  it("Arrêter → cadre recréé, actif false, Programme arrêté", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const old = iframes(r)[0]!;
    handshake(old);
    button(r, "c1", "Arrêter").click();
    const now = iframes(r);
    expect(now).toHaveLength(1);
    expect(now[0]).not.toBe(old);
    expect(old.isConnected).toBe(false);
    expect(now[0]!.getAttribute("sandbox")).toBe("allow-scripts");
    expect(oracle(r)[0]!.state).toBe("arrete");
    expect(band(r, "c1").textContent).toContain("Programme arrêté");
    const w = handshake(now[0]!);
    expect(sentCode(w)).toMatchObject({ js: "", actif: false });
  });

  it("Relancer → actif true", () => {
    const r = rig([{ id: "c1", content: code() }]);
    handshake(iframes(r)[0]!);
    button(r, "c1", "Arrêter").click();
    button(r, "c1", "Relancer").click();
    expect(oracle(r)[0]!.state).toBe("actif");
    const w = handshake(iframes(r)[0]!);
    expect(sentCode(w)).toMatchObject({ actif: true, js: "roomboard.finDePartie({ score: 3, total: 5 })" });
  });

  it("navigation → état navigation et message", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    handshake(f);
    loaded(f);
    expect(oracle(r)[0]!.state).toBe("navigation");
    expect(band(r, "c1").textContent).toContain("Ce bloc a voulu changer de page : arrêté");
  });

  it("navigation → plus de cadre dans le calque, carte et Relancer", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    const w = handshake(f);
    loaded(f);
    expect(iframes(r)).toHaveLength(0);
    expect(f.getAttribute("src")).toBe("about:blank");
    expect(f.isConnected).toBe(false);
    r.frames.sync();
    expect(iframes(r)).toHaveLength(0);
    post(PRET, w);
    post({ rb: 1, type: "fin", score: 9 }, w);
    expect(w.postMessage).toHaveBeenCalledTimes(1);
    expect(r.frames.lastResult("c1")).toBeNull();
    button(r, "c1", "Relancer").click();
    expect(iframes(r)).toHaveLength(1);
    expect(oracle(r)[0]!.state).toBe("actif");
  });

  it("Score : 3 sur 5 dans la bande et l'oracle", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const w = handshake(iframes(r)[0]!);
    post({ rb: 1, type: "fin", score: 3, total: 5 }, w);
    expect(band(r, "c1").textContent).toContain("Score : 3 sur 5");
    expect(r.frames.lastResult("c1")).toEqual({ score: 3, total: 5 });
    expect((oracle(r)[0] as unknown as { result: unknown }).result).toEqual({ score: 3, total: 5 });
  });

  it("fin d'un autre bloc ou d'une autre source : jamais attribuée à ce bloc", () => {
    const r = rig([{ id: "c1", content: code() }, { id: "c2", content: code({ html: "<h1>Autre</h1>" }) }]);
    // Chaque cadre est inséré en tête du calque : on les désigne par leur titre, pas par leur rang.
    const f1 = iframes(r).find((f) => f.getAttribute("title") === "Jeu");
    const f2 = iframes(r).find((f) => f.getAttribute("title") === "Autre");
    const w1 = handshake(f1!);
    const w2 = handshake(f2!);
    void w1;
    post({ rb: 1, type: "fin", score: 8, total: 9 }, w2);
    post({ rb: 1, type: "fin", score: 1, total: 1 }, { postMessage: vi.fn() });
    post({ rb: 1, type: "fin", score: 1, total: 1 }, window);
    const byId = Object.fromEntries(["c1", "c2"].map((id) => [id, r.frames.lastResult(id)]));
    expect(byId).toEqual({ c1: null, c2: { score: 8, total: 9 } });
  });

  it("résultat gardé après hide/show", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const w = handshake(iframes(r)[0]!);
    post({ rb: 1, type: "fin", score: 3, total: 5 }, w);
    r.frames.hide();
    r.frames.show();
    expect(r.frames.lastResult("c1")).toEqual({ score: 3, total: 5 });
    expect(band(r, "c1").textContent).toContain("Score : 3 sur 5");
  });

  it("réglages changés : même cadre, message reglages ; code changé : cadre recréé", () => {
    const c = code({ settings: [{ name: "mot", kind: "texte", value: "chat" }] }) as CodeBlock;
    const r = rig([{ id: "c1", content: c }]);
    const f = iframes(r)[0]!;
    const w = handshake(f);
    r.entries.set("a-c1b", { content: { ...c, settings: [{ name: "mot", kind: "texte", value: "chien" }] }, trusted: true });
    r.items[0]!.assetId = "a-c1b";
    r.frames.sync();
    expect(iframes(r)[0]).toBe(f);
    expect(w.postMessage.mock.calls[1]).toEqual([{ rb: 1, type: "reglages", settings: { mot: "chien" } }, "*"]);
    r.entries.set("a-c1c", { content: { ...c, html: "<h1>Neuf</h1>" }, trusted: true });
    r.items[0]!.assetId = "a-c1c";
    r.frames.sync();
    expect(iframes(r)[0]).not.toBe(f);
    expect(w.postMessage).toHaveBeenCalledTimes(2);
  });

  it("bloc hors ligne dans le navigateur : non monté, Pas de connexion ; déjà monté : il continue", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    r.state.online = false;
    window.dispatchEvent(new Event("offline"));
    expect(iframes(r)[0]).toBe(f);
    r.frames.hide();
    r.frames.show();
    expect(iframes(r)).toHaveLength(0);
    expect(oracle(r)[0]!.state).toBe("hors-ligne");
    expect(band(r, "c1").textContent).toContain("Pas de connexion");
  });

  it("Arrêter : bouton de la bande hors du cadre, ≥ 48 px, atteignable au clavier", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const b = button(r, "c1", "Arrêter");
    expect(b.tagName).toBe("BUTTON");
    expect(b.style.minHeight).toBe("var(--rb-btn-m)");
    expect(b.style.minWidth).toBe("var(--rb-btn-m)");
    expect(band(r, "c1").querySelector("iframe")).toBeNull(); // vocabulaire : sélecteur de test, jamais montré
    expect(iframes(r)[0]!.contains(b)).toBe(false);
  });
});

describe("calque des cadres : bloc de code (correctifs T7)", () => {
  it("départ annoncé par l'amorce (pagehide) : arrêt sans second load, cadre vidé et retiré, Relancer", () => {
    const r = rig([{ id: "c1", content: code(), trusted: false }]);
    const f = iframes(r)[0]!;
    const w = handshake(f);
    expect(oracle(r)[0]!.state).toBe("pause");
    post({ rb: 1, type: "depart" }, w);
    expect(oracle(r)[0]!.state).toBe("navigation");
    expect(iframes(r)).toHaveLength(0);
    expect(f.getAttribute("src")).toBe("about:blank");
    expect(f.isConnected).toBe(false);
    expect(band(r, "c1").textContent).toContain("Ce bloc a voulu changer de page : arrêté");
    button(r, "c1", "Relancer").click();
    expect(iframes(r)).toHaveLength(1);
    expect(oracle(r)[0]!.state).toBe("pause");
  });

  it("programme coupé par la garde de durée (OJ41) : état trop-long, cadre retiré, message, Relancer", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    const w = handshake(f);
    post({ rb: 1, type: "trop-long" }, w);
    expect(oracle(r)[0]!.state).toBe("trop-long");
    expect(iframes(r)).toHaveLength(0);
    expect(band(r, "c1").textContent).toContain("Ce programme tournait trop longtemps : arrêté");
    button(r, "c1", "Relancer").click();
    expect(iframes(r)).toHaveLength(1);
    expect(oracle(r)[0]!.state).toBe("actif");
  });

  it("bloc en pause : fin de partie ignorée", () => {
    const r = rig([{ id: "c1", content: code(), trusted: false }]);
    const w = handshake(iframes(r)[0]!);
    post({ rb: 1, type: "fin", score: 3, total: 5 }, w);
    expect(r.frames.lastResult("c1")).toBeNull();
    expect(band(r, "c1").textContent).not.toContain("Score");
  });

  it("bloc sans poignée de main en 10 s : La page ne répond pas, cadre retiré, Relancer remonte", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    spyWin(f);
    r.fire(LOAD_TIMEOUT_MS);
    expect(oracle(r)[0]!.state).toBe("ne-repond-pas");
    expect(iframes(r)).toHaveLength(0);
    expect(f.isConnected).toBe(false);
    expect(band(r, "c1").textContent).toContain("La page ne répond pas");
    button(r, "c1", "Relancer").click();
    expect(iframes(r)).toHaveLength(1);
    expect(oracle(r)[0]!.state).toBe("actif");
  });

  it("bloc dont le code est parti : la minuterie ne l'arrête pas", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    handshake(f);
    r.fire(LOAD_TIMEOUT_MS);
    expect(oracle(r)[0]!.state).toBe("actif");
    expect(iframes(r)[0]).toBe(f);
  });

  it("7 blocs → 6 cadres + Afficher", () => {
    const r = rig(Array.from({ length: MAX_LIVE + 1 }, (_, i) => ({ id: `c${i}`, content: code({ html: `<h1>B${i}</h1>` }) })));
    expect(iframes(r)).toHaveLength(MAX_LIVE);
    const b = button(r, `c${MAX_LIVE}`, "Afficher");
    expect(b).toBeTruthy();
    b.click();
    expect(iframes(r)).toHaveLength(MAX_LIVE);
    expect(iframes(r).some((f) => f.getAttribute("title") === `B${MAX_LIVE}`)).toBe(true);
  });
});

describe("écrire dessus : cadre au repos sous les canvas (OI69, T12, DA-8)", () => {
  it("repos : calque sous les canvas ; actif : au-dessus", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    const f = iframes(r)[0]!;
    expect(f.style.zIndex).toBe("-1");
    expect(f.style.pointerEvents).toBe("none");
    r.frames.activate("p1");
    expect(f.style.zIndex).toBe("");
    expect(f.style.pointerEvents).toBe("auto");
    r.frames.rest();
    expect(f.style.zIndex).toBe("-1");
    // la bande n'est jamais sous les canvas : ses boutons et la poignée restent atteignables
    expect(band(r, "p1").style.zIndex).not.toBe("-1");
  });

  it("live(id) : vrai pour un cadre monté au repos seulement", () => {
    const r = rig([
      { id: "p1", content: page("https://example.org/x") },
      { id: "c1", content: page("https://example.org/y", { card: true }) },
      { id: "i1", content: null },
    ]);
    expect(r.frames.live("p1")).toBe(true);
    expect(r.frames.live("c1")).toBe(false);
    expect(r.frames.live("i1")).toBe(false);
    expect(r.frames.live("inconnu")).toBe(false);
    r.frames.activate("p1");
    expect(r.frames.live("p1")).toBe(false);
    r.frames.rest();
    expect(r.frames.live("p1")).toBe(true);
    r.frames.hide();
    expect(r.frames.live("p1")).toBe(false);
  });

  it("onHoles : appelé quand l'ensemble des trous change, pas à chaque rendu", () => {
    const stage = document.createElement("div");
    document.body.append(stage);
    const index: WebIndex = { peek: () => ({ content: page("https://example.org/x"), trusted: true }), load: async () => null, onChange: () => () => {} };
    const onHoles = vi.fn();
    const frames = createWebFrames({
      stage, index, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), visible: () => [{ id: "p1", assetId: "a", assetName: "page-web.png", matrix: ID, w: 960, h: 540 }],
      selection: () => [], replace: async () => undefined, open: () => undefined, select: () => undefined, menu: () => undefined, edit: () => undefined,
      online: () => true, blocHostUrl: "http://localhost/bloc-hote.html", onHoles,
    });
    frames.sync();
    expect(onHoles).toHaveBeenCalledTimes(1);
    frames.sync();
    expect(onHoles).toHaveBeenCalledTimes(1);
    frames.activate("p1");
    expect(onHoles).toHaveBeenCalledTimes(2);
    frames.dispose();
    stage.remove();
  });
});

describe("corps du cadre : carte, avertissement, bande (OI69, correctifs du rendu)", () => {
  const rect = (el: HTMLElement): { w: number; h: number } => ({ w: parseFloat(el.style.minWidth), h: parseFloat(el.style.minHeight) });
  it("page reçue en carte : le corps montre titre, adresse et QR, avec « Afficher la page reçue »", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours", { title: "Les fractions" }), trusted: false }]);
    const b = body(r, "p1")!;
    expect(b).not.toBeNull();
    expect(b.querySelector(".rb-web-body-title")!.textContent).toBe("Les fractions");
    expect(b.querySelector(".rb-web-body-address")!.textContent).toBe("exemple.test/cours");
    expect(b.querySelector("svg.rb-web-qr")).not.toBeNull();
    expect(button(r, "p1", "Afficher la page reçue")).toBeTruthy();
  });
  it("avertissement en deux temps : texte et deux boutons dans le corps, jamais dans la bande, boutons ≥ 48 px", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours"), trusted: false }]);
    button(r, "p1", "Afficher la page reçue").click();
    expect(body(r, "p1")!.textContent).toContain(TRUST_STEPS.page.warn);
    expect(band(r, "p1").textContent).not.toContain(TRUST_STEPS.page.warn);
    for (const label of [TRUST_STEPS.page.yes, TRUST_STEPS.page.no]) {
      const x = button(r, "p1", label);
      expect(body(r, "p1")!.contains(x)).toBe(true);
      expect(band(r, "p1").contains(x)).toBe(false);
      expect(x.style.minHeight).toBe("var(--rb-btn-m)");
    }
    expect(band(r, "p1").querySelector(".rb-web-note")!.textContent).toBe("");
  });
  it("avertissement : les touchers du corps ne vont pas au tableau, comme ceux de la bande (« Oui » au doigt ne trace rien)", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours"), trusted: false }, { id: "c1", content: code(), trusted: false }]);
    button(r, "p1", TRUST_STEPS.page.ask).click();
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    const types = ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "contextmenu"];
    const reached: string[] = [];
    for (const type of types) r.stage.addEventListener(type, () => void reached.push(type));
    for (const [id, steps] of [["p1", TRUST_STEPS.page], ["c1", TRUST_STEPS.bloc]] as const) {
      for (const label of [steps.yes, steps.no]) for (const type of types) button(r, id, label).dispatchEvent(new Event(type, { bubbles: true }));
    }
    expect(reached).toEqual([]);
  });
  it("avertissement du bloc : même place, dans le corps", () => {
    const r = rig([{ id: "c1", content: { v: 1, type: "code", html: "", css: "", js: "", settings: [] }, trusted: false }]);
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    expect(body(r, "c1")!.textContent).toContain(TRUST_STEPS.bloc.warn);
    expect(body(r, "c1")!.contains(button(r, "c1", TRUST_STEPS.bloc.yes))).toBe(true);
    expect(band(r, "c1").textContent).not.toContain(TRUST_STEPS.bloc.warn);
  });
  it("petit cadre : le corps garde une taille lisible (au moins 280 × 200 px)", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours"), trusted: false }]);
    r.items[0]!.w = 80;
    r.items[0]!.h = 50;
    r.frames.sync();
    const m = rect(body(r, "p1")!);
    expect(m.w).toBeGreaterThanOrEqual(280);
    expect(m.h).toBeGreaterThanOrEqual(200);
  });
  it("site qui refuse : pas de corps (l'image de la carte reste visible, image de secours comprise) ; « Ouvrir dans le navigateur » garde son texte", () => {
    const r = rig([{ id: "p1", content: { v: 1, type: "page", url: "https://github.com/", title: "" } }]);
    expect(body(r, "p1")!.hidden).toBe(true);
    expect(button(r, "p1", "Ouvrir dans le navigateur").textContent).toContain("Ouvrir dans le navigateur");
    expect(band(r, "p1").querySelector(".rb-web-title")!.textContent).toBe("github.com");
  });
  it("page vivante : pas de corps", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    expect(body(r, "p1")!.hidden).toBe(true);
  });
  it("bande : chaque action montre un libellé, jamais une icône seule ; « Arrêter » a son mot ; cibles ≥ 48 px", () => {
    const r = rig([{ id: "c1", content: { v: 1, type: "code", html: "", css: "", js: "", settings: [] } }, { id: "p1", content: page("https://example.org/x") }]);
    for (const id of ["c1", "p1"]) {
      for (const x of band(r, id).querySelectorAll(".rb-web-actions button")) {
        expect((x.textContent ?? "").trim().length).toBeGreaterThan(1);
        expect((x as HTMLElement).style.minHeight).toBe("var(--rb-btn-m)");
      }
    }
    expect(button(r, "c1", "Arrêter").textContent).toBe("Arrêter");
  });
});

describe("bande, corps et clavier (OI69, relecture adversariale)", () => {
  /** Ordonnée posée par `translate(x, y)` (premier translate du style), en px. */
  const ty = (el: HTMLElement): number => {
    const m = /translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(el.style.transform);
    return m === null ? Number.NaN : parseFloat(m[2]!);
  };
  const bottom = (b: HTMLElement): number => ty(b) + parseFloat(b.style.height);
  const bloc = (): WebContent => ({ v: 1, type: "code", html: "", css: "", js: "", settings: [] });
  const small = (r: Rig): void => {
    r.items[0]!.h = 100;
    r.state.camera = { zoom: 1, tx: 30, ty: 10 };
    r.frames.sync();
  };
  it("haut de boîte à moins de 48 px et boîte plus basse que le corps : la bande passe sous le corps, jamais sur « Oui » (bloc : le corps apparaît à ce rendu même)", () => {
    const r = rig([{ id: "c1", content: bloc(), trusted: false }]);
    small(r);
    expect(body(r, "c1")!.hidden).toBe(true);
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    const b = body(r, "c1")!;
    expect(b.hidden).toBe(false);
    expect(ty(b)).toBe(10);
    expect(parseFloat(b.style.height)).toBe(220);
    expect(ty(band(r, "c1"))).toBeGreaterThanOrEqual(bottom(b));
  });
  it("page reçue, haut de boîte à moins de 48 px : la bande passe sous la carte, puis sous l'avertissement", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours"), trusted: false }]);
    small(r);
    expect(ty(band(r, "p1"))).toBeGreaterThanOrEqual(bottom(body(r, "p1")!));
    button(r, "p1", TRUST_STEPS.page.ask).click();
    expect(body(r, "p1")!.dataset["kind"]).toBe("warn");
    expect(ty(band(r, "p1"))).toBeGreaterThanOrEqual(bottom(body(r, "p1")!));
  });
  it("bloc non approuvé, haut de boîte à moins de 48 px : avant le premier toucher, la bande est déjà sous le futur corps (le second toucher d'un double toucher ne tombe jamais dans l'avertissement)", () => {
    const r = rig([{ id: "c1", content: bloc(), trusted: false }]);
    small(r);
    expect(body(r, "c1")!.hidden).toBe(true);
    const before = ty(band(r, "c1"));
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    const b = body(r, "c1")!;
    expect(b.hidden).toBe(false);
    expect(before).toBeGreaterThanOrEqual(bottom(b));
    expect(ty(band(r, "c1"))).toBe(before);
  });
  it("corps refermé (« Annuler ») : la bande reste sous la place du corps tant que le geste de confiance est proposé ; sans ce geste, elle passe au bas de la boîte", () => {
    const r = rig([{ id: "c1", content: bloc(), trusted: false }]);
    small(r);
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    button(r, "c1", TRUST_STEPS.bloc.no).click();
    expect(body(r, "c1")!.hidden).toBe(true);
    expect(ty(band(r, "c1"))).toBe(10 + 220);
    const t = rig([{ id: "c1", content: bloc() }]);
    small(t);
    expect(body(t, "c1")!.hidden).toBe(true);
    expect(ty(band(t, "c1"))).toBe(10 + 100);
  });
  it("« Oui » n'accorde rien sans un appui reçu après l'apparition du corps (relâcher ou clic seuls) ; un toucher entier, ou Entrée au clavier sur « Oui », accorde", () => {
    const r = rig([{ id: "c1", content: bloc(), trusted: false }, { id: "p1", content: page("https://exemple.test/cours"), trusted: false }]);
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    const yes = button(r, "c1", TRUST_STEPS.bloc.yes);
    yes.dispatchEvent(new Event("pointerup", { bubbles: true }));
    yes.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(r.calls.replace).toEqual([]);
    expect(body(r, "c1")!.dataset["kind"]).toBe("warn");
    press(yes);
    expect(r.calls.replace).toHaveLength(1);
    button(r, "p1", TRUST_STEPS.page.ask).click();
    const yp = button(r, "p1", TRUST_STEPS.page.yes);
    yp.focus();
    yp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    yp.click();
    expect(r.calls.replace).toHaveLength(2);
    expect(r.calls.replace[1]![2]).toBe("marquer");
  });
  it("« Oui » activé sans pointeur (detail nul : lecteur d'écran, clavier) accorde ; un clic de pointeur non armé, non", () => {
    const r = rig([{ id: "c1", content: bloc(), trusted: false }]);
    button(r, "c1", TRUST_STEPS.bloc.ask).click();
    const yes = button(r, "c1", TRUST_STEPS.bloc.yes);
    yes.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
    expect(r.calls.replace).toEqual([]);
    yes.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    expect(r.calls.replace).toHaveLength(1);
  });
  it("clavier : « Annuler » rend le focus au bouton de la bande qui ouvre la demande", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours"), trusted: false }, { id: "c1", content: bloc(), trusted: false }]);
    for (const [id, steps] of [["p1", TRUST_STEPS.page], ["c1", TRUST_STEPS.bloc]] as const) {
      button(r, id, steps.ask).click();
      button(r, id, steps.no).click();
      expect(document.activeElement).toBe(button(r, id, steps.ask));
    }
  });
  it("avertissement d'une page : l'adresse courte reste lisible sous l'avertissement (le titre, lui, vient de l'auteur du fichier)", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours", { title: "Ma banque" }), trusted: false }]);
    button(r, "p1", TRUST_STEPS.page.ask).click();
    const b = body(r, "p1")!;
    const warn = b.querySelector(".rb-web-body-warn")!;
    const addr = b.querySelector(".rb-web-body-address");
    expect(addr?.textContent).toBe("exemple.test/cours");
    expect(warn.compareDocumentPosition(addr!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(addr!.compareDocumentPosition(b.querySelector(".rb-web-body-buttons")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("clavier : à l'apparition de l'avertissement, le focus va à « Annuler » (le bouton touché a disparu) ; le texte est une alerte ; un rendu de plus ne déplace pas le focus", () => {
    const r = rig([{ id: "p1", content: page("https://exemple.test/cours"), trusted: false }, { id: "c1", content: bloc(), trusted: false }]);
    for (const [id, steps] of [["p1", TRUST_STEPS.page], ["c1", TRUST_STEPS.bloc]] as const) {
      const ask = button(r, id, steps.ask);
      ask.focus();
      ask.click();
      expect(document.activeElement).toBe(button(r, id, steps.no));
      expect(body(r, id)!.querySelector(".rb-web-body-warn")!.getAttribute("role")).toBe("alert");
      const yes = button(r, id, steps.yes);
      yes.focus();
      r.frames.sync();
      expect(document.activeElement).toBe(yes);
    }
  });
});

// OI82 (T7, D17-D21, DA-4, DA-5) : cadres d'activité. Patron écarté : l'actif unique d'OI69 (`activate`, `rest`,
// `outside`, branche `pendingFresh` de `render` mettent tous les autres cadres au repos). Une activité connue est en jeu
// par défaut, plusieurs ensemble ; seuls « Écrire dessus », la sélection (hors plein écran) et le masquage l'arrêtent.
const QUIZ_DATA = { v: 1 as const, type: "activite" as const, modele: "quiz" as const, version: 1, settings: [] };
const known = (titre = "Les planètes", codeOk = true): ActivityRef => ({ etat: "connue", modele: "quiz", version: 1, titre, data: QUIZ_DATA, code: codeOk });
/** Contenu d'une activité connue (DA-5) : bloc en mémoire, `html` vide, code des types, réglages. */
const actCode = (): WebContent => code({ html: "", js: "/* moteur et plateau */" });
const act = (id: string, ref: ActivityRef = known()): { id: string; content: WebContent; activity: ActivityRef } => ({ id, content: actCode(), activity: ref });
type ActRow = { id: string; active: boolean; activity?: boolean; known?: boolean; play?: boolean; full?: boolean };
const row = (r: Rig, id: string): ActRow => (oracle(r) as ActRow[]).find((x) => x.id === id)!;
const frameTitled = (r: Rig, t: string): HTMLIFrameElement => iframes(r).find((f) => f.getAttribute("title") === t)!;
const quit = (r: Rig): HTMLButtonElement | null => r.stage.querySelector(".rb-act-quit");
/** Aucun cadre fixe laissé au-dessus des barres (D21) : ni z-index du plein écran, ni élément fixe montré. */
const aboveBars = (r: Rig): HTMLElement[] =>
  [...r.stage.querySelectorAll<HTMLElement>("*")].filter((e) => e.style.zIndex === FULL_Z || (e.style.position === "fixed" && !e.hidden));
const FULL_ON = { rb: 1, type: "plein-ecran", oui: true };

describe("calque des cadres : activités (OI82, T7)", () => {
  it("bloc ordinaire : signaux ignorés", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const f = iframes(r)[0]!;
    const w = handshake(f);
    const before = document.activeElement;
    post(FULL_ON, w);
    post({ rb: 1, type: "geste", dx: 10, dy: 10, echelle: 1.5 }, w);
    post({ rb: 1, type: "rendre" }, w);
    expect(r.frames.fullscreen()).toBeNull();
    expect(r.calls.gesture).toEqual([]);
    expect(document.activeElement).toBe(before);
    expect(f.style.position).toBe("absolute");
    expect(aboveBars(r)).toEqual([]);
    expect(w.postMessage).toHaveBeenCalledTimes(1);
  });

  it("activité : signaux d'un autre cadre ou d'une autre fenêtre ignorés", () => {
    const r = rig([act("a1"), { id: "c1", content: code() }]);
    const wa = handshake(frameTitled(r, "Quiz · Les planètes"));
    const wc = handshake(frameTitled(r, "Jeu"));
    post(FULL_ON, wc);
    post(FULL_ON, { postMessage: vi.fn() });
    post(FULL_ON, window);
    post({ rb: 1, type: "geste", dx: 1, dy: 1, echelle: 1 }, wc);
    expect(r.frames.fullscreen()).toBeNull();
    expect(r.calls.gesture).toEqual([]);
    post(FULL_ON, wa);
    expect(r.frames.fullscreen()).toBe("a1");
  });

  it("play avant la poignée de main : faux, aucun message", () => {
    const r = rig([act("a1")]);
    const f = iframes(r)[0]!;
    const w = spyWin(f);
    expect(r.frames.play("a1")).toBe(false);
    expect(w.postMessage).not.toHaveBeenCalled();
    post(PRET, w);
    loaded(f);
    expect(w.postMessage).toHaveBeenCalledTimes(1);
    button(r, "a1", "Écrire dessus").click();
    expect(row(r, "a1").play).toBe(false);
    expect(r.frames.play("a1")).toBe(true);
    expect(w.postMessage.mock.calls[1]).toEqual([{ rb: 1, type: "main" }, "*"]);
    expect(row(r, "a1")).toMatchObject({ play: true, active: true });
    expect(r.frames.play("absent")).toBe(false);
  });

  it("play d'un bloc ordinaire : faux, aucune main donnée", () => {
    const r = rig([{ id: "c1", content: code() }]);
    const w = handshake(iframes(r)[0]!);
    expect(r.frames.play("c1")).toBe(false);
    expect(w.postMessage).toHaveBeenCalledTimes(1);
  });

  it("plein écran levé quand l'onglet est masqué", () => {
    const r = rig([act("a1")]);
    const w = handshake(iframes(r)[0]!);
    post(FULL_ON, w);
    expect(r.frames.fullscreen()).toBe("a1");
    expect(aboveBars(r).length).toBeGreaterThan(0);
    r.frames.hide();
    expect(r.frames.fullscreen()).toBeNull();
    expect(quit(r) === null || quit(r)!.hidden).toBe(true);
    expect(aboveBars(r)).toEqual([]);
    r.frames.show();
    expect(r.frames.fullscreen()).toBeNull();
    expect(aboveBars(r)).toEqual([]);
    expect(quit(r) === null || quit(r)!.hidden).toBe(true);
  });

  it("plein écran : cadre au-dessus des barres, bande cachée, « Quitter le plein écran » hors du cadre", () => {
    const r = rig([act("a1")]);
    const f = iframes(r)[0]!;
    const w = handshake(f);
    post(FULL_ON, w);
    expect(r.frames.fullscreen()).toBe("a1");
    expect(f.style.position).toBe("fixed");
    expect(f.style.zIndex).toBe(FULL_Z);
    expect(f.style.pointerEvents).toBe("auto");
    expect(band(r, "a1").hidden).toBe(true);
    expect(row(r, "a1").full).toBe(true);
    const q = quit(r)!;
    expect(q.hidden).toBe(false);
    expect(q.getAttribute("aria-label")).toBe(FULL_QUIT_LABEL);
    expect(q.textContent).toContain(FULL_QUIT_LABEL);
    expect(f.contains(q)).toBe(false);
    expect(Number(q.style.zIndex)).toBeGreaterThan(Number(FULL_Z));
    expect(q.style.minHeight).toBe("var(--rb-btn-m)");
    expect(w.postMessage).toHaveBeenLastCalledWith({ rb: 1, type: "plein-ecran", oui: true }, "*");
    press(q);
    expect(r.frames.fullscreen()).toBeNull();
    expect(f.style.position).toBe("absolute");
    expect(aboveBars(r)).toEqual([]);
    expect(band(r, "a1").hidden).toBe(false);
    expect(q.hidden).toBe(true);
    expect(row(r, "a1")).toMatchObject({ full: false, play: true, active: true });
    expect(w.postMessage).toHaveBeenLastCalledWith({ rb: 1, type: "plein-ecran", oui: false }, "*");
  });

  it("plein écran : un seul cadre à la fois, oui:false du jeu rend la page", () => {
    const r = rig([act("a1"), act("a2", known("Les fleuves"))]);
    const w1 = handshake(frameTitled(r, "Quiz · Les planètes"));
    const w2 = handshake(frameTitled(r, "Quiz · Les fleuves"));
    post(FULL_ON, w1);
    post(FULL_ON, w2);
    expect(r.frames.fullscreen()).toBe("a2");
    expect(frameTitled(r, "Quiz · Les planètes").style.zIndex).not.toBe(FULL_Z);
    post({ rb: 1, type: "plein-ecran", oui: false }, w2);
    expect(r.frames.fullscreen()).toBeNull();
    expect(aboveBars(r)).toEqual([]);
  });

  it("Échap sur le tableau : plein écran levé, focus au tableau", () => {
    const r = rig([act("a1")]);
    const w = handshake(iframes(r)[0]!);
    post(FULL_ON, w);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(r.frames.fullscreen()).toBeNull();
    expect(document.activeElement).toBe(r.stage);
    expect(aboveBars(r)).toEqual([]);
    expect(row(r, "a1")).toMatchObject({ play: true, active: true });
  });

  it("changement de page : plein écran levé", () => {
    const r = rig([act("a1")]);
    post(FULL_ON, handshake(iframes(r)[0]!));
    r.items.splice(0);
    r.state.page = "pg2";
    r.frames.sync();
    expect(r.frames.fullscreen()).toBeNull();
    expect(aboveBars(r)).toEqual([]);
  });

  it("deux activités en jeu ensemble", () => {
    const r = rig([act("a1"), act("a2", known("Les fleuves"))]);
    expect(iframes(r)).toHaveLength(2);
    for (const f of iframes(r)) {
      expect(f.style.pointerEvents).toBe("auto");
      expect(f.style.zIndex).toBe("");
    }
    expect([row(r, "a1").active, row(r, "a2").active]).toEqual([true, true]);
    r.frames.activate("a2");
    expect([row(r, "a1").active, row(r, "a2").active]).toEqual([true, true]);
    expect([r.frames.live("a1"), r.frames.live("a2")]).toEqual([false, false]);
  });

  it("toucher hors du calque : activités toujours en jeu", () => {
    const r = rig([act("a1"), { id: "p1", content: page("https://example.org/x") }]);
    const fa = frameTitled(r, "Quiz · Les planètes");
    expect(fa.style.pointerEvents).toBe("auto");
    button(r, "p1", "Utiliser la page").click();
    expect(row(r, "p1").active).toBe(true);
    expect(row(r, "a1").active).toBe(true);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(row(r, "p1").active).toBe(false);
    expect(row(r, "a1")).toMatchObject({ active: true, play: true });
    r.frames.rest();
    expect(fa.style.pointerEvents).toBe("auto");
    expect(fa.style.zIndex).toBe("");
    expect(r.frames.live("a1")).toBe(false);
  });

  it("cadre posé à côté : l'activité reste en jeu", () => {
    const r = rig([act("a1")]);
    r.entries.set("a-p2", { content: page("https://example.org/y"), trusted: true });
    r.items.push({ id: "p2", assetId: "a-p2", assetName: "page-web.png", matrix: ID, w: 960, h: 540 });
    r.frames.sync();
    expect(row(r, "p2").active).toBe(true);
    expect(row(r, "a1").active).toBe(true);
    expect(frameTitled(r, "Quiz · Les planètes").style.pointerEvents).toBe("auto");
  });

  it("Écrire dessus : hors jeu, Jouer : en jeu", () => {
    const r = rig([act("a1")]);
    const f = iframes(r)[0]!;
    expect(f.style.pointerEvents).toBe("auto");
    expect(r.frames.live("a1")).toBe(false);
    button(r, "a1", "Écrire dessus").click();
    expect(f.style.pointerEvents).toBe("none");
    expect(f.style.zIndex).toBe("-1");
    expect(r.frames.live("a1")).toBe(true);
    expect(row(r, "a1")).toMatchObject({ play: false, active: false });
    expect(button(r, "a1", "Écrire dessus")).toBeUndefined();
    button(r, "a1", "Jouer").click();
    expect(iframes(r)).toEqual([f]);
    expect(f.style.pointerEvents).toBe("auto");
    expect(f.style.zIndex).toBe("");
    expect(row(r, "a1")).toMatchObject({ play: true, active: true });
  });

  it("inconnue : aucun cadre, note de version", () => {
    const r = rig([act("a1", { etat: "inconnue", modele: "dessin", version: 4 })]);
    expect(iframes(r)).toHaveLength(0);
    expect(r.stage.querySelector("[src]")).toBeNull();
    expect(band(r, "a1").getAttribute("aria-label")).toBe("Activité");
    expect(band(r, "a1").querySelector(".rb-web-note")!.textContent).toBe(ACTIVITY_NOTE_NEWER);
    expect(button(r, "a1", "Jouer")).toBeUndefined();
    expect(button(r, "a1", "Écrire dessus")).toBeUndefined();
    expect(r.frames.play("a1")).toBe(false);
    expect(row(r, "a1")).toMatchObject({ activity: true, known: false });
  });

  it("code manquant : note ACTIVITY_NOTE_NO_CODE", () => {
    const r = rig([act("a1", known("Les planètes", false))]);
    expect(iframes(r)).toHaveLength(0);
    expect(band(r, "a1").querySelector(".rb-web-note")!.textContent).toBe(ACTIVITY_NOTE_NO_CODE);
    expect(r.frames.play("a1")).toBe(false);
    expect(row(r, "a1")).toMatchObject({ activity: true, known: true });
  });

  it("geste : gesture appelé aux coordonnées de la scène", () => {
    const r = rig([act("a1")]);
    r.items[0]!.matrix = [1, 0, 0, 1, 100, 50];
    r.state.camera = { zoom: 2, tx: 10, ty: 20 };
    r.frames.sync();
    const w = handshake(iframes(r)[0]!);
    post({ rb: 1, type: "geste", dx: 12, dy: -8, echelle: 1.25 }, w);
    // Milieu de la boîte : monde (580, 320) → scène (2·580 + 10, 2·320 + 20).
    expect(r.calls.gesture).toEqual([[12, -8, 1.25, 1170, 660]]);
    post({ rb: 1, type: "geste", dx: 900, dy: 0, echelle: 1 }, w);
    expect(r.calls.gesture).toHaveLength(1);
  });

  it("rendre : focus au tableau, l'activité reste choisie et en jeu", () => {
    const r = rig([act("a1")]);
    r.state.selection = ["a1"];
    r.frames.sync();
    const f = iframes(r)[0]!;
    const w = handshake(f);
    expect(r.frames.play("a1")).toBe(true);
    expect(document.activeElement).toBe(f);
    post({ rb: 1, type: "rendre" }, w);
    expect(document.activeElement).toBe(r.stage);
    expect(r.state.selection).toEqual(["a1"]);
    expect(row(r, "a1").play).toBe(true);
    expect(iframes(r)).toEqual([f]);
    r.state.selection = [];
    r.frames.sync();
    expect(f.style.pointerEvents).toBe("auto");
    expect(row(r, "a1")).toMatchObject({ active: true, play: true });
  });

  it("rendre d'une activité jouée au doigt : elle devient choisie, toujours en jeu", () => {
    const r = rig([act("a1")]);
    const w = handshake(iframes(r)[0]!);
    post({ rb: 1, type: "rendre" }, w);
    expect(r.calls.select).toEqual(["a1"]);
    expect(document.activeElement).toBe(r.stage);
    expect(row(r, "a1").play).toBe(true);
  });

  it("bande d'activité : « Activité », titre « Quiz · <titre> », Écrire dessus, cibles ≥ 48 px, hors du cadre", () => {
    const r = rig([act("a1")]);
    const b = band(r, "a1");
    const f = iframes(r)[0]!;
    expect(b.getAttribute("aria-label")).toBe("Activité");
    expect(b.querySelector(".rb-web-title")!.textContent).toBe("Quiz · Les planètes");
    expect(f.getAttribute("title")).toBe("Quiz · Les planètes");
    expect(button(r, "a1", "Écrire dessus")).toBeDefined();
    expect(button(r, "a1", "Utiliser le bloc")).toBeUndefined();
    expect(button(r, "a1", "Arrêter")).toBeUndefined();
    for (const x of b.querySelectorAll("button")) expect(x.style.minHeight).toBe("var(--rb-btn-m)");
    expect(f.contains(b)).toBe(false);
    expect(b.contains(f)).toBe(false);
  });

  it("activité choisie : cadre visible inerte ; en plein écran, jouable", () => {
    const r = rig([act("a1")]);
    r.state.selection = ["a1"];
    r.frames.sync();
    const f = iframes(r)[0]!;
    expect(f.style.pointerEvents).toBe("none");
    expect(row(r, "a1")).toMatchObject({ play: true, active: false });
    post(FULL_ON, handshake(f));
    expect(f.style.pointerEvents).toBe("auto");
    expect(row(r, "a1")).toMatchObject({ active: true, full: true });
  });

  it("7 activités → 6 cadres en jeu + Afficher (MAX_LIVE commun)", () => {
    const ids = Array.from({ length: 7 }, (_, i) => `a${i}`);
    const r = rig(ids.map((id) => act(id, known(`Titre ${id}`))));
    expect(iframes(r)).toHaveLength(MAX_LIVE);
    expect(ids.filter((id) => button(r, id, "Afficher") !== undefined)).toHaveLength(1);
  });
});

// OI82 (T16a) : la scène est un contexte d'empilement isolé (`.rb-stage { isolation: isolate }`) plus bas que les îlots
// (`.rb-islands { z-index: 2 }`) : le z-index du cadre plein écran et du bouton de sortie ne pouvait pas dépasser les barres,
// et un vrai toucher sur « Quitter le plein écran » tombait sur l'îlot du haut. La scène se marque donc tant qu'une
// activité est en plein écran (`data-act-full`), et le style la monte au-dessus des barres.
describe("calque des cadres : plein écran au-dessus des barres (OI82, T16a)", () => {
  it("la scène porte data-act-full tant qu'une activité est en plein écran", () => {
    const r = rig([act("a1")]);
    const w = handshake(frameTitled(r, "Quiz · Les planètes"));
    expect(r.stage.hasAttribute("data-act-full")).toBe(false);
    post(FULL_ON, w);
    expect(r.frames.fullscreen()).toBe("a1");
    expect(r.stage.hasAttribute("data-act-full")).toBe(true);
    quit(r)!.click();
    expect(r.frames.fullscreen()).toBeNull();
    expect(r.stage.hasAttribute("data-act-full")).toBe(false);
  });
});

describe("barre de l'activité sous le cadre (T20, constat 7)", () => {
  // La barre d'outils de sélection (OI61) se pose au-dessus de la sélection : la barre de l'activité passe dessous.
  it("activité loin du haut d'écran : barre sous la boîte, jamais au-dessus", () => {
    const r = rig([act("a1")]);
    r.state.camera = { zoom: 1, tx: 0, ty: 300 };
    r.frames.sync();
    expect(band(r, "a1").style.transform).not.toContain("translateY(-100%)");
    expect(band(r, "a1").style.transform).toMatch(/^translate\(0px, 8\d\dpx\)$/);
  });
});

describe("sites autorisés (OJ41, T14 d'OI69)", () => {
  it("site hors liste → carte, aucun src, message dit en mots de tous les jours", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }], ["wordwall.net"]);
    expect(iframes(r)).toHaveLength(0);
    expect(oracle(r)[0]!.state).toBe("carte");
    expect(r.stage.textContent).toContain("Site non autorisé dans les Réglages");
  });
  it("liste vide → tout permis", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }], []);
    expect(iframes(r)).toHaveLength(1);
  });
  it("hôte listé et sous-domaine → page affichée", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }, { id: "p2", content: page("https://a.wordwall.net/y") }], ["example.org", "wordwall.net"]);
    expect(iframes(r)).toHaveLength(2);
  });
  it("la liste change : la page se charge, puis se retire, sans nouvelle pose", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }], ["wordwall.net"]);
    expect(iframes(r)).toHaveLength(0);
    r.state.sites = [];
    r.frames.sync();
    expect(iframes(r)).toHaveLength(1);
    r.state.sites = ["wordwall.net"];
    r.frames.sync();
    expect(iframes(r)).toHaveLength(0);
  });
  it("site hors liste : « Afficher la page » et « Utiliser la page » ne sont pas proposés", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }], ["wordwall.net"]);
    const labels = [...band(r, "p1").querySelectorAll("button")].map((b) => b.textContent);
    expect(labels).not.toContain("Utiliser la page");
    expect(labels).not.toContain("Afficher la carte");
  });
});

describe("OR90 (W2-11) : appui long sur un cadre retiré", () => {
  it("le menu ne part pas", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x", { title: "Mon titre" }) }]);
    button(r, "p1", "Mon titre").dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    r.items.length = 0;
    r.frames.sync();
    r.fire(500);
    expect(r.calls.menu).toEqual([]);
  });
});
