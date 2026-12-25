import { describe, expect, it, vi } from "vitest";
import type { TauriIpc } from "./host-tauri";
import { createRecentFiles, recentAwayMessage, recentGoneMessage } from "./recent-files";

function setup(refuse?: string) {
  const readFile = vi.fn(async () => new Uint8Array([1]));
  const invoke = vi.fn(async (cmd: string) => {
    if (cmd === "recent_list") return ["C:\\Cours\\CM2\\Leçon.roomboard", "/home/x/b.roomboard"];
    if (cmd === "recent_open" && refuse !== undefined) throw refuse;
    return undefined;
  });
  return { files: createRecentFiles({ invoke } as unknown as TauriIpc, { readFile }), readFile, invoke };
}

describe("derniers fichiers (OT34, S5)", () => {
  it("nom et dossier de chaque fichier", async () => {
    expect((await setup().files.list()).map((f) => [f.name, f.folder])).toEqual([["Leçon.roomboard", "CM2"], ["b.roomboard", "x"]]);
  });
  it("la coque accepte d'abord, le fichier est lu ensuite", async () => {
    const s = setup();
    expect(await s.files.open("/home/x/b.roomboard")).toEqual({ name: "b.roomboard", bytes: new Uint8Array([1]), target: { kind: "tauri", name: "b.roomboard", path: "/home/x/b.roomboard" } });
  });
  it.each([["gone", recentGoneMessage("b.roomboard")], ["away", recentAwayMessage("b.roomboard")], ["unknown", "Ouverture impossible (b.roomboard) : unknown"]])("refus %s : dit, rien n'est lu", async (code, message) => {
    const s = setup(code);
    await expect(s.files.open("/home/x/b.roomboard")).rejects.toThrow(message);
    expect(s.readFile).not.toHaveBeenCalled();
  });
});
