import { describe, expect, it, vi } from "vitest";
// Import par chemin calculé : la configuration de vite n'entre pas dans le programme de `tsc`.
const CONFIG = "../../vite.config.ts";

type Mw = (req: { url: string }, res: { setHeader: (k: string, v: string) => void; end: (b?: unknown) => void }, next: () => void) => void;

async function servir(url: string): Promise<{ types: string[]; suivant: boolean; envoye: boolean }> {
  const config = ((await import(/* @vite-ignore */ CONFIG)) as { default: { plugins?: unknown[] } }).default;
  const plugin = (config.plugins ?? []).flat().find((p) => (p as { name?: string } | null)?.name === "roomboard-reconnaissance-assets") as { configureServer: (s: unknown) => void };
  let mw!: Mw;
  plugin.configureServer({ middlewares: { use: (_chemin: string, f: Mw) => { mw = f; } } });
  const types: string[] = [];
  const next = vi.fn();
  const end = vi.fn();
  mw({ url }, { setHeader: (k, v) => { if (k.toLowerCase() === "content-type") types.push(v); }, end }, next);
  return { types, suivant: next.mock.calls.length > 0, envoye: end.mock.calls.length > 0 };
}

describe("serveur de développement de reconnaissance/ (OI77, relecture 7)", () => {
  it("le worker et le cœur sont servis en JavaScript", async () => {
    for (const f of ["/worker.min.js", "/tesseract-core-simd-lstm.wasm.js"]) {
      const r = await servir(f);
      expect(r.envoye).toBe(true);
      expect(r.types).toEqual(["application/javascript"]);
    }
  });
  it("une langue (.traineddata.gz) est servie en application/gzip", async () => {
    const r = await servir("/fra.traineddata.gz");
    expect(r.envoye).toBe(true);
    expect(r.types).toEqual(["application/gzip"]);
  });
  it("un autre nom est passé au suivant", async () => {
    expect((await servir("/inconnu.js")).suivant).toBe(true);
  });
});
