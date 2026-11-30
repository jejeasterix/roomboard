// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Matrix } from "../core/api";
import type { WebContent } from "../web/web-file";
import type { WebEntry, WebIndex } from "../web/web-index";
import { cssMatrix } from "./text-editor";
import { blocHostUrlFor, createWebFrames, LOAD_TIMEOUT_MS, MAX_LIVE, type WebFrames, type WebFramesDeps } from "./web-frames";

const ID: Matrix = [1, 0, 0, 1, 0, 0];
const page = (url: string, extra: Partial<{ title: string; card: true }> = {}): WebContent => ({ v: 1, type: "page", url, title: extra.title ?? "Ma page", ...(extra.card === true ? { card: true as const } : {}) });

interface Rig {
  readonly stage: HTMLElement;
  readonly deps: WebFramesDeps;
  readonly frames: WebFrames;
  readonly entries: Map<string, WebEntry | null>;
  readonly items: { id: string; assetId: string; assetName: string; matrix: Matrix; w: number; h: number }[];
  readonly state: { page: string; selection: string[]; online: boolean; camera: { zoom: number; tx: number; ty: number } };
  readonly calls: { replace: unknown[][]; open: string[]; select: string[]; menu: unknown[][]; edit: string[]; move: unknown[][] };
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

function rig(pages: readonly { id: string; content: WebContent | null; trusted?: boolean }[]): Rig {
  const stage = document.createElement("div");
  stage.id = "stage";
  document.body.append(stage);
  const entries = new Map<string, WebEntry | null>();
  const items: Rig["items"] = [];
  for (const p of pages) {
    entries.set(`a-${p.id}`, p.content === null ? null : { content: p.content, trusted: p.trusted ?? true });
    items.push({ id: p.id, assetId: `a-${p.id}`, assetName: p.content === null ? "photo.png" : "page-web.png", matrix: ID, w: 960, h: 540 });
  }
  const state = { page: "pg1", selection: [] as string[], online: true, camera: { zoom: 1, tx: 0, ty: 0 } };
  const calls: Rig["calls"] = { replace: [], open: [], select: [], menu: [], edit: [], move: [] };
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
    online: () => state.online,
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
const button = (r: Rig, id: string, label: string): HTMLButtonElement =>
  [...band(r, id).querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === label || b.textContent === label)! as HTMLButtonElement;
const loaded = (f: HTMLIFrameElement): void => void f.dispatchEvent(new Event("load"));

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
    expect(r.stage.innerHTML).not.toContain("example.org");
    expect(oracle(r)[0]!.state).toBe("carte");
  });

  it("Afficher la page → replace marquer", () => {
    const c = page("https://example.org/x");
    const r = rig([{ id: "p1", content: c, trusted: false }]);
    button(r, "p1", "Afficher la page").click();
    expect(r.calls.replace).toEqual([["p1", c, "marquer"]]);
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

  it("sélection → visibility hidden, même élément (pas de rechargement)", () => {
    const r = rig([{ id: "p1", content: page("https://example.org/x") }]);
    const f = iframes(r)[0]!;
    r.state.selection = ["p1"];
    r.frames.sync();
    expect(iframes(r)[0]).toBe(f);
    expect(f.style.visibility).toBe("hidden");
    expect(oracle(r)[0]!.state).toBe("masque");
    r.state.selection = [];
    r.frames.sync();
    expect(iframes(r)[0]).toBe(f);
    expect(f.style.visibility).not.toBe("hidden");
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
});
