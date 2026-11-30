import { describe, expect, it, vi } from "vitest";
import config from "../../vite.config";

type Mw = (req: { url: string }, res: { setHeader: (k: string, v: string) => void; end: (b?: unknown) => void }, next: () => void) => void;

function servir(url: string): { types: string[]; suivant: boolean; envoye: boolean } {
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
  it("le worker et le cœur sont servis en JavaScript", () => {
    for (const f of ["/worker.min.js", "/tesseract-core-simd-lstm.wasm.js"]) {
      const r = servir(f);
      expect(r.envoye).toBe(true);
      expect(r.types).toEqual(["application/javascript"]);
    }
  });
  it("une langue (.traineddata.gz) est servie en application/gzip", () => {
    const r = servir("/fra.traineddata.gz");
    expect(r.envoye).toBe(true);
    expect(r.types).toEqual(["application/gzip"]);
  });
  it("un autre nom est passé au suivant", () => {
    expect(servir("/inconnu.js").suivant).toBe(true);
  });
});
