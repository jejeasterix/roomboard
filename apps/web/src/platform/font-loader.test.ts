import { afterEach, describe, expect, it, vi } from "vitest";
import { createFontLoader, type LoadableFace } from "./font-loader";

interface Made extends LoadableFace { readonly family: string; readonly url: string; readonly d: { readonly weight: string; readonly style: string }; ok(): void; ko(e: unknown): void }
function fakeEnv(installed: readonly string[] = []) {
  const made: Made[] = [];
  const added: Made[] = [];
  const env = {
    set: { add: (f: Made) => { added.push(f); } },
    face: (family: string, url: string, d: { readonly weight: string; readonly style: string }): Made => {
      let ok!: () => void;
      let ko!: (e: unknown) => void;
      const p = new Promise<void>((a, b) => { ok = a; ko = b; });
      const f: Made = { family, url, d, load: () => p, ok: () => ok(), ko: (e) => ko(e) };
      made.push(f);
      return f;
    },
    base: "http://h/fonts/",
    installed: (f: string) => installed.includes(f),
  };
  return { env, made, added };
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const face = (family: string, bold = false, italic = false) => ({ family, bold, italic });

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("chargeur de faces (OH1, D11, D12, DA2)", () => {
  it("rien au démarrage : aucune face, époque 0", () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    expect([made.length, l.epoch()]).toEqual([0, 0]);
  });
  it("première demande de Calibri : une FontFace Carlito 400 normal à l'adresse de base ; redemandes (casse, Carlito) : aucune de plus", async () => {
    const { env, made, added } = fakeEnv();
    const l = createFontLoader(env);
    const ready = vi.fn();
    l.onReady(ready);
    l.want(face("Calibri"));
    l.want(face("Calibri"));
    l.want(face(" calibri "));
    l.want(face("Carlito"));
    expect(made.map((m) => [m.family, m.url, m.d])).toEqual([["Carlito", "http://h/fonts/carlito/Carlito-Regular.ttf", { weight: "400", style: "normal" }]]);
    made[0]!.ok();
    await flush();
    expect([added.length, l.epoch(), ready.mock.calls.length]).toEqual([1, 1, 1]);
  });
  it("gras italique : 700 italic ; Comic Sans MS italique → Comic Relief droite, une seule face pour les deux styles (H1-8)", () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    l.want(face("Times New Roman", true, true));
    l.want(face("Comic Sans MS", false, true));
    l.want(face("Comic Sans MS", false, false));
    expect(made.map((m) => [m.url, m.d])).toEqual([
      ["http://h/fonts/liberation/LiberationSerif-BoldItalic.ttf", { weight: "700", style: "italic" }],
      ["http://h/fonts/comic-relief/ComicRelief-Regular.ttf", { weight: "400", style: "normal" }],
    ]);
  });
  it("famille installée (ou son équivalent livré installé) : aucun chargement ; available = installée ou livrée (D12)", () => {
    const { env, made } = fakeEnv(["Calibri", "Liberation Sans"]);
    const l = createFontLoader(env);
    l.want(face("Calibri"));
    l.want(face("Arial"));
    expect(made).toHaveLength(0);
    expect([l.available("Calibri"), l.available("Carlito"), l.available("Comic Relief"), l.available("Verdana")]).toEqual([true, true, true, false]);
  });
  it("famille sans face livrée, vide ou générique : rien (Review Focus 1)", () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    for (const f of ["Verdana", "Arial Narrow", "", "   ", "sans-serif", "Myriad Pro"]) l.want(face(f));
    expect(made).toHaveLength(0);
  });
  it("face en échec : aucune nouvelle tentative, époque inchangée, aucun abonné prévenu, un avertissement (Review Focus 3)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { env, made, added } = fakeEnv();
    const l = createFontLoader(env);
    const ready = vi.fn();
    l.onReady(ready);
    l.want(face("Calibri"));
    made[0]!.ko(new Error("404"));
    await flush();
    l.want(face("Calibri"));
    expect([made.length, added.length, l.epoch(), ready.mock.calls.length, warn.mock.calls.length]).toEqual([1, 0, 0, 0, 1]);
  });
  it("load d'une face en échec : se résout sans rejeter, époque toujours 0", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    const p = l.load([face("Calibri")], 2000);
    made[0]!.ko(new Error("404"));
    await expect(p).resolves.toBeUndefined();
    expect(l.epoch()).toBe(0);
  });
  it("load : résolue quand toutes les faces demandées sont prêtes ; aucune face à charger : résolue tout de suite", async () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    await l.load([face("Verdana")], 2000);
    let done = false;
    const p = l.load([face("Calibri"), face("Comic Sans MS", true)], 2000).then(() => { done = true; });
    made[0]!.ok();
    await flush();
    expect(done).toBe(false);
    made[1]!.ok();
    await p;
    expect([done, l.epoch()]).toEqual([true, 2]);
  });
  it("load : attente bornée à ms quand la face n'arrive jamais (D14)", async () => {
    vi.useFakeTimers();
    const { env } = fakeEnv();
    const l = createFontLoader(env);
    let done = false;
    void l.load([face("Calibri")], 2000).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(1999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });
  it("onReady : le désabonnement rendu arrête les appels", async () => {
    const { env, made } = fakeEnv();
    const l = createFontLoader(env);
    const ready = vi.fn();
    const stop = l.onReady(ready);
    stop();
    l.want(face("Cambria"));
    made[0]!.ok();
    await flush();
    expect([ready.mock.calls.length, l.epoch()]).toEqual([0, 1]);
  });
});
