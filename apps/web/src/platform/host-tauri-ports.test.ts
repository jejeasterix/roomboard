import { describe, expect, it, vi } from "vitest";

const fs = {
  readFile: vi.fn(async () => new Uint8Array()),
  writeFile: vi.fn(async () => undefined),
  readDir: vi.fn(async () => [{ name: "a.rbitem", isDirectory: false, isFile: true, isSymlink: false }]),
  mkdir: vi.fn(async () => undefined),
  remove: vi.fn(async () => undefined),
  exists: vi.fn(async () => true),
};
const dialog = { open: vi.fn(async () => "/x/Partage"), save: vi.fn(), ask: vi.fn(), message: vi.fn() };
const invoke = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@tauri-apps/plugin-fs", () => fs);
vi.mock("@tauri-apps/plugin-dialog", () => dialog);
vi.mock("@tauri-apps/api/path", () => ({ documentDir: vi.fn(async () => "/home/u/Documents") }));
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ onCloseRequested: vi.fn(async () => () => undefined), setTitle: vi.fn(async () => undefined) }) }));
vi.mock("@tauri-apps/api/core", () => ({ invoke, convertFileSrc: (p: string) => p, Channel: class {} }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => undefined) }));

describe("C4 : ports de dossiers de la coque", () => {
  it("C4 : dirFs relaie readDir, mkdir, remove au plugin-fs, sans exists (C5, moindre privilège)", async () => {
    const { loadTauriPorts } = await import("./host-tauri");
    const p = await loadTauriPorts();
    expect(await p.dirFs.readDir("/r")).toEqual([{ name: "a.rbitem", isDirectory: false }]);
    await p.dirFs.mkdir("/r/A", { recursive: true });
    await p.dirFs.remove("/r/A", { recursive: true });
    expect("exists" in p.dirFs).toBe(false);
    expect(fs.exists).not.toHaveBeenCalled();
    expect(fs.mkdir).toHaveBeenCalledWith("/r/A", { recursive: true });
    expect(fs.remove).toHaveBeenCalledWith("/r/A", { recursive: true });
  });

  it("OS9 : toute écriture passe par save_document, jamais par plugin-fs", async () => {
    const { loadTauriPorts } = await import("./host-tauri");
    const p = await loadTauriPorts();
    const data = new Uint8Array([1]);
    await p.fs.writeFile("/x/Leçon.pdf", data);
    expect(invoke).toHaveBeenCalledWith("save_document", data, { headers: { "x-roomboard-path": encodeURIComponent("/x/Leçon.pdf") } });
    expect(fs.writeFile).not.toHaveBeenCalled();
  });

  it("C4 : documentDir et boîte de dossier (directory: true, recursive: true)", async () => {
    const { loadTauriPorts } = await import("./host-tauri");
    const p = await loadTauriPorts();
    expect(await p.documentDir()).toBe("/home/u/Documents");
    expect(await p.pickFolder("/x/Ancien")).toBe("/x/Partage");
    expect(dialog.open).toHaveBeenLastCalledWith(expect.objectContaining({ directory: true, recursive: true, multiple: false, defaultPath: "/x/Ancien" }));
  });
});
