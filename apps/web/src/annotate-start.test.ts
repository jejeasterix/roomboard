// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { startAnnotateWindow } from "./annotate-start";
import type { KeyLike } from "./engine/input/keys";
import type { TauriIpc } from "./platform/host-tauri";
import { realCore } from "./test-support/real-core";

describe("fenêtre d'annotation : avis d'erreur (reste d'OS4)", () => {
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
});
