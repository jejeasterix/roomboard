import { describe, expect, it, vi } from "vitest";
import type { WorkerLike } from "../platform/one-shot-worker";
import { createDetourageRunner, DETOURAGE_FAILED_MESSAGE } from "./lanceur";

/** Faux Worker : garde les messages postés, répond par `reply`. */
function fake() {
  const posted: Record<string, unknown>[] = [];
  const w = {
    onmessage: null as ((e: { readonly data: unknown }) => void) | null,
    onerror: null as ((e: unknown) => void) | null,
    terminated: false,
    postMessage(m: unknown) {
      posted.push(m as Record<string, unknown>);
    },
    terminate() {
      w.terminated = true;
    },
    reply(d: unknown) {
      w.onmessage?.({ data: d });
    },
    fail() {
      w.onerror?.(new Error("x"));
    },
  } satisfies WorkerLike & Record<string, unknown>;
  return { w, posted };
}
const bitmap = () => ({ close: vi.fn(), width: 1, height: 1 }) as unknown as ImageBitmap;
const blob = new Blob(["x"]);

describe("lanceur du détourage (OJ83, D3, D9)", () => {
  it("aucun Worker avant la première demande ; puis étapes et résultat", async () => {
    const { w, posted } = fake();
    const spawn = vi.fn(() => w);
    const r = createDetourageRunner(spawn);
    expect(spawn).not.toHaveBeenCalled();
    const etapes: string[] = [];
    const p = r.detourer({ cle: "a", blob }, "r1", { onEtape: (e) => etapes.push(e) });
    await Promise.resolve();
    expect(spawn).toHaveBeenCalledTimes(1);
    const id = posted[0]!["id"];
    expect(posted[0]).toMatchObject({ type: "detourer", source: { cle: "a" }, sortie: "r1" });
    w.reply({ id, etape: "chargement" });
    w.reply({ id, etape: "calcul" });
    const b = bitmap();
    w.reply({ id, png: blob, bitmap: b, change: 12 });
    await expect(p).resolves.toEqual({ png: blob, bitmap: b, change: 12 });
    expect(etapes).toEqual(["chargement", "calcul"]);
  });
  it("une erreur du Worker rejette avec son message", async () => {
    const { w, posted } = fake();
    const r = createDetourageRunner(() => w);
    const p = r.peindre({ cible: { cle: "a", blob }, base: null, sortie: "r2", trait: { mode: "retirer", rayon: 2, points: [1, 1] } });
    await Promise.resolve();
    expect(posted[0]).toMatchObject({ type: "peindre", sortie: "r2" });
    w.reply({ id: posted[0]!["id"], error: "image illisible" });
    await expect(p).rejects.toThrow("image illisible");
  });
  it("un Worker qui tombe rejette et sera recréé", async () => {
    const a = fake(), b = fake();
    const spawn = vi.fn().mockReturnValueOnce(a.w).mockReturnValueOnce(b.w);
    const r = createDetourageRunner(spawn);
    const p = r.detourer({ cle: "a", blob }, "r1", { onEtape: () => undefined });
    await Promise.resolve();
    a.w.fail();
    await expect(p).rejects.toThrow(DETOURAGE_FAILED_MESSAGE);
    void r.detourer({ cle: "a", blob }, "r1", { onEtape: () => undefined }).catch(() => undefined);
    await Promise.resolve();
    expect(spawn).toHaveBeenCalledTimes(2);
  });
  it("arreter : Worker terminé, demande en cours rejetée en AbortError, réponse tardive ignorée", async () => {
    const { w, posted } = fake();
    const r = createDetourageRunner(() => w);
    const p = r.detourer({ cle: "a", blob }, "r1", { onEtape: () => undefined });
    await Promise.resolve();
    r.arreter();
    expect(w.terminated).toBe(true);
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
    const late = bitmap();
    w.reply({ id: posted[0]!["id"], png: blob, bitmap: late, change: 1 });
    expect(late.close).toHaveBeenCalled();
  });
  it("délai dépassé : rejet et Worker arrêté", async () => {
    vi.useFakeTimers();
    try {
      const { w } = fake();
      const r = createDetourageRunner(() => w, { timeoutMs: 1000 });
      const p = r.detourer({ cle: "a", blob }, "r1", { onEtape: () => undefined });
      const seen = p.catch((e: unknown) => e);
      await vi.advanceTimersByTimeAsync(1001);
      expect(await seen).toBeInstanceOf(Error);
      expect(w.terminated).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it("une seconde demande pendant la première est refusée (une à la fois)", async () => {
    const { w } = fake();
    const r = createDetourageRunner(() => w);
    void r.detourer({ cle: "a", blob }, "r1", { onEtape: () => undefined }).catch(() => undefined);
    await expect(r.detourer({ cle: "a", blob }, "r2", { onEtape: () => undefined })).rejects.toThrow();
  });
});
