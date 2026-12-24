import { describe, expect, it, vi } from "vitest";
import { CoreLostError } from "../core/panic";
import { CORE_LOST_NOTICE, CORE_PANIC_NOTICE, installCrashNotice, UNEXPECTED_ERROR_NOTICE, type CrashTarget } from "./crash-notice";

function setup(grave: () => Promise<unknown> = async () => undefined) {
  const on = new Map<string, (e: { error?: unknown; reason?: unknown }) => void>();
  const show = { grave: vi.fn(grave), notice: vi.fn() };
  installCrashNotice({ addEventListener: (t: string, cb: (e: object) => void) => void on.set(t, cb) } as CrashTarget, show);
  return { show, error: (error: unknown) => on.get("error")!({ error }), reject: (reason: unknown) => on.get("unhandledrejection")!({ reason }) };
}

describe("filet des erreurs après démarrage (OS4, X1-4)", () => {
  it("panique du cœur, puis les erreurs d'emprunt qui la suivent : une seule boîte", () => {
    const s = setup();
    s.error(new WebAssembly.RuntimeError("unreachable"));
    s.error(new Error("recursive use of an object detected which would lead to unsafe aliasing in rust"));
    s.reject(new TypeError("suite"));
    expect(s.show.grave.mock.calls).toEqual([[CORE_PANIC_NOTICE]]);
    expect(s.show.notice).not.toHaveBeenCalled();
  });
  it("document illisible après la panique : la boîte ne propose pas de l'enregistrer", () => {
    const s = setup();
    s.error(new CoreLostError(new WebAssembly.RuntimeError("unreachable")));
    expect(s.show.grave.mock.calls).toEqual([[CORE_LOST_NOTICE]]);
    expect(CORE_LOST_NOTICE).not.toMatch(/Enregistrer sous/);
    s.error(new WebAssembly.RuntimeError("unreachable"));
    expect(s.show.grave).toHaveBeenCalledTimes(1);
    const after = setup();
    after.error(new WebAssembly.RuntimeError("unreachable"));
    after.error(new CoreLostError(null));
    expect(after.show.grave.mock.calls).toEqual([[CORE_PANIC_NOTICE], [CORE_LOST_NOTICE]]);
  });
  it("autre erreur ou promesse rejetée : un avis, une fois ; une panique ensuite est encore dite", () => {
    const s = setup();
    s.reject(new TypeError("x"));
    s.error(new TypeError("y"));
    expect(s.show.notice.mock.calls).toEqual([[UNEXPECTED_ERROR_NOTICE]]);
    s.error(new WebAssembly.RuntimeError("unreachable"));
    expect(s.show.grave).toHaveBeenCalledTimes(1);
  });
  it("bruit du navigateur (ResizeObserver, script tiers, lecture interrompue) : rien", () => {
    const s = setup();
    s.error(undefined);
    s.error(null);
    s.reject("texte");
    s.reject(new DOMException("play() interrompu", "AbortError"));
    expect(s.show.notice).not.toHaveBeenCalled();
    expect(s.show.grave).not.toHaveBeenCalled();
  });
  it("boîte en échec : l'avis non modal prend le relais", async () => {
    const s = setup(async () => { throw new Error("boîte indisponible"); });
    s.error(new WebAssembly.RuntimeError("unreachable"));
    await Promise.resolve();
    await Promise.resolve();
    expect(s.show.notice).toHaveBeenCalledWith(CORE_PANIC_NOTICE);
  });
});
