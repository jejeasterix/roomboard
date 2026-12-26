// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountAnnotationNotice } from "./app/annotation-page";
import { createFingerNotice, FINGER_NOTICE, startAnnotateWindow } from "./annotate-start";
import type { KeyLike } from "./engine/input/keys";
import type { TauriIpc } from "./platform/host-tauri";
import { ANNOTATION_EVENTS } from "./platform/annotation-port";
import { realCore } from "./test-support/real-core";

const CSS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "ui/rb.css"), "utf8");
const rule = (sel: string): string => {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${esc}\\s*\\{([^}]*)\\}`, "m").exec(CSS)?.[1] ?? "";
};

async function start() {
  document.body.innerHTML = '<div id="app"></div>';
  const listeners = new Map<string, (e: { payload: unknown }) => void>();
  const ipc = {
    emitTo: vi.fn(async () => undefined),
    listen: vi.fn(async (event: string, cb: (e: { payload: unknown }) => void) => {
      listeners.set(event, cb);
      return () => undefined;
    }),
    invoke: vi.fn(async () => null),
  } as unknown as TauriIpc;
  await startAnnotateWindow(realCore, ipc, (e) => e as unknown as KeyLike);
  return {
    text: (): string => document.querySelector("[role=alert]")?.textContent ?? "",
    fail: (): boolean => window.dispatchEvent(new ErrorEvent("error", { error: new Error("x") })),
    receive: (): void => listeners.get(ANNOTATION_EVENTS.document)!({ payload: { base64: "AAAA" } }),
  };
}

describe("fenêtre d'annotation : avis d'erreur (reste d'OS4)", () => {
  afterEach(() => vi.useRealTimers());
  it("erreur non rattrapée : un avis dans la fenêtre, qui ne prend aucun appui ; panique du cœur : dite aussi", async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const ipc = {
      emitTo: vi.fn(async () => undefined),
      listen: vi.fn(async () => () => undefined),
      invoke: vi.fn(async () => null),
    } as unknown as TauriIpc;
    await startAnnotateWindow(realCore, ipc, (e) => e as unknown as KeyLike);
    expect(document.querySelector("[role=alert]")?.textContent ?? "").toBe("");
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("x") }));
    expect(document.querySelector("[role=alert]")?.textContent).toMatch(/erreur est survenue pendant l'annotation/);
    window.dispatchEvent(new ErrorEvent("error", { error: new WebAssembly.RuntimeError("unreachable") }));
    await Promise.resolve();
    expect(document.querySelector("[role=alert]")?.textContent).toMatch(/erreur grave.*relancez RoomBoard/);
  });
  it("l'avis ne prend aucun appui et porte la couleur de texte d'erreur", () => {
    expect(rule(".rb-annot-notice")).toMatch(/pointer-events:\s*none/);
    expect(rule(".rb-annot-notice")).toMatch(/color:\s*var\(--rf-danger-text\)/);
  });
  it("l'avis ordinaire s'efface après 8 s", async () => {
    const t = await start();
    vi.useFakeTimers();
    t.fail();
    vi.advanceTimersByTime(7999);
    expect(t.text()).toMatch(/erreur est survenue/);
    vi.advanceTimersByTime(1);
    expect(t.text()).toBe("");
  });
  it("chaque document reçu réarme l'avis ordinaire", async () => {
    const t = await start();
    vi.useFakeTimers();
    t.fail();
    vi.advanceTimersByTime(8000);
    t.fail();
    expect(t.text()).toBe("");
    t.receive();
    t.fail();
    expect(t.text()).toMatch(/erreur est survenue/);
  });
});

describe("OT73 : avis du doigt dans l'annotation", () => {
  it("une seule fois, jamais en mode Souris ; « Écrire au doigt » change le réglage et ferme l'avis", () => {
    document.body.innerHTML = "";
    let writing = false;
    const draw = vi.fn();
    const told = createFingerNotice(mountAnnotationNotice(document), () => writing, draw);
    const el = document.querySelector(".rb-annot-notice")!;
    told();
    expect(el.textContent).toBe("");
    writing = true;
    told();
    expect(el.textContent).toContain(FINGER_NOTICE);
    expect(el.getAttribute("role")).toBe("status");
    el.querySelector("button")!.click();
    expect(draw).toHaveBeenCalledTimes(1);
    expect(el.textContent).toBe("");
    told();
    expect(el.textContent).toBe("");
  });
});
