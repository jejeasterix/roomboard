import { describe, expect, it, vi } from "vitest";
import type { Matrix } from "../core/api";
import type { LigneLue } from "../reconnaissance/poser";
import { AUCUN_TEXTE, ECHEC_LECTURE } from "../reconnaissance/messages";
import { createReconnaissance, type SourceLue } from "./reconnaitre-texte";

const L = (texte: string, y: number): LigneLue => ({ texte, x: 10, y, w: 100, h: 20, confiance: 90 });
const source = (page = "p1"): SourceLue => ({ image: {} as ImageBitmap, page, matrix: [1, 0, 0, 1, 0, 0] as Matrix, largeurLue: 200, hauteurLue: 100, displayW: 200, displayH: 100 });

function setup(over: { lire?: (...a: unknown[]) => Promise<LigneLue[]>; langue?: "fra" | "eng"; charger?: (id: string) => Promise<SourceLue | null>; runAll?: (c: readonly unknown[]) => unknown; vivant?: () => boolean } = {}) {
  const runAll = vi.fn(over.runAll ?? ((_c: readonly unknown[]) => ({ pages: ["p1"], ids: ["a", "b", "c"], removed: [], full: false, version: 1 })));
  const select = vi.fn();
  const say = vi.fn();
  const lire = vi.fn(over.lire ?? (async () => [L("un", 0), L("deux", 30), L("trois", 60)]));
  const r = createReconnaissance({
    lire: lire as never,
    langue: () => over.langue ?? "fra",
    cible: () => ({ couleur: () => "#123456", engine: { runAll, select } as never, charger: over.charger ?? (async () => source()), vivant: over.vivant ?? (() => true) }),
    say,
  });
  return { r, runAll, select, say, lire };
}

describe("reconnaitreImage (OI77, D7, D15)", () => {
  it("une seule annulation : runAll appelé une fois avec toutes les commandes, puis sélection des blocs", async () => {
    const { r, runAll, select } = setup();
    await r.reconnaitreImage("i1");
    expect(runAll).toHaveBeenCalledTimes(1);
    const cmds = runAll.mock.calls[0]![0] as { type: string; color: string }[];
    expect(cmds).toHaveLength(3);
    expect(cmds.every((c) => c.type === "SetText" && c.color === "#123456")).toBe(true);
    expect(select).toHaveBeenCalledWith(["a", "b", "c"]);
    expect(r.etat().enCours).toBe(false);
  });
  it("la langue vient du réglage", async () => {
    const { r, lire } = setup({ langue: "eng" });
    await r.reconnaitreImage("i1");
    expect(lire.mock.calls[0]![1]).toBe("eng");
  });
  it("aucune ligne : « Aucun texte trouvé. », rien posé", async () => {
    const { r, runAll, say } = setup({ lire: async () => [L("  ", 0)] });
    await r.reconnaitreImage("i1");
    expect(say).toHaveBeenCalledWith(AUCUN_TEXTE);
    expect(runAll).not.toHaveBeenCalled();
  });
  it("échec : message fixe, jamais l'erreur brute", async () => {
    const { r, runAll, say } = setup({ lire: async () => { throw new Error("worker exploded 0x1"); } });
    await r.reconnaitreImage("i1");
    expect(say).toHaveBeenCalledWith(ECHEC_LECTURE);
    expect(JSON.stringify(say.mock.calls)).not.toContain("exploded");
    expect(runAll).not.toHaveBeenCalled();
    expect(r.etat().enCours).toBe(false);
  });
  it("image introuvable : échec propre", async () => {
    const { r, say } = setup({ charger: async () => null });
    await r.reconnaitreImage("zzz");
    expect(say).toHaveBeenCalledWith(ECHEC_LECTURE);
  });
  it("annulation : rien posé, aucun message ; l'état revient au repos", async () => {
    let ouvert!: (l: LigneLue[]) => void;
    const { r, runAll, say } = setup({
      lire: (_i, _l, o) => new Promise((ok, ko) => {
        ouvert = ok;
        (o as { signal: AbortSignal }).signal.addEventListener("abort", () => ko(new DOMException("x", "AbortError")));
      }),
    });
    const p = r.reconnaitreImage("i1");
    await Promise.resolve();
    await Promise.resolve();
    expect(r.etat().enCours).toBe(true);
    r.annuler();
    await p;
    expect(runAll).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
    expect(r.etat().enCours).toBe(false);
    void ouvert;
  });
  it("annulation tardive (la lecture rend quand même) : rien posé", async () => {
    let fin!: (l: LigneLue[]) => void;
    const { r, runAll } = setup({ lire: () => new Promise((ok) => { fin = ok; }) });
    const p = r.reconnaitreImage("i1");
    await Promise.resolve();
    await Promise.resolve();
    r.annuler();
    fin([L("a", 0)]);
    await p;
    expect(runAll).not.toHaveBeenCalled();
  });
  it("une seule lecture à la fois : le second appel est ignoré", async () => {
    let fin!: (l: LigneLue[]) => void;
    const { r, lire, runAll } = setup({ lire: () => new Promise((ok) => { fin = ok; }) });
    const p1 = r.reconnaitreImage("i1");
    const p2 = r.reconnaitreImage("i1");
    await Promise.resolve();
    await Promise.resolve();
    fin([L("a", 0)]);
    await Promise.all([p1, p2]);
    expect(lire).toHaveBeenCalledTimes(1);
    expect(runAll).toHaveBeenCalledTimes(1);
  });
  it("avancement : pourcentage notifié, 0 au départ", async () => {
    const vus: number[] = [];
    const { r } = setup({ lire: async (_i, _l, o) => { (o as { onProgress(p: number): void }).onProgress(0.5); return [L("a", 0)]; } });
    r.onChange(() => vus.push(r.etat().pourcent));
    await r.reconnaitreImage("i1");
    expect(vus).toContain(50);
  });
});

describe("reconnaitreSources (OI77, D8 : page entière en un seul runAll)", () => {
  it("deux sources : une seule annulation, avancement réparti", async () => {
    const { r, runAll, lire } = setup();
    await r.reconnaitreSources([source("p1"), source("p1")]);
    expect(lire).toHaveBeenCalledTimes(2);
    expect(runAll).toHaveBeenCalledTimes(1);
    expect((runAll.mock.calls[0]![0] as unknown[]).length).toBe(6);
  });
  it("sources données par une fonction : l'avancement est déjà actif pendant leur préparation", async () => {
    const { r, runAll } = setup();
    let pendant = false;
    await r.reconnaitreSources(async () => {
      pendant = r.etat().enCours;
      return [source("p1")];
    });
    expect(pendant).toBe(true);
    expect(runAll).toHaveBeenCalledTimes(1);
  });
  it("aucune source : « Aucun texte trouvé. », rien posé", async () => {
    const { r, runAll, say } = setup();
    await r.reconnaitreSources([]);
    expect(say).toHaveBeenCalledWith(AUCUN_TEXTE);
    expect(runAll).not.toHaveBeenCalled();
  });
});


describe("cible capturée au lancement (OI77, relecture 1)", () => {
  it("l'onglet actif change pendant la lecture : la pose va au moteur de l'onglet de départ", async () => {
    const a = { runAll: vi.fn(() => ({ ids: ["a"] })), select: vi.fn() };
    const b = { runAll: vi.fn(() => ({ ids: ["b"] })), select: vi.fn() };
    let actif = a;
    let fin!: (l: LigneLue[]) => void;
    const r = createReconnaissance({
      lire: (() => new Promise((ok) => { fin = ok; })) as never,
      langue: () => "fra",
      cible: () => { const e = actif; return { engine: e as never, couleur: () => "#000000", charger: async () => source(), vivant: () => true }; },
      say: vi.fn(),
    });
    const p = r.reconnaitreImage("i1");
    await Promise.resolve();
    await Promise.resolve();
    actif = b;
    fin([L("un", 0)]);
    await p;
    expect(a.runAll).toHaveBeenCalledTimes(1);
    expect(a.select).toHaveBeenCalledWith(["a"]);
    expect(b.runAll).not.toHaveBeenCalled();
  });
  it("onglet fermé pendant la lecture : rien posé, aucun message", async () => {
    let ouvert = true;
    const { r, runAll, say } = setup({ vivant: () => ouvert, lire: async () => { ouvert = false; return [L("un", 0)]; } });
    await r.reconnaitreImage("i1");
    expect(runAll).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
    expect(r.etat().enCours).toBe(false);
  });
  it("runAll refusé (null) : message fixe d'échec, pas de sélection", async () => {
    const { r, select, say } = setup({ runAll: () => null });
    await r.reconnaitreImage("i1");
    expect(say).toHaveBeenCalledWith(ECHEC_LECTURE);
    expect(select).not.toHaveBeenCalled();
  });
});

describe("sources possédées par la lecture (OI77, relecture 5)", () => {
  const avecClose = (): SourceLue & { fermer: ReturnType<typeof vi.fn> } => {
    const fermer = vi.fn();
    return { ...source(), image: { close: fermer } as unknown as ImageBitmap, fermer };
  };
  it("fermées après une lecture réussie", async () => {
    const { r } = setup();
    const s = avecClose();
    await r.reconnaitreSources([s]);
    expect(s.fermer).toHaveBeenCalledTimes(1);
  });
  it("fermées aussi après un échec de lecture et après une annulation", async () => {
    const e = setup({ lire: async () => { throw new Error("x"); } });
    const s1 = avecClose();
    await e.r.reconnaitreSources([s1]);
    expect(s1.fermer).toHaveBeenCalledTimes(1);
    const c = setup({ lire: (_i, _l, o) => new Promise((_ok, ko) => (o as { signal: AbortSignal }).signal.addEventListener("abort", () => ko(new DOMException("x", "AbortError")))) });
    const s2 = avecClose();
    const p = c.r.reconnaitreSources([s2]);
    await Promise.resolve();
    await Promise.resolve();
    c.r.annuler();
    await p;
    expect(s2.fermer).toHaveBeenCalledTimes(1);
  });
});

describe("cache de l'image d'origine (OI77, D16)", () => {
  const avecCache = (over: Parameters<typeof setup>[0] = {}) => {
    const runAll = vi.fn((_c: readonly unknown[]) => ({ pages: ["p1"], ids: ["a"], removed: [], full: false, version: 1 }));
    const select = vi.fn();
    const lire = vi.fn(over.lire ?? (async () => [L("un", 0), L("deux", 30)]));
    const r = createReconnaissance({
      lire: lire as never,
      langue: () => "fra",
      cible: () => ({ couleur: () => "#123456", engine: { runAll, select } as never, charger: async () => source(), vivant: () => true, cache: { fond: () => "#fffbe6", rang: () => 0 } }),
      say: vi.fn(),
    });
    return { r, runAll };
  };
  const types = (runAll: { mock: { calls: unknown[][] } }): string[] =>
    (runAll.mock.calls[0]![0] as ((c: readonly string[]) => { type: string }) [] | { type: string }[]).map((c) => (typeof c === "function" ? c(["x"]).type : c.type));
  it("le cache est posé dans le même runAll, avant les textes (donc sous eux) : un seul Ctrl+Z", async () => {
    const { r, runAll } = avecCache();
    await r.reconnaitreImage("i1");
    expect(runAll).toHaveBeenCalledTimes(1);
    expect(types(runAll)).toEqual(["AddShape", "Transform", "Restack", "SetText", "SetText"]);
    const first = (runAll.mock.calls[0]![0] as { type: string; fill: string }[])[0]!;
    expect([first.type, first.fill]).toEqual(["AddShape", "#fffbe6"]);
  });
  it("une source où rien n'est lu n'est pas cachée", async () => {
    const { r, runAll } = avecCache({ lire: async () => [] });
    await r.reconnaitreImage("i1");
    expect(runAll).not.toHaveBeenCalled();
  });
});

describe("OJ7 : sélection après la lecture et page de la source", () => {
  const sourceP2 = (): SourceLue => source("p2");
  it("seuls les textes posés sont sélectionnés, jamais le cache de l'image", async () => {
    const select = vi.fn();
    // Le moteur factice rejoue les commandes à fonction, comme `runAll` : le cache apprend son id (« cache1 »).
    const runAll = vi.fn((cmds: readonly unknown[]) => {
      for (const c of cmds) if (typeof c === "function") (c as (ids: string[]) => unknown)(["cache1"]);
      return { pages: ["p1"], ids: ["cache1", "a", "b", "c"], removed: [], full: false, version: 1 };
    });
    const r = createReconnaissance({
      lire: (async () => [L("un", 0), L("deux", 30), L("trois", 60)]) as never,
      langue: () => "fra",
      cible: () => ({ couleur: () => "#123456", engine: { runAll, select } as never, charger: async () => source(), vivant: () => true, cache: { fond: () => "#ffffff", rang: () => 0 } }),
      say: vi.fn(),
    });
    await r.reconnaitreImage("i1");
    expect(select).toHaveBeenCalledWith(["a", "b", "c"]);
  });
  it("le fond et le rang du cache sont lus sur la page de la source, pas sur la page montrée", async () => {
    const fond = vi.fn((_p: string) => "#fffbe6");
    const rang = vi.fn((_p: string, _id: string | null) => 0);
    const runAll = vi.fn((cmds: readonly unknown[]) => {
      for (const c of cmds) if (typeof c === "function") (c as (ids: string[]) => unknown)(["cache1"]);
      return { pages: ["p2"], ids: ["cache1", "a"], removed: [], full: false, version: 1 };
    });
    const r = createReconnaissance({
      lire: (async () => [L("un", 0)]) as never,
      langue: () => "fra",
      cible: () => ({ couleur: () => "#123456", engine: { runAll, select: vi.fn() } as never, charger: async () => sourceP2(), vivant: () => true, cache: { fond, rang } }),
      say: vi.fn(),
    });
    await r.reconnaitreImage("i1");
    expect(fond).toHaveBeenCalledWith("p2");
    expect(rang.mock.calls.every((a) => a[0] === "p2")).toBe(true);
    expect(rang).toHaveBeenCalled();
  });
});

describe("OR90 (W2-10) : onglet fermé pendant la lecture", () => {
  it("lecture abandonnée : ni avis, ni pose, ni lecture de la source suivante", async () => {
    let open = true;
    const { r, runAll, say, lire } = setup({
      vivant: () => open,
      lire: async () => {
        open = false;
        return [L("un", 0)];
      },
    });
    await r.reconnaitreSources([source(), source("p2")]);
    expect(lire).toHaveBeenCalledTimes(1);
    expect(runAll).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
  });

  it("onglet fermé pendant le chargement de l'image : le document libéré n'est pas relu", async () => {
    const say = vi.fn();
    const couleur = vi.fn(() => { throw new Error("null pointer passed to rust"); });
    const lire = vi.fn(async () => [L("un", 0)]);
    const r = createReconnaissance({
      lire: lire as never,
      langue: () => "fra",
      cible: () => ({ couleur, engine: {} as never, charger: async () => source(), vivant: () => false }),
      say,
    });
    await r.reconnaitreImage("i1");
    expect(say).not.toHaveBeenCalled();
    expect(lire).not.toHaveBeenCalled();
  });

  it("onglet fermé puis lecture en échec : aucun avis", async () => {
    let open = true;
    const { r, say } = setup({
      vivant: () => open,
      lire: async () => {
        open = false;
        throw new Error("x");
      },
    });
    await r.reconnaitreImage("i1");
    expect(say).not.toHaveBeenCalled();
  });

  it("onglet fermé, image introuvable : aucun avis", async () => {
    const { r, say } = setup({ vivant: () => false, charger: async () => null });
    await r.reconnaitreImage("i1");
    expect(say).not.toHaveBeenCalled();
  });
});

describe("OS18 (W2-10) : image déplacée pendant la lecture", () => {
  it("le texte et son cache suivent l'image jusqu'à sa place du moment de la pose", async () => {
    let place: Matrix = [1, 0, 0, 1, 0, 0];
    const runAll = vi.fn((_c: readonly unknown[]) => ({ ids: [] }));
    const r = createReconnaissance({
      lire: async () => {
        place = [1, 0, 0, 1, 500, 40]; // glissée pendant la lecture
        return [L("un", 0)];
      },
      langue: () => "fra",
      cible: () => ({
        couleur: () => "#000000",
        engine: { runAll, select: () => undefined } as never,
        vivant: () => true,
        charger: async () => ({ ...source(), idImage: "i1", transformImage: [1, 0, 0, 1, 0, 0] as Matrix }),
        cache: { fond: () => "#ffffff", rang: () => 1 },
        matrice: () => place,
      }),
      say: () => undefined,
    });
    await r.reconnaitreImage("i1");
    const items = runAll.mock.calls[0]![0] as unknown[];
    const lues = items.map((c) => (typeof c === "function" ? (c as (ids: string[]) => unknown)(["n"]) : c) as { type: string; matrix?: Matrix; x?: number; y?: number });
    expect(lues.find((c) => c.type === "Transform")?.matrix).toEqual([1, 0, 0, 1, 500, 40]); // le cache
    expect(lues.find((c) => c.type === "SetText")).toMatchObject({ x: 510, y: 40 });
  });
});
