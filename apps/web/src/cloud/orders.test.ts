// @vitest-environment node
/**
 * OV82 : des suites tirées au hasard (graine écrite) sur deux puis trois postes : changements, passages entrelacés appel par appel,
 * coupures, réponses perdues, relances, horloges fausses. À la fin, le réseau revient : tous les postes doivent finir pareils.
 * Rejouer une seule suite : ROOMBOARD_GRAINE=<n> ; en jouer plus : ROOMBOARD_GRAINES=<n>.
 */
import { describe, expect, it } from "vitest";
import { seeded } from "../engine/straighten-traits";
import { createMemoryLibraryFiles } from "../platform/library-files";
import { createProfileStore } from "../profile-store";
import { fakeDrive } from "../test-support/cloud";
import { newDevice, type TestDevice } from "../test-support/environment";
import { CloudError, type CloudPort } from "./port";
import { createCloudSession, noteRemoved, type CloudSession } from "./session";

const KEYS = ["roomboard.monnaie", "roomboard.des.son", "roomboard.texte.langue"];
const YEAR = 365 * 86_400_000;
const LATE = " (autre version)";
const SEEDS = process.env["ROOMBOARD_GRAINE"] === undefined ? Array.from({ length: Number(process.env["ROOMBOARD_GRAINES"] ?? 20) }, (_, n) => n + 1) : [Number(process.env["ROOMBOARD_GRAINE"])];

function dice(seed: number) {
  const next = seeded(seed);
  return { next, below: (n: number): number => Math.floor(next() * n), pick: <T>(all: readonly T[]): T => all[Math.floor(next() * all.length)]! };
}

interface Turn { go(how: "ok" | "cut" | "lost"): void }
interface Post { readonly d: TestDevice; s: CloudSession; skew: number; waiting: Turn | null; open(): void; running: boolean; life: number }

async function world(seed: number, count: number, profiles: boolean) {
  const r = dice(seed);
  const drive = fakeDrive();
  let free = true;
  const posts: Post[] = [];
  for (let n = 0; n < count; n++) {
    const d = newDevice();
    // Les profils coûtent cher à relire : les suites de réglages s'en passent.
    if (n === 0 && profiles) {
      const store = createProfileStore(d.kv, d.builtins);
      store.save({ ...store.get("defaut")!, id: "ce2", label: "CE2", basedOn: "defaut" });
    }
    const account = createMemoryLibraryFiles("dice");
    const inner = drive.port();
    const p: Post = { d, skew: r.pick([0, 0, 3_600_000, YEAR, -YEAR]), waiting: null, open: () => undefined, running: false, life: 0, s: null! };
    /** Chaque appel attend son tour ; coupé : rien n'arrive ; perdu : arrivé, sans réponse. */
    const gated = (): CloudPort => {
      const life = p.life;
      const call = <A extends unknown[], T>(f: (...a: A) => Promise<T>) => async (...a: A): Promise<T> => {
        if (free) return f(...a);
        const how = await new Promise<"ok" | "cut" | "lost">((go) => { if (life === p.life) p.waiting = { go }; });
        if (how === "cut") throw new CloudError("offline");
        const out = await f(...a);
        if (how === "lost") throw new CloudError("offline");
        return out;
      };
      return { ...inner, list: call(inner.list), download: call(inner.download), upload: call(inner.upload), trash: call(inner.trash) };
    };
    p.open = (): void => void (p.s = createCloudSession({ device: d, dice: { local: d.roots.die, account }, port: gated(), now: () => new Date(drive.clock + p.skew) }));
    p.open();
    posts.push(p);
    await p.s.connect();
    await p.s.consent(n === 0 ? "add" : "aside");
    await p.s.sync();
  }
  const settle = async (): Promise<void> => {
    while (posts.some((p) => p.running && p.waiting === null)) await new Promise((done) => setImmediate(done));
  };
  const release = (p: Post, how: "ok" | "cut" | "lost"): void => {
    const w = p.waiting!;
    p.waiting = null;
    w.go(how);
  };
  /** Un pas au hasard, hors changements. */
  async function step(jumps: boolean): Promise<void> {
    // Parfois des jours : les vieux fichiers de réglages partent à la corbeille en cours de route.
    drive.clock += r.next() < 0.05 ? 5 * 86_400_000 : 1000 + r.below(60_000);
    const p = r.pick(posts);
    const x = r.next();
    if (jumps && x < 0.05) p.skew = r.pick([0, 3_600_000, YEAR, -YEAR]);
    else if (x < 0.1) {
      // RoomBoard tué, puis relancé : le passage en cours ne finit jamais.
      p.life++;
      [p.running, p.waiting] = [false, null];
      p.open();
    } else if (p.waiting !== null) release(p, r.pick(["ok", "ok", "ok", "ok", "ok", "ok", "cut", "lost"] as const));
    else if (!p.running) {
      const life = p.life;
      p.running = true;
      void p.s.sync().catch(() => undefined).then(() => { if (life === p.life) p.running = false; });
    }
    await settle();
  }
  async function finish(): Promise<void> {
    for (let n = 0; n < 200 && posts.some((p) => p.running); n++) {
      for (const p of posts) if (p.waiting !== null) release(p, "ok");
      await settle();
    }
    free = true;
    for (let round = 0; round < 4; round++) for (const p of posts) await p.s.sync();
  }
  return { r, drive, posts, step, finish, chaos: () => void (free = false) };
}

/** `jumps` : les horloges changent en route ; l'ordre réel de deux changements qui s'ignorent n'est alors plus connaissable. */
async function settingsRun(seed: number, count: number, jumps: boolean): Promise<void> {
  const w = await world(seed, count, false);
  w.chaos();
  const last = new Map<string, string | null>();
  const seenOver = new Map(KEYS.map((k) => [k, new Set<string | null>()]));
  let n = 0;
  for (let i = 0; i < 90; i++) {
    if (w.r.next() < 0.25) {
      w.drive.clock += 1000 + w.r.below(60_000);
      const [p, k] = [w.r.pick(w.posts), w.r.pick(KEYS)];
      const was = p.d.kv.getItem(k);
      const to = was !== null && w.r.next() < 0.2 ? null : `v${++n}`;
      if (to === null) p.d.kv.removeItem(k);
      else p.d.kv.setItem(k, to);
      await p.s.note();
      last.set(k, to);
      if (was !== null) seenOver.get(k)!.add(was);
    } else await w.step(jumps);
  }
  await w.finish();
  for (const k of KEYS) {
    const shown = w.posts.map((p) => p.d.kv.getItem(k));
    expect(new Set(shown).size, `graine ${seed}, ${k} : ${shown.join(" / ")}`).toBe(1);
    if (!jumps) expect(shown[0], `graine ${seed}, ${k}`).toBe(last.get(k) ?? null);
    // Un changement fait après en avoir vu un autre l'emporte toujours sur lui.
    else expect(seenOver.get(k)!.has(shown[0]!), `graine ${seed}, ${k} : ${shown[0]} est revenu`).toBe(false);
  }
}

/** Chaque version qu'aucun poste n'a remplacée ni supprimée en la voyant existe partout, à sa place ou sous « (autre version) ». */
async function versionsRun(seed: number, count: number): Promise<void> {
  const w = await world(seed, count, true);
  w.chaos();
  const store = (p: Post) => createProfileStore(p.d.kv, p.d.builtins, (id) => noteRemoved(p.d.kv, "profile", id));
  const labels = (p: Post): string[] => store(p).list().map((x) => x.label.replaceAll(LATE, "")).sort();
  const open = new Set<string>();
  for (let i = 0; i < 90; i++) {
    if (w.r.next() < 0.12) {
      const p = w.r.pick(w.posts);
      const now = store(p).get("ce2") ?? { ...store(p).get("defaut")!, id: "ce2", basedOn: "defaut" };
      // Supprimer ce qu'on voit le remplace ; une version que ce poste n'a pas vue doit rester.
      if (store(p).get("ce2") !== null && w.r.next() < 0.3) {
        store(p).remove("ce2");
        open.delete(now.label);
        continue;
      }
      const to = `Version ${i}`;
      store(p).save({ ...now, label: to });
      open.delete(now.label);
      open.add(to);
    } else await w.step(false);
  }
  await w.finish();
  for (const p of w.posts) {
    expect(labels(p), `graine ${seed}`).toEqual(labels(w.posts[0]!));
    for (const v of open) expect(labels(p), `graine ${seed}`).toContain(v);
  }
}

/** Toutes les graines : le nombre de suites fausses se lit dans l'échec. */
async function all(run: (seed: number) => Promise<void>): Promise<void> {
  const wrong: string[] = [];
  for (const seed of SEEDS) await run(seed).catch((e: unknown) => wrong.push(String((e as Error).message).split("\n")[0]!));
  expect(wrong, `${wrong.length} suites fausses sur ${SEEDS.length}`).toEqual([]);
}

describe("OV82 : ordres croisés", () => {
  for (const count of [2, 3]) {
    it(`réglages, ${count} postes, horloges fausses : tous pareils, le dernier changement gagne`, () => all((s) => settingsRun(s, count, false)), 120_000);
    it(`réglages, ${count} postes, horloges qui changent en route : un changement vu puis remplacé ne revient pas`, () => all((s) => settingsRun(s, count, true)), 120_000);
    it(`profils, ${count} postes : aucune version perdue`, () => all((s) => versionsRun(s, count)), 120_000);
  }
});
