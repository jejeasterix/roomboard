import { describe, expect, it, vi } from "vitest";
import { createTauriBackupFiles, createWebBackupFiles } from "./backup-files";
import type { TauriIpc } from "./host-tauri";

const DATA = Uint8Array.from({ length: 20 * 1024 * 1024 }, (_, i) => i % 251);
function shell() {
  const lens: number[] = [];
  const invoke = vi.fn(async (cmd: string, a: unknown) => {
    const { path, offset, len } = a as { path: string; offset: number; len: number };
    if (path !== "/clé/s.rbbackup" && path !== "/a/x.pdf") throw new Error("fichier non accordé");
    if (cmd === "granted_file_size") return DATA.length;
    lens.push(len);
    return DATA.slice(offset, offset + len).buffer;
  });
  const saved: [string, unknown][] = [];
  const dialog = {
    open: vi.fn(async () => "/clé/s.rbbackup" as string | null),
    openMany: vi.fn(async () => ["/a/x.pdf"]),
    save: vi.fn(async (o: { readonly defaultPath: string }): Promise<string | null> => `/clé/${o.defaultPath}`),
  };
  const fs = { readFile: vi.fn(), writeFile: async (p: string, d: unknown) => void saved.push([p, d]) };
  return { lens, saved, dialog, fs, files: createTauriBackupFiles(dialog, fs, { invoke, listen: vi.fn() } as unknown as TauriIpc) };
}

describe("OU3 : fichiers d'une sauvegarde", () => {
  it("coque : lue par morceaux de 8 Mio au plus, jamais d'un seul appel ; les bons octets", async () => {
    const s = shell();
    const f = (await s.files.pick())!;
    expect([f.name, f.source.size]).toEqual(["s.rbbackup", DATA.length]);
    const [from, to] = [3, 17 * 1024 * 1024];
    expect(Buffer.compare(await f.source.bytes(from, to), DATA.subarray(from, to))).toBe(0);
    expect(Buffer.compare(new Uint8Array(await (await f.source.blob(from, to)).arrayBuffer()), DATA.subarray(from, to))).toBe(0);
    expect(Math.max(...s.lens)).toBeLessThanOrEqual(8 * 1024 * 1024);
    expect(s.fs.readFile).not.toHaveBeenCalled();
  });
  it("coque : boîtes filtrées ; annulées, rien ; le Blob part tel quel à l'écriture", async () => {
    const s = shell();
    const b = new Blob(["x"]);
    expect(await s.files.save("RoomBoard 2026-12-26.rbbackup", b)).toBe(true);
    expect(s.saved).toEqual([["/clé/RoomBoard 2026-12-26.rbbackup", b]]);
    expect(s.dialog.save.mock.calls[0]![0]).toMatchObject({ filters: [{ name: "Sauvegarde RoomBoard", extensions: ["rbbackup"] }] });
    expect((await s.files.pickJoined()).map((f) => f.name)).toEqual(["x.pdf"]);
    s.dialog.open.mockResolvedValue(null);
    s.dialog.save.mockResolvedValue(null);
    expect([await s.files.pick(), await s.files.save("a.pdf", b)]).toEqual([null, false]);
    expect(s.saved).toHaveLength(1);
  });
  it("web : le fichier choisi reste sur le disque, lu à la demande ; téléchargement du Blob sans copie", async () => {
    const file = new File(["bonjour"], "s.rbbackup");
    const whole = vi.spyOn(file, "arrayBuffer");
    const downloadBlob = vi.fn();
    const files = createWebBackupFiles({ pickFile: vi.fn(), pickFiles: vi.fn(async () => [file]), download: vi.fn(), downloadBlob });
    const f = (await files.pick())!;
    expect(new TextDecoder().decode(await f.source.bytes(0, 3))).toBe("bon");
    expect(whole).not.toHaveBeenCalled();
    const b = new Blob(["x"]);
    await files.save("a.rbbackup", b);
    expect(downloadBlob).toHaveBeenCalledWith("a.rbbackup", b);
  });
});
