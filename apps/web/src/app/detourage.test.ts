import { describe, expect, it, vi } from "vitest";
import type { AssetRef, Change, Command, ElementView, ImageData } from "../core/api";
import type { DetourageRunner, ImageSource, JobPinceau, ResultatPng } from "../detourage/lanceur";
import type { Trait } from "../detourage/pixels";
import type { PixelBakeJob } from "../platform/pixel-runner";
import { createDetourage, MESSAGES, type DetourageDeps } from "./detourage";

const A = "ab".repeat(32);
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const bmp = () => ({ width: 4, height: 2, close: vi.fn() }) as unknown as ImageBitmap & { close: ReturnType<typeof vi.fn> };
const resultat = (change = 5): ResultatPng => ({ png: new Blob([new Uint8Array([9])], { type: "image/png" }), bitmap: bmp(), change });

/** Même monde que le test du pot (`image-fill.test.ts`) : une image « img », `run` écrit comme le cœur. */
function world(image: Partial<ImageData> = {}, mime = "image/jpeg") {
  let version = 1;
  let img: ImageData = { asset: A, w: 4, h: 2, ...image };
  const metas = new Map<string, AssetRef>([[A, { id: A, name: "photo.jpg", mime, size: 3 }]]);
  const blobs = new Map<string, Blob>([[A, new Blob([new Uint8Array([1])], { type: mime })]]);
  const writes: Command[] = [];
  const doc: DetourageDeps["doc"] = {
    element: (id) => (id === "img" ? ({ id, kind: "image", transform: [1, 0, 0, 1, 0, 0], image: img } as ElementView) : null),
    asset: (id) => metas.get(id) ?? null,
    version: () => version,
  };
  const run = (c: Command): Change | null => {
    writes.push(c);
    if (c.type === "Fill" && c.target.kind === "image") {
      img = { asset: c.target.asset.id, w: img.w, h: img.h, sourceAsset: img.sourceAsset ?? img.asset };
      metas.set(c.target.asset.id, c.target.asset);
    }
    version++;
    return { pages: ["p"], ids: ["img"], removed: [], full: false, version };
  };
  let n = 0;
  const put = vi.fn(async (b: Blob): Promise<string> => {
    const id = String(++n).repeat(64);
    blobs.set(id, b);
    return id;
  });
  const calls: { kind: "detourer" | "peindre"; source?: ImageSource; job?: JobPinceau; ok: (r: ResultatPng) => void; ko: (e: Error) => void; etape?: (e: "chargement" | "calcul") => void }[] = [];
  const runner: DetourageRunner = {
    detourer: vi.fn((source: ImageSource, _sortie: string, o: { onEtape(e: "chargement" | "calcul"): void }) => new Promise<ResultatPng>((ok, ko) => calls.push({ kind: "detourer", source, ok, ko, etape: o.onEtape }))),
    peindre: vi.fn((job: JobPinceau) => new Promise<ResultatPng>((ok, ko) => calls.push({ kind: "peindre", job, ok, ko }))),
    arreter: vi.fn(() => {
      const c = calls.at(-1);
      c?.ko(new DOMException("x", "AbortError"));
    }),
    dispose: vi.fn(),
  };
  const bakes: PixelBakeJob[] = [];
  const bake = { bake: vi.fn(async (_slot: string, job: PixelBakeJob) => (bakes.push(job), new Blob([new Uint8Array([4])], { type: "image/png" }))) };
  const images = { adopt: vi.fn() };
  const spawn = vi.fn(() => runner);
  const deps: DetourageDeps = { doc, assets: { put, get: (id) => blobs.get(id) }, images, runner: spawn, bake, onState: vi.fn() };
  return { deps, run, writes, calls, put, images, spawn, bakes, runner, foreign: () => void version++, image: () => img, setImage: (i: ImageData) => void ((img = i), version++) };
}

describe("contrôleur du détourage (OJ83, D2, D9, D10)", () => {
  it("aucun Worker tant qu'on ne demande rien", () => {
    const w = world();
    createDetourage(w.deps);
    expect(w.spawn).not.toHaveBeenCalled();
  });
  it("retirer le fond : étapes, PNG au magasin, une écriture Fill (couleur null), bitmap adopté, original en sourceAsset", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    expect(d.etat()).toBe("chargement");
    w.calls[0]!.etape!("chargement");
    w.calls[0]!.etape!("calcul");
    expect(d.etat()).toBe("calcul");
    expect(d.message()).toBe(MESSAGES.calcul);
    expect(w.calls[0]!.source!.cle).toBe(A);
    const r = resultat();
    w.calls[0]!.ok(r);
    await p;
    expect(w.writes).toHaveLength(1);
    expect(w.writes[0]).toMatchObject({ type: "Fill", page: "p", color: null, target: { kind: "image", id: "img", asset: { mime: "image/png", name: "photo.png" } } });
    expect(w.images.adopt).toHaveBeenCalledWith("1".repeat(64), r.bitmap);
    expect(w.image().sourceAsset).toBe(A);
    expect(d.etat()).toBe("pret");
    expect(d.message()).toBe(MESSAGES.pret);
  });
  it("réglages de pixels présents : la base est cuite d'abord (luminosité, contraste, couleur transparente ; jamais les effets)", async () => {
    const w = world({ brightness: 20, effects: { filter: "bw" } });
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    expect(w.bakes).toHaveLength(1);
    expect(w.bakes[0]).toMatchObject({ brightness: 20, size: [4, 2] });
    expect(w.bakes[0]!.effects).toBeUndefined();
    expect(w.calls[0]!.source!.cle).not.toBe(A);
    w.calls[0]!.ok(resultat());
    await p;
    expect(w.writes).toHaveLength(1);
  });
  it("document changé pendant le calcul : rien n'est écrit, bitmap fermé, état abandon", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    w.foreign();
    const r = resultat();
    w.calls[0]!.ok(r);
    await p;
    expect(w.writes).toHaveLength(0);
    expect(r.bitmap.close).toHaveBeenCalled();
    expect(d.etat()).toBe("abandon");
  });
  it("Arrêter : aucun écrit, état arret, message rassurant", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    d.arreter();
    await p;
    expect(w.runner.arreter).toHaveBeenCalled();
    expect(w.writes).toHaveLength(0);
    expect(d.etat()).toBe("arret");
    expect(d.message()).toBe(MESSAGES.arret);
  });
  it("dessin vectoriel (SVG) refusé sans calcul", async () => {
    const w = world({}, "image/svg+xml");
    const d = createDetourage(w.deps);
    await d.retirerFond("img", "p", w.run);
    expect(w.calls).toHaveLength(0);
    expect(d.etat()).toBe("refus");
    expect(d.message()).toBe(MESSAGES.svg);
  });
  it("OS12 (E3-7) : photo de plus de 25 Mpx refusée avant tout décodage, au bouton comme au pinceau", async () => {
    const png = (w: number, h: number): Blob => {
      const b = new Uint8Array(24);
      b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
      new DataView(b.buffer).setUint32(16, w);
      new DataView(b.buffer).setUint32(20, h);
      return new Blob([b], { type: "image/png" });
    };
    for (const [w, h, sent] of [[8000, 6000, 0], [5712, 4284, 1]] as const) {
      const wd = world({}, "image/png");
      const d = createDetourage({ ...wd.deps, assets: { ...wd.deps.assets, get: () => png(w, h) } });
      void d.retirerFond("img", "p", wd.run);
      await flush();
      await flush();
      expect(wd.calls).toHaveLength(sent);
      if (sent === 1) continue;
      expect([d.etat(), d.message()]).toEqual(["refus", MESSAGES.tropGrande]);
      await d.peindre("img", "p", { mode: "garder", points: [], rayon: 1 } as unknown as Trait, wd.run);
      expect([wd.calls.length, d.etat(), d.message()]).toEqual([0, "refus", MESSAGES.tropGrande]);
    }
  });
  it("aucun fond trouvé (change 0) : aucune étape", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    w.calls[0]!.ok(resultat(0));
    await p;
    expect(w.writes).toHaveLength(0);
    expect(d.message()).toBe(MESSAGES.rien);
  });
  it("échec du calcul : message simple, aucune étape", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    w.calls[0]!.ko(new Error("boum"));
    await p;
    expect(w.writes).toHaveLength(0);
    expect(d.etat()).toBe("echec");
    expect(d.message()).toBe(MESSAGES.echec);
  });
  it("pinceau après un détourage : cible = clé du résultat gardé, base = pixels d'avant ; une étape par trait", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    w.calls[0]!.ok(resultat());
    await p;
    const sortie = (w.runner.detourer as ReturnType<typeof vi.fn>).mock.calls[0]![1] as string;
    const q = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    const job = w.calls[1]!.job!;
    expect(job.cible.cle).toBe(sortie);
    expect(job.base?.cle).toBe(A);
    expect(job.trait.mode).toBe("garder");
    w.calls[1]!.ok(resultat(3));
    await q;
    expect(w.writes).toHaveLength(2);
    expect(w.image().sourceAsset).toBe(A);
  });
  it("pinceau hors séance (fichier rouvert) : base = sourceAsset", async () => {
    const S = "cd".repeat(32);
    const w = world({ sourceAsset: S });
    const d = createDetourage(w.deps);
    const q = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    expect(w.calls[0]!.job!.base).toBeNull(); // blob de sourceAsset absent du magasin de ce faux : pas de base
    w.calls[0]!.ok(resultat(0));
    await q;
    expect(w.writes).toHaveLength(0); // aucun pixel changé : aucune étape
  });
  it("traits rapprochés : mis en file, joués dans l'ordre, chacun sur le résultat du précédent", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const a = d.peindre("img", "p", { mode: "retirer", rayon: 3, points: [1, 1] }, w.run);
    const b = d.peindre("img", "p", { mode: "retirer", rayon: 3, points: [2, 1] }, w.run);
    await flush();
    expect(w.calls).toHaveLength(1);
    w.calls[0]!.ok(resultat(2));
    await a;
    await flush();
    expect(w.calls).toHaveLength(2);
    expect(w.calls[1]!.job!.cible.cle).not.toBe(A);
    w.calls[1]!.ok(resultat(2));
    await b;
    expect(w.writes).toHaveLength(2);
  });
});

describe("contrôleur du détourage : correctifs de la relecture (OJ83)", () => {
  it("Arrêter pendant la cuisson : aucun calcul ne part, état arret", async () => {
    const w = world({ brightness: 20 });
    let finir!: (b: Blob) => void;
    w.deps.bake!.bake = vi.fn(() => new Promise<Blob>((ok) => (finir = ok)));
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    d.arreter();
    finir(new Blob([new Uint8Array([4])], { type: "image/png" }));
    await p;
    expect(w.calls).toHaveLength(0);
    expect(d.etat()).toBe("arret");
    expect(d.occupe()).toBe(false);
  });
  it("second « Retirer le fond » : la base de « Garder » reste la photo d'origine", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const a = d.retirerFond("img", "p", w.run);
    await flush();
    w.calls[0]!.ok(resultat());
    await a;
    const b = d.retirerFond("img", "p", w.run);
    await flush();
    w.calls[1]!.ok(resultat());
    await b;
    const q = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    expect(w.calls[2]!.job!.base?.cle).toBe(A);
    w.calls[2]!.ok(resultat(0));
    await q;
  });
  it("hors séance, avec l'original au magasin : base = sourceAsset ; « Retirer » n'envoie aucune base", async () => {
    const S = "cd".repeat(32);
    const w = world({ sourceAsset: S });
    (w.deps as { assets: DetourageDeps["assets"] }).assets = { put: w.put, get: (id) => (id === S ? new Blob([new Uint8Array([2])], { type: "image/png" }) : id === A ? new Blob([new Uint8Array([1])]) : undefined) };
    const d = createDetourage(w.deps);
    const q = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    expect(w.calls[0]!.job!.base?.cle).toBe(S);
    w.calls[0]!.ok(resultat(0));
    await q;
    const r = d.peindre("img", "p", { mode: "retirer", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    expect(w.calls[1]!.job!.base).toBeNull();
    w.calls[1]!.ok(resultat(0));
    await r;
  });
  it("un trait ne passe pas par l'attente de « Retirer le fond » (aucune phrase)", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const q = d.peindre("img", "p", { mode: "retirer", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    expect(d.etat()).toBe("pinceau");
    expect(d.message()).toBeNull();
    w.calls[0]!.ok(resultat(0));
    await q;
  });
  it("magasin en échec : bitmap fermé, état echec", async () => {
    const w = world();
    (w.deps as { assets: DetourageDeps["assets"] }).assets = { put: vi.fn(async () => Promise.reject(new Error("plein"))), get: (id) => (id === A ? new Blob([new Uint8Array([1])]) : undefined) };
    const d = createDetourage(w.deps);
    const p = d.retirerFond("img", "p", w.run);
    await flush();
    const r = resultat();
    w.calls[0]!.ok(r);
    await p;
    expect(r.bitmap.close).toHaveBeenCalled();
    expect(d.etat()).toBe("echec");
  });
});

describe("contrôleur du détourage : tour 2 de la relecture (OJ83)", () => {
  it("un trait sur une photo réglée cuit la cible et la base (Fill retire les réglages : rien ne doit se perdre)", async () => {
    const S = "cd".repeat(32);
    const w = world({ sourceAsset: S, brightness: 30 });
    (w.deps as { assets: DetourageDeps["assets"] }).assets = { put: w.put, get: (id) => (id === S || id === A ? new Blob([new Uint8Array([1])], { type: "image/png" }) : undefined) };
    const d = createDetourage(w.deps);
    const q = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    expect(w.bakes).toHaveLength(2);
    expect(w.bakes.every((b) => b.brightness === 30 && b.effects === undefined)).toBe(true);
    const job = w.calls[0]!.job!;
    expect(job.cible.cle).not.toBe(A);
    expect(job.base?.cle).not.toBe(S);
    w.calls[0]!.ok(resultat(0));
    await q;
  });
  it("trait : un échec d'écriture dit le message du pinceau", async () => {
    const w = world();
    (w.deps as { assets: DetourageDeps["assets"] }).assets = { put: vi.fn(async () => Promise.reject(new Error("plein"))), get: (id) => (id === A ? new Blob([new Uint8Array([1])]) : undefined) };
    const d = createDetourage(w.deps);
    const q = d.peindre("img", "p", { mode: "retirer", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    w.calls[0]!.ok(resultat(2));
    await q;
    expect(d.message()).toBe(MESSAGES.echecPinceau);
  });
});

describe("contrôleur du détourage : base suivie après un réglage (OJ83, relecture)", () => {
  it("détourage, réglage, deux traits « Garder » : le second lit la base cuite par le premier, jamais l'original brut", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const a = d.retirerFond("img", "p", w.run);
    await flush();
    w.calls[0]!.ok(resultat());
    await a;
    // Réglage posé après le détourage (Appliquer) : le document porte brightness 30.
    const img = w.image() as { brightness?: number };
    img.brightness = 30;
    const t1 = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    const base1 = w.calls[1]!.job!.base!.cle;
    expect(base1).not.toBe(A);
    w.calls[1]!.ok(resultat(2)); // écrit : Fill retire brightness (faux du cœur)
    await t1;
    expect((w.image() as { brightness?: number }).brightness).toBeUndefined();
    const t2 = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [2, 2] }, w.run);
    await flush();
    expect(w.calls[2]!.job!.base!.cle).toBe(base1);
    w.calls[2]!.ok(resultat(0));
    await t2;
  });
});

describe("contrôleur du détourage : base et annulation (OJ83, relecture)", () => {
  it("réglage, trait « Garder », Ctrl+Z, trait « Garder » : la base n'est cuite qu'une fois", async () => {
    const w = world();
    const d = createDetourage(w.deps);
    const a = d.retirerFond("img", "p", w.run);
    await flush();
    w.calls[0]!.ok(resultat());
    await a;
    const apresDetourage = { ...w.image(), brightness: 30 };
    (w.image() as { brightness?: number }).brightness = 30;
    const t1 = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [1, 1] }, w.run);
    await flush();
    w.calls[1]!.ok(resultat(2));
    await t1;
    // Ctrl+Z (faux) : l'asset d'avant le trait et le réglage reviennent.
    w.setImage(apresDetourage);
    const cuissons = w.bakes.length;
    const t2 = d.peindre("img", "p", { mode: "garder", rayon: 3, points: [2, 2] }, w.run);
    await flush();
    const cle = w.calls[2]!.job!.base!.cle;
    expect(cle.match(/cuit:/g)).toHaveLength(1);
    expect(w.bakes.length - cuissons).toBe(2); // cible et base, chacune une fois
    w.calls[2]!.ok(resultat(0));
    await t2;
  });
});
