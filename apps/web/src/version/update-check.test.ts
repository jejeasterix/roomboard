import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { KeyValue } from "../profile-store";
import { findUpdate, localDay, RELEASE_API, UPDATE_DAY_KEY, UPDATE_SKIPPED_KEY, type UpdateDeps } from "./update-check";

// Faux GitHub : un vrai serveur local, joint par le vrai `fetch` avec les réglages de la requête de l'application.
let reply: { status: number; body: string; delay?: number; location?: string } = { status: 200, body: "" };
const seen: Record<string, unknown>[] = [];
let server: Server;
let local = "";
beforeAll(async () => {
  server = createServer((req, res) => {
    seen.push(req.headers);
    setTimeout(() => {
      res.writeHead(reply.status, reply.location === undefined ? {} : { location: reply.location });
      res.end(reply.body);
    }, reply.delay ?? 0);
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  local = `http://127.0.0.1:${(server.address() as { port: number }).port}/latest`;
});
afterAll(() => void server.close());

const release = (tag: string, more: object = {}): string => JSON.stringify({ tag_name: tag, draft: false, prerelease: false, ...more });
function setup(over: Partial<UpdateDeps> = {}) {
  const map = new Map<string, string>();
  const kv: KeyValue = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  const asked = vi.fn((url: string | URL | Request, init?: RequestInit) => {
    expect(url).toBe(RELEASE_API);
    return fetch(local, init);
  });
  const deps: UpdateDeps = { kv, enabled: () => true, installed: "0.1.9", today: () => "2027-01-02", fetch: asked as typeof fetch, timeoutMs: 300, ...over };
  return { deps, map, asked };
}
const answer = async (body: string, status = 200, over: Partial<UpdateDeps> = {}) => {
  reply = { status, body };
  return findUpdate(setup(over).deps);
};

describe("avis de nouvelle version (OV81)", () => {
  it("plus récente, 0.1.10 après 0.1.9 comprise : annoncée avec la page construite ici", async () => {
    expect(await answer(release("v0.1.10"))).toEqual({ version: "0.1.10", url: "https://github.com/jejeasterix/roomboard/releases/tag/v0.1.10" });
    expect(await answer(release("v1.0.0"))).toMatchObject({ version: "1.0.0" });
  });
  it("égale, plus ancienne, installée plus récente : rien", async () => {
    expect(await answer(release("v0.1.9"))).toBeNull();
    expect(await answer(release("v0.1.8"))).toBeNull();
    expect(await answer(release("v0.1.10"), 200, { installed: "0.2.0" })).toBeNull();
  });
  it("brouillon, préversion, numéro non conforme : rien", async () => {
    for (const body of [release("v9.0.0", { draft: true }), release("v9.0.0", { prerelease: true }), release("v9.0.0-rc1"), release("v9.0.0/../../x"), release("latest")])
      expect(await answer(body)).toBeNull();
  });
  it("403 ou quota, réponse abîmée, redirection : silence", async () => {
    expect(await answer(JSON.stringify({ message: "API rate limit exceeded" }), 403)).toBeNull();
    for (const body of ["<html>portail", "", "null", "[]", "{\"tag_name\":"]) expect(await answer(body)).toBeNull();
    reply = { status: 302, body: "", location: "http://127.0.0.1:1/ailleurs" };
    expect(await findUpdate(setup().deps)).toBeNull();
  });
  it("hors ligne et réponse lente : silence, et un seul essai ce jour-là", async () => {
    const offline = setup({ fetch: (async () => { throw new TypeError("Failed to fetch"); }) as typeof fetch });
    expect(await findUpdate(offline.deps)).toBeNull();
    expect(offline.map.get(UPDATE_DAY_KEY)).toBe("2027-01-02");
    reply = { status: 200, body: release("v9.0.0"), delay: 1000 };
    const slow = setup();
    expect(await findUpdate(slow.deps)).toBeNull();
    expect(await findUpdate(slow.deps)).toBeNull();
    expect(slow.asked).toHaveBeenCalledTimes(1);
  });
  it("adresse piégée dans la réponse : jamais reprise", async () => {
    const found = await answer(release("v9.0.0", { html_url: "https://piege.test/x", assets: [{ browser_download_url: "https://piege.test/y" }] }));
    expect(found?.url).toBe("https://github.com/jejeasterix/roomboard/releases/tag/v9.0.0");
  });
  it("case décochée ou stockage absent : aucune requête", async () => {
    for (const over of [{ enabled: () => false }, { kv: null }]) {
      const s = setup(over);
      expect(await findUpdate(s.deps)).toBeNull();
      expect(s.asked).not.toHaveBeenCalled();
    }
  });
  it("second lancement du même jour : aucune requête ; le lendemain : une", async () => {
    reply = { status: 200, body: release("v9.0.0") };
    const s = setup();
    expect(await findUpdate(s.deps)).not.toBeNull();
    expect(await findUpdate(s.deps)).toBeNull();
    expect(s.asked).toHaveBeenCalledTimes(1);
    expect(await findUpdate({ ...s.deps, today: () => "2027-01-03" })).not.toBeNull();
    expect(s.asked).toHaveBeenCalledTimes(2);
  });
  it("« Plus tard » tait cette version-là, pas la suivante", async () => {
    const s = setup();
    s.map.set(UPDATE_SKIPPED_KEY, "9.0.0");
    reply = { status: 200, body: release("v9.0.0") };
    expect(await findUpdate(s.deps)).toBeNull();
    reply = { status: 200, body: release("v9.0.1") };
    expect(await findUpdate({ ...s.deps, today: () => "2027-01-03" })).toMatchObject({ version: "9.0.1" });
  });
  it("la requête ne porte ni jeton, ni témoin, ni adresse de page", async () => {
    await answer(release("v9.0.0"));
    const headers = seen.at(-1)!;
    for (const h of ["authorization", "cookie", "referer"]) expect(headers[h]).toBeUndefined();
  });
  it("jour local du poste", () => {
    expect(localDay(new Date(2027, 0, 2, 23, 59))).toBe("2027-01-02");
  });
});
