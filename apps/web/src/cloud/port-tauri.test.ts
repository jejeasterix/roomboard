// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { TauriIpc } from "../platform/host-tauri";
import { CLOUD_MESSAGES } from "./port";
import { tauriCloudPort } from "./port-tauri";

const ipc = (answer: (cmd: string) => unknown, seen: unknown[] = []): TauriIpc => ({
  invoke: async <T>(cmd: string, args?: unknown, options?: unknown) => {
    seen.push([cmd, args, options]);
    return answer(cmd) as T;
  },
  listen: async () => () => undefined,
});

describe("OU4 : Google Drive par la coque", () => {
  it("sans identifiant à la construction, la connexion n'existe pas et rien d'autre n'est appelé", async () => {
    const seen: unknown[] = [];
    expect(await tauriCloudPort(ipc(() => false, seen))).toBeNull();
    expect(seen.length).toBe(1);
  });
  it("le fichier part en corps brut, sa description en en-tête encodé ; un refus de la coque devient un message clair", async () => {
    const seen: [string, unknown, { headers: Record<string, string> }][] = [];
    const port = (await tauriCloudPort(ipc((cmd) => {
      if (cmd === "google_list") throw { code: "quota", detail: "403" };
      return cmd === "google_available" ? true : {};
    }, seen)))!;
    await port.upload("board", "Été.roomboard", {}, new Blob(["a"]));
    const [, body, options] = seen.at(-1)!;
    expect(body).toBeInstanceOf(Uint8Array);
    expect(JSON.parse(decodeURIComponent(options.headers["x-roomboard-cloud"]!))).toEqual({ kind: "board", name: "Été.roomboard", props: {} });
    await expect(port.list()).rejects.toMatchObject({ code: "quota", message: CLOUD_MESSAGES.quota });
  });
});
