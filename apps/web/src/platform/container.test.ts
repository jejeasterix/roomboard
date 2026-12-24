import { describe, expect, it, vi } from "vitest";
import { CONTAINER_MAX_BYTES, tooHeavyMessage, CodecUnavailableError, OUT_OF_MEMORY_MESSAGE, createPageCodec, pdfJobReply, type FormatsBinding, type PdfJob, type ReaderBinding } from "./container";

function fakeBinding(o: { assets?: Array<[string, Uint8Array]>; warnings?: string[]; refuse?: string; add?: Error } = {}) {
  const freed: number[] = [];
  const writes: unknown[][] = [];
  let opened = 0;
  const binding: FormatsBinding = {
    ContainerReader: {
      open(file: Uint8Array): ReaderBinding {
        if (o.refuse !== undefined) throw new Error(o.refuse);
        const n = ++opened;
        const assets = o.assets ?? [];
        let at = -1;
        return {
          manifest: () => new Uint8Array([1]),
          ybin: () => file,
          next_asset: () => assets[++at]?.[0],
          bytes: () => assets[at]![1],
          warnings: () => o.warnings ?? [],
          free: () => {
            freed.push(n);
          },
        };
      },
    },
    ContainerWriter: {
      open(...args) {
        writes.push(args);
        return {
          add: (...a) => {
            if (o.add !== undefined) throw o.add;
            writes.push(a);
            return new Uint8Array([writes.length]);
          },
          finish: () => new Uint8Array([9, 9]),
          free: () => {
            freed.push(-1);
          },
        };
      },
    },
  };
  return { binding, freed, writes };
}

const blobOf = (...b: number[]): Blob => new Blob([new Uint8Array(b)]);

describe("codec du conteneur dans la page (R10, DAR1)", () => {
  it("module chargé au premier besoin, une seule fois", async () => {
    const f = fakeBinding();
    const load = vi.fn(async () => f.binding);
    const codec = createPageCodec(load);
    expect(load).not.toHaveBeenCalled();
    await codec.read(blobOf(1));
    await codec.read(blobOf(2));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("read : manifeste, ybin, assets en Blob, avertissements ; lecteur libéré", async () => {
    const id = "a".repeat(64);
    const f = fakeBinding({ assets: [[id, new Uint8Array([1, 2, 3])]], warnings: ["fichier ignoré : x"] });
    const c = await createPageCodec(async () => f.binding).read(blobOf(7, 8));
    expect([Array.from(c.manifest), Array.from(c.ybin), c.warnings]).toEqual([[1], [7, 8], ["fichier ignoré : x"]]);
    expect(c.assets.map(([i]) => i)).toEqual([id]);
    expect(Array.from(new Uint8Array(await c.assets[0]![1].arrayBuffer()))).toEqual([1, 2, 3]);
    expect(f.freed).toEqual([1]);
  });

  it("fichier refusé : l'erreur du cœur passe telle quelle (pas un module indisponible)", async () => {
    const f = fakeBinding({ refuse: "ce fichier n'est pas un document RoomBoard" });
    const r = createPageCodec(async () => f.binding).read(blobOf(1));
    await expect(r).rejects.toThrow("ce fichier n'est pas un document RoomBoard");
    await expect(r).rejects.not.toBeInstanceOf(CodecUnavailableError);
  });

  it("module qui ne se charge pas : CodecUnavailableError, nouvel essai au besoin suivant", async () => {
    const f = fakeBinding();
    const load = vi.fn<() => Promise<FormatsBinding>>().mockRejectedValueOnce(new Error("404")).mockResolvedValue(f.binding);
    const codec = createPageCodec(load);
    const first = codec.read(blobOf(1));
    await expect(first).rejects.toBeInstanceOf(CodecUnavailableError);
    await expect(first).rejects.toThrow("module des images indisponible : 404");
    await expect(codec.read(blobOf(1))).resolves.toMatchObject({ warnings: [] });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("write : un asset à la fois, une fois chacun, dans l'ordre des empreintes ; morceaux bout à bout", async () => {
    const f = fakeBinding();
    const m = new Uint8Array([1]);
    const y = new Uint8Array([2]);
    const out = await createPageCodec(async () => f.binding).write(m, y, [
      { id: "b", mime: "image/gif", blob: blobOf(3) },
      { id: "a", mime: "image/png", blob: blobOf(1, 2) },
      { id: "a", mime: "image/gif", blob: blobOf(1, 2) },
    ]);
    expect(Array.from(out)).toEqual([2, 3, 9, 9]);
    expect(f.writes).toEqual([[m, y], ["a", "image/gif", new Uint8Array([1, 2])], ["b", "image/gif", new Uint8Array([3])]]);
    expect(f.freed).toEqual([]); // `finish` l'a consommé
  });

  it("OS12 : document trop lourd refusé avant toute lecture, avec sa taille", async () => {
    const load = vi.fn(async () => fakeBinding().binding);
    const arrayBuffer = vi.fn();
    const heavy = (id: string) => ({ id, mime: "video/mp4", blob: { size: 0.8 * 1024 ** 3, arrayBuffer } as unknown as Blob });
    await expect(createPageCodec(load).write(new Uint8Array(), new Uint8Array(), [heavy("a"), heavy("b")])).rejects.toThrow("trop lourd (1,6 Go");
    expect([load.mock.calls.length, arrayBuffer.mock.calls.length]).toEqual([0, 0]);
  });

  it("OS76 : document à peine trop lourd : les deux tailles se distinguent", () => {
    expect(tooHeavyMessage(CONTAINER_MAX_BYTES + 10 * 1024 ** 2)).toContain("(1,51 Go de vidéos, d'images et de PDF, 1,50 Go au plus)");
    expect(tooHeavyMessage(CONTAINER_MAX_BYTES + 1)).toContain("(1,51 Go de vidéos, d'images et de PDF, 1,50 Go au plus)");
    expect(tooHeavyMessage(1.6 * 1024 ** 3)).toContain("(1,6 Go de vidéos, d'images et de PDF, 1,5 Go au plus)");
  });

  it("OS12 : écriture refusée, l'écrivain est rendu ; module arrêté faute de mémoire, c'est dit sans accuser le tableau", async () => {
    const write = (add: Error) => {
      const f = fakeBinding({ add });
      return { f, done: createPageCodec(async () => f.binding).write(new Uint8Array(), new Uint8Array(), [{ id: "a", mime: "", blob: blobOf(1) }]) };
    };
    const refused = write(new Error("empreinte"));
    await expect(refused.done).rejects.toThrow("empreinte");
    expect(refused.f.freed).toEqual([-1]);
    const down = write(new WebAssembly.RuntimeError("unreachable"));
    await expect(down.done).rejects.toThrow(OUT_OF_MEMORY_MESSAGE);
    await expect(down.done).rejects.not.toBeInstanceOf(WebAssembly.RuntimeError);
    expect(down.f.freed).toEqual([]);
  });
});

describe("pdfJobReply (cli-lot3, D38)", () => {
  const job = (): PdfJob => ({ ops: new Float32Array([1]), texts: ["t"], fonts: new Uint8Array([9]), fontSizes: Uint32Array.of(1), images: new Uint8Array(0), imageSizes: new Uint32Array(0) });
  const fail = (): never => {
    throw new Error("non appelé");
  };
  const withWriter = (write: (...a: unknown[]) => Uint8Array): FormatsBinding =>
    ({ ContainerReader: { open: fail }, ContainerWriter: { open: fail }, write_pdf_pages: write }) as unknown as FormatsBinding;
  it("pdfJobReply — réponse { bytes }, tampon transféré, arguments passés dans l'ordre", () => {
    const j = job();
    const seen: unknown[][] = [];
    const out = new Uint8Array([1, 2, 3]);
    const r = pdfJobReply(withWriter((...a) => (seen.push(a), out)), j);
    expect(r.data).toEqual({ bytes: out, missing: [] });
    expect(r.transfer).toEqual([out.buffer]);
    expect(seen).toEqual([[j.ops, j.texts, j.fonts, j.fontSizes, j.images, j.imageSizes]]);
  });
  it("pdfJobReply — module sans écrivain : { error: « module de l'écrivain PDF indisponible » }", () => {
    const r = pdfJobReply({ ContainerReader: { open: fail }, ContainerWriter: { open: fail } } as unknown as FormatsBinding, job());
    expect(r).toEqual({ data: { error: "module de l'écrivain PDF indisponible" }, transfer: [] });
  });
  it("pdfJobReply — erreur ordinaire de krilla : { error: message }, rien de transféré", () => {
    const r = pdfJobReply(
      withWriter(() => {
        throw new Error("page refusée");
      }),
      job(),
    );
    expect(r).toEqual({ data: { error: "page refusée" }, transfer: [] });
  });
  it("pdfJobReply — panique Wasm (RuntimeError) : relancée, jamais rendue en { error } (D29)", () => {
    expect(() =>
      pdfJobReply(
        withWriter(() => {
          throw new WebAssembly.RuntimeError("unreachable");
        }),
        job(),
      ),
    ).toThrow(WebAssembly.RuntimeError);
  });
});
