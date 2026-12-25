import { describe, expect, it } from "vitest";
import { READ_CHUNK, type TauriIpc } from "./host-tauri";
import { createTauriRecoveryStore } from "./recovery-tauri";

const calm = async (): Promise<void> => undefined;

function setup() {
  const calls: [string, unknown][] = [];
  const files = new Map<string, Uint8Array>();
  const drafts: { key: string; parts: Uint8Array[] }[] = [];
  let restore: string | null = null;
  const ipc = {
    async invoke(cmd: string, args: Record<string, unknown> | Uint8Array, o?: { headers: Record<string, string> }) {
      calls.push([cmd, args instanceof Uint8Array ? args.byteLength : args]);
      if (args instanceof Uint8Array) return void drafts[Number(o!.headers["x-roomboard-draft"])]!.parts.push(args);
      if (cmd === "recovery_list") return { own: "42-7", copies: [{ id: "9-1/1", saved: 5, bytes: 3 }] };
      if (cmd === "recovery_open") return drafts.push({ key: `${args["copy"]}/${args["name"]}`, parts: [] }) - 1;
      if (cmd === "save_commit") {
        const d = drafts[args["id"] as number]!;
        files.set(d.key, new Uint8Array(await new Blob(d.parts as Uint8Array<ArrayBuffer>[]).arrayBuffer()));
      }
      if (cmd === "recovery_read") return files.get(`${args["copy"]}/${args["name"]}`)!.slice(args["offset"] as number, (args["offset"] as number) + (args["len"] as number)).buffer;
      if (cmd === "recovery_restore") return restore;
      if (cmd === "recent_add") return "3-5";
      return undefined;
    },
    listen: async () => () => undefined,
  } as unknown as TauriIpc;
  return { store: createTauriRecoveryStore(ipc), calls, files, names: () => calls.map(([c]) => c), restore: (p: string | null) => (restore = p) };
}

describe("copies de reprise de la coque (OT34, C1)", () => {
  it("un gros média part et revient par morceaux, sans jamais nommer un chemin", async () => {
    const s = setup();
    const copy = await s.store.create();
    expect(copy).toBe("42-7/1");
    const big = new Uint8Array(READ_CHUNK + 10).fill(7);
    await s.store.putMedia(copy, "f".repeat(64), new Blob([big]), calm, new AbortController().signal);
    expect(s.names()).toEqual(["recovery_list", "recovery_open", "save_piece", "save_piece", "save_commit"]);
    const back = Buffer.from(await (await s.store.readMedia(copy, "f".repeat(64))).arrayBuffer());
    expect(back.equals(big)).toBe(true); // `toEqual` compare 8 Mio octet par octet, en une minute
  });
  it("abandonné entre deux morceaux : rien n'est rangé", async () => {
    const s = setup();
    const stop = new AbortController();
    const wait = async (): Promise<void> => void (s.names().includes("save_piece") && stop.abort());
    await expect(s.store.putMedia("42-7/1", "f".repeat(64), new Blob([new Uint8Array(READ_CHUNK + 1)]), wait, stop.signal)).rejects.toThrow();
    expect(s.names().slice(-1)).toEqual(["save_abandon"]);
    expect(s.files.size).toBe(0);
  });
  it("le fichier du document est confié à la coque avec son état, et ne revient que d'elle", async () => {
    const s = setup();
    const target = { kind: "tauri", name: "a.roomboard", path: "/d/a.roomboard" } as const;
    expect(await s.store.stamp(target)).toBe("3-5");
    await s.store.putDocument("42-7/1", new Uint8Array([1]), { target, stamp: "3-5" }, 1);
    expect(s.calls).toContainEqual(["recovery_target", { copy: "42-7/1", path: "/d/a.roomboard", stamp: "3-5" }]);
    expect(await s.store.target("42-7/1")).toBeNull();
    s.restore("/d/a.roomboard");
    expect(await s.store.target("42-7/1")).toEqual(target);
  });
});
