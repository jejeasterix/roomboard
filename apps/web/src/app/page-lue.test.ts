import { describe, expect, it, vi } from "vitest";
import type { BackdropView } from "../core/api";
import { lignesVersCommandes } from "../reconnaissance/poser";
import type { SourceLue } from "./reconnaitre-texte";
import { echelleRendu, lancerLecture, sourcesDePage, type DepsPageLue } from "./page-lue";

const pdf = (p: Partial<BackdropView> = {}): BackdropView => ({ asset: "pdf1", kind: "pdf-page", page: 2, w: 612, h: 792, fit: "width", rect: { x0: 100, y0: 50, x1: 1100, y1: 1346 }, original: null, ...p });
const bmp = (w: number, h: number): SourceLue["image"] => ({ width: w, height: h }) as unknown as SourceLue["image"];
const base = (o: Partial<DepsPageLue> = {}): DepsPageLue => ({
  page: "p1",
  backdrop: null,
  imageIds: [],
  estWeb: () => false,
  rendrePdf: vi.fn(async (_a, _i, _s, w, h) => bmp(w, h) as never),
  decoderFond: vi.fn(async () => bmp(800, 400)),
  chargerImage: vi.fn(async (id) => ({ image: bmp(10, 10), page: "p1", matrix: [1, 0, 0, 1, 0, 0], largeurLue: 10, hauteurLue: 10, displayW: 10, displayH: id.length }) as SourceLue),
  ...o,
});

describe("échelle de rendu du fond PDF (OI77, D8)", () => {
  it("échelle 2 quand la page reste sous 4000 px", () => {
    expect(echelleRendu(612, 792)).toEqual({ scale: 2, w: 1224, h: 1584 });
  });
  it("plafonnée à 4000 px sur le plus grand côté", () => {
    const r = echelleRendu(3000, 2000);
    expect(r.w).toBe(4000);
    expect(r.h).toBe(2667);
    expect(r.scale).toBeCloseTo(4000 / 3000, 6);
  });
});

describe("sourcesDePage (OI77, D8)", () => {
  it("éléments web (carte d'une page, image d'un bloc) : jamais lus, leur texte n'est pas posé sur le tableau (OI69)", async () => {
    const d = base({ imageIds: ["i1", "web1", "i2"], estWeb: (id) => id.startsWith("web") });
    const s = await sourcesDePage(d);
    expect(d.chargerImage).not.toHaveBeenCalledWith("web1");
    expect(d.chargerImage).toHaveBeenCalledTimes(2);
    expect(s.map((x) => x.displayH)).toEqual([2, 2]);
  });
  it("page sans fond ni image : aucune source", async () => {
    expect(await sourcesDePage(base())).toEqual([]);
  });
  it("fond pdf-page : rendu à l'échelle 2, rectangle monde -> matrice et boîte", async () => {
    const d = base({ backdrop: pdf() });
    const s = await sourcesDePage(d);
    expect(d.rendrePdf).toHaveBeenCalledWith("pdf1", 2, 2, 1224, 1584);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ page: "p1", matrix: [1, 0, 0, 1, 100, 50], displayW: 1000, displayH: 1296, largeurLue: 1224, hauteurLue: 1584 });
  });
  it("une ligne lue en haut à gauche du rendu tombe au coin du fond dans le monde", async () => {
    const [src] = await sourcesDePage(base({ backdrop: pdf() }));
    const [c] = lignesVersCommandes([{ texte: "Bonjour", x: 0, y: 0, w: 612, h: 40, confiance: 90 }], { ...src!, couleur: "#000000" });
    expect(c!.x).toBeCloseTo(100, 6);
    expect(c!.y).toBeCloseTo(50, 6);
  });
  it("fond image : décodé, rectangle du fond pour matrice", async () => {
    const d = base({ backdrop: pdf({ kind: "image", page: null, asset: "img1", rect: { x0: 0, y0: 0, x1: 800, y1: 400 } }) });
    const [s] = await sourcesDePage(d);
    expect(d.decoderFond).toHaveBeenCalledWith("img1");
    expect(d.rendrePdf).not.toHaveBeenCalled();
    expect(s).toMatchObject({ matrix: [1, 0, 0, 1, 0, 0], displayW: 800, displayH: 400, largeurLue: 800, hauteurLue: 400 });
  });
  it("fond sans rectangle, ou page PDF illisible, ou rendu nul : fond ignoré", async () => {
    expect(await sourcesDePage(base({ backdrop: pdf({ rect: null }) }))).toEqual([]);
    expect(await sourcesDePage(base({ backdrop: pdf({ page: null }) }))).toEqual([]);
    expect(await sourcesDePage(base({ backdrop: pdf(), rendrePdf: async () => null }))).toEqual([]);
    expect(await sourcesDePage(base({ backdrop: pdf({ kind: "image", page: null }), decoderFond: async () => null }))).toEqual([]);
  });
  it("le fond d'abord, puis chaque image de la page ; une image introuvable est sautée", async () => {
    const d = base({ backdrop: pdf(), imageIds: ["a", "bb", "ccc"], chargerImage: async (id) => (id === "bb" ? null : ({ image: bmp(1, 1), page: "p1", matrix: [1, 0, 0, 1, 0, 0], largeurLue: 1, hauteurLue: 1, displayW: id.length, displayH: 1 }) as SourceLue) });
    const s = await sourcesDePage(d);
    expect(s.map((x) => x.displayW)).toEqual([1000, 1, 3]);
  });
});

describe("sourcesDePage : échec en cours de route (OI77)", () => {
  it("une construction qui lève ferme les sources déjà construites, puis relance l'erreur", async () => {
    const fermer = vi.fn();
    const ok = (): SourceLue => ({ image: { width: 1, height: 1, close: fermer } as unknown as SourceLue["image"], page: "p1", matrix: [1, 0, 0, 1, 0, 0], largeurLue: 1, hauteurLue: 1, displayW: 1, displayH: 1 });
    const d = base({
      imageIds: ["a", "b", "c"],
      chargerImage: async (id) => {
        if (id === "c") throw new Error("boum");
        return ok();
      },
    });
    await expect(sourcesDePage(d)).rejects.toThrow("boum");
    expect(fermer).toHaveBeenCalledTimes(2);
  });
});

describe("lancerLecture (OI77, D11 : image seule, sinon la page)", () => {
  const reco = () => ({ reconnaitreImage: vi.fn(async () => undefined), reconnaitreSources: vi.fn(async () => undefined) });
  it("une image sélectionnée seule : lue seule, la page n'est pas préparée", async () => {
    const r = reco();
    const page = vi.fn(() => base());
    await lancerLecture(r, "i1", () => "a", page);
    expect(r.reconnaitreImage).toHaveBeenCalledWith("i1");
    expect(r.reconnaitreSources).not.toHaveBeenCalled();
    expect(page).not.toHaveBeenCalled();
  });
  it("rien (ou autre chose qu'une image seule) : la page entière, préparée sous l'avancement", async () => {
    const r = reco();
    await lancerLecture(r, null, () => "a", () => base({ backdrop: pdf() }));
    expect(r.reconnaitreImage).not.toHaveBeenCalled();
    const prepare = (r.reconnaitreSources.mock.calls[0] as unknown as [() => Promise<SourceLue[]>])[0];
    expect(await prepare()).toHaveLength(1);
  });
  it("l'onglet actif change avant le chargement : la page lue est celle de l'onglet de départ", async () => {
    const r = reco();
    let actif = "a";
    const page = vi.fn((_onglet: string) => base());
    await lancerLecture(r, null, () => actif, page);
    actif = "b"; // avant que la lecture ne prépare ses sources
    const prepare = (r.reconnaitreSources.mock.calls[0] as unknown as [() => Promise<SourceLue[]>])[0];
    await prepare();
    expect(page).toHaveBeenCalledTimes(1);
    expect(page).toHaveBeenCalledWith("a");
  });
});
