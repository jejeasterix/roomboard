import { describe, expect, it, vi } from "vitest";
import type { Matrix } from "../core/api";
import type { LigneLue } from "../reconnaissance/poser";
import { AUCUN_TEXTE, ECHEC_LECTURE } from "../reconnaissance/messages";
import { createReconnaissance, type SourceLue } from "./reconnaitre-texte";

const L = (texte: string, y: number): LigneLue => ({ texte, x: 10, y, w: 100, h: 20, confiance: 90 });
const source = (page = "p1"): SourceLue => ({ image: {} as ImageBitmap, page, matrix: [1, 0, 0, 1, 0, 0] as Matrix, largeurLue: 200, hauteurLue: 100, displayW: 200, displayH: 100 });

function setup(over: { lire?: (...a: unknown[]) => Promise<LigneLue[]>; langue?: "fra" | "eng"; charger?: (id: string) => Promise<SourceLue | null> } = {}) {
  const runAll = vi.fn((_c: readonly unknown[]) => ({ pages: ["p1"], ids: ["a", "b", "c"], removed: [], full: false, version: 1 }));
  const select = vi.fn();
  const say = vi.fn();
  const lire = vi.fn(over.lire ?? (async () => [L("un", 0), L("deux", 30), L("trois", 60)]));
  const r = createReconnaissance({
    lire: lire as never,
    langue: () => over.langue ?? "fra",
    couleur: () => "#123456",
    engine: { runAll, select } as never,
    charger: over.charger ?? (async () => source()),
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

