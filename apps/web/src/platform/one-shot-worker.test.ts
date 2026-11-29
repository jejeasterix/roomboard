import { afterEach, describe, expect, it, vi } from "vitest";
import { inlineWorker, runOnce, runStream, type WorkerLike } from "./one-shot-worker";

function fake(reply?: (w: WorkerLike, m: unknown) => void) {
  const terminate = vi.fn();
  const posted: unknown[] = [];
  const w: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (m) => {
      posted.push(m);
      reply?.(w, m);
    },
    terminate,
  };
  return { w, terminate, posted };
}
const ok = (d: unknown): number => {
  if (typeof d !== "object" || d === null || typeof (d as { n?: unknown }).n !== "number") throw new Error("réponse mal formée");
  return (d as { n: number }).n;
};
afterEach(() => void vi.useRealTimers());

describe("Worker jetable (C12)", () => {
  it("réponse contrôlée par check : résolue, Worker arrêté une fois", async () => {
    const f = fake((w) => queueMicrotask(() => w.onmessage?.({ data: { n: 7 } })));
    expect(await runOnce(() => f.w, { a: 1 }, [], 1000, ok, "interrompu")).toBe(7);
    expect([f.posted, f.terminate.mock.calls.length]).toEqual([[{ a: 1 }], 1]);
  });
  it("check qui lève : rejet avec son message, Worker arrêté", async () => {
    const f = fake((w) => queueMicrotask(() => w.onmessage?.({ data: "x" })));
    await expect(runOnce(() => f.w, {}, [], 1000, ok, "interrompu")).rejects.toThrow("réponse mal formée");
    expect(f.terminate).toHaveBeenCalledTimes(1);
  });
  it("onerror (panique Wasm, module absent) : rejet `failure`, Worker arrêté", async () => {
    const f = fake((w) => queueMicrotask(() => w.onerror?.(new Error("unreachable"))));
    await expect(runOnce(() => f.w, {}, [], 1000, ok, "interrompu")).rejects.toThrow("interrompu");
    expect(f.terminate).toHaveBeenCalledTimes(1);
  });
  it("Worker muet : rejet `failure` au bout du délai, Worker arrêté", async () => {
    vi.useFakeTimers();
    const f = fake();
    const p = runOnce(() => f.w, {}, [], 500, ok, "interrompu");
    const seen = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(499);
    expect(f.terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(((await seen) as Error).message).toBe("interrompu");
    expect(f.terminate).toHaveBeenCalledTimes(1);
  });
  it("chaque appel crée son Worker : deux appels, deux Workers, chacun arrêté une fois", async () => {
    const made: ReturnType<typeof fake>[] = [];
    const spawn = (): WorkerLike => {
      const f = fake((w) => queueMicrotask(() => w.onmessage?.({ data: { n: made.length } })));
      made.push(f);
      return f.w;
    };
    expect([await runOnce(spawn, {}, [], 1000, ok, "interrompu"), await runOnce(spawn, {}, [], 1000, ok, "interrompu")]).toEqual([1, 2]);
    expect(made.map((f) => f.terminate.mock.calls.length)).toEqual([1, 1]);
  });
});

describe("Worker en processus (cli-lot2, DA7)", () => {
  const plusUn = (m: unknown) => ({ data: { n: (m as { n: number }).n + 1 }, transfer: [] });
  it("inlineWorker : runOnce reçoit la réponse du corps, contrôlée par check", async () => {
    expect(await runOnce(inlineWorker(plusUn), { n: 1 }, [], 1000, ok, "échec")).toBe(2);
  });
  it("inlineWorker : réponse en tâche suivante, jamais dans postMessage", async () => {
    const w = inlineWorker(plusUn)();
    const got: unknown[] = [];
    w.onmessage = (e) => void got.push(e.data);
    w.postMessage({ n: 4 }, []);
    expect(got).toEqual([]);
    await new Promise((r) => setTimeout(r, 5));
    expect(got).toEqual([{ n: 5 }]);
  });
  it("inlineWorker : exception ou rejet du corps → onerror, runOnce rejette avec failure", async () => {
    const sync = inlineWorker(() => {
      throw new Error("x");
    });
    await expect(runOnce(sync, {}, [], 1000, ok, "échec")).rejects.toThrow("échec");
    const async = inlineWorker(async () => Promise.reject(new Error("y")));
    await expect(runOnce(async, {}, [], 1000, ok, "échec")).rejects.toThrow("échec");
  });
  it("inlineWorker : terminate sans effet", () => {
    expect(() => inlineWorker(plusUn)().terminate()).not.toThrow();
  });
});

describe("Worker à plusieurs réponses (OG99, D7, DA1)", () => {
  const until = (d: unknown): "more" | "done" => {
    if (d === "fin") return "done";
    if (typeof d !== "number") throw new Error("part mal formée");
    return "more";
  };
  it("runStream : parts lues jusqu'à « done », rien après, Worker arrêté une fois", async () => {
    const seen: unknown[] = [];
    const f = fake((w) => queueMicrotask(() => { for (const data of [1, 2, "fin", 3]) w.onmessage?.({ data }); }));
    await runStream(() => f.w, { a: 1 }, [], 1000, (d) => { seen.push(d); return until(d); }, "interrompu");
    expect([seen, f.posted, f.terminate.mock.calls.length]).toEqual([[1, 2, "fin"], [{ a: 1 }], 1]);
  });
  it("runStream : délai d'inactivité remis à zéro à chaque part, aucun délai global", async () => {
    vi.useFakeTimers();
    const f = fake((w) => {
      let n = 0;
      const next = (): void => {
        n++;
        w.onmessage?.({ data: n < 4 ? n : "fin" });
        if (n < 4) setTimeout(next, 400);
      };
      setTimeout(next, 400);
    });
    const p = runStream(() => f.w, {}, [], 500, until, "interrompu");
    await vi.advanceTimersByTimeAsync(1600);
    await expect(p).resolves.toBeUndefined();
    expect(f.terminate).toHaveBeenCalledTimes(1);
  });
  it("runStream : silence au-delà du délai → failure, Worker arrêté", async () => {
    vi.useFakeTimers();
    const f = fake((w) => setTimeout(() => w.onmessage?.({ data: 1 }), 100));
    const p = runStream(() => f.w, {}, [], 500, until, "interrompu");
    const seen = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(599);
    expect(f.terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(((await seen) as Error).message).toBe("interrompu");
    expect(f.terminate).toHaveBeenCalledTimes(1);
  });
  it("runStream : onPart qui lève → son message ; onerror → failure ; Worker arrêté chaque fois", async () => {
    const bad = fake((w) => queueMicrotask(() => w.onmessage?.({ data: "x" })));
    await expect(runStream(() => bad.w, {}, [], 1000, until, "interrompu")).rejects.toThrow("part mal formée");
    const crash = fake((w) => queueMicrotask(() => w.onerror?.(new Error("unreachable"))));
    await expect(runStream(() => crash.w, {}, [], 1000, until, "interrompu")).rejects.toThrow("interrompu");
    expect([bad.terminate.mock.calls.length, crash.terminate.mock.calls.length]).toEqual([1, 1]);
  });
});
