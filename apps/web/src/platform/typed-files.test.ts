import { describe, expect, it, vi } from "vitest";
import { createTauriTypedFiles, createWebTypedFiles, IWB_TYPE, PDF_TYPE, UBZ_TYPE, VIDEO_TYPE, type FileType } from "./typed-files";

const T: FileType = { extension: ".rbitem", mime: "application/x-roomboard-item", filter: { name: "Élément RoomBoard", extensions: ["rbitem"] }, accept: ".rbitem,application/x-roomboard-item" };
const b = (...x: number[]) => new Uint8Array(x);

describe("fichiers typés (DAZ4)", () => {
  it("web : pick passe l'accept du type et rend les octets", async () => {
    const pickFile = vi.fn(async (_a: string) => ({ name: "x.rbitem", bytes: b(1) }));
    expect(await createWebTypedFiles({ pickFile, download: vi.fn() }, T).pick()).toEqual({ name: "x.rbitem", bytes: b(1) });
    expect(pickFile).toHaveBeenCalledWith(T.accept);
  });
  it("web : save télécharge les octets avec le type MIME, rend vrai", async () => {
    const download = vi.fn();
    expect(await createWebTypedFiles({ pickFile: vi.fn(), download }, T).save("Sélection.rbitem", b(2))).toBe(true);
    expect(download).toHaveBeenCalledWith("Sélection.rbitem", b(2), T.mime);
  });
  it("coque : open filtré, nom = dernier segment", async () => {
    const dialog = { open: vi.fn(async () => "/home/u/x.rbitem"), save: vi.fn(async () => null) };
    const fs = { readFile: vi.fn(async () => b(3)), writeFile: vi.fn(async () => undefined) };
    expect(await createTauriTypedFiles(dialog, fs, T).pick()).toEqual({ name: "x.rbitem", bytes: b(3) });
    expect(dialog.open).toHaveBeenCalledWith({ multiple: false, directory: false, filters: [T.filter] });
  });
  it("coque : save au chemin choisi, defaultPath = nom proposé", async () => {
    const dialog = { open: vi.fn(async () => null), save: vi.fn(async () => "/home/u/Sélection.rbitem") };
    const fs = { readFile: vi.fn(async () => b()), writeFile: vi.fn(async (_p: string, _d: Uint8Array) => undefined) };
    expect(await createTauriTypedFiles(dialog, fs, T).save("Sélection.rbitem", b(4))).toBe(true);
    expect(dialog.save).toHaveBeenCalledWith({ defaultPath: "Sélection.rbitem", filters: [T.filter] });
    expect(fs.writeFile).toHaveBeenCalledWith("/home/u/Sélection.rbitem", b(4));
  });
  it("coque : boîtes annulées → null et faux, rien lu ni écrit", async () => {
    const dialog = { open: vi.fn(async (): Promise<string | null> => null), save: vi.fn(async (): Promise<string | null> => null) };
    const fs = { readFile: vi.fn(async () => b()), writeFile: vi.fn(async () => undefined) };
    const files = createTauriTypedFiles(dialog, fs, T);
    expect(await files.pick()).toBeNull();
    expect(await files.save("a", b())).toBe(false);
    expect(fs.readFile).not.toHaveBeenCalled();
    expect(fs.writeFile).not.toHaveBeenCalled();
  });
});

describe("PDF_TYPE (C12)", () => {
  it("PDF exporté : .pdf, application/pdf, filtre « Document PDF » (PF19)", () => {
    expect(PDF_TYPE).toEqual({ extension: ".pdf", mime: "application/pdf", filter: { name: "Document PDF", extensions: ["pdf"] }, accept: ".pdf,application/pdf" });
  });
});

describe("OJ61 : save d'une vidéo reçue en Blob, sans copie côté web", () => {
  it("web : le Blob part tel quel au téléchargement (downloadBlob), sans passer par des octets", async () => {
    const download = vi.fn();
    const downloadBlob = vi.fn();
    const video = new Blob([new Uint8Array([1, 2, 3])], { type: "video/webm" });
    expect(await createWebTypedFiles({ pickFile: vi.fn(), download, downloadBlob }, VIDEO_TYPE).save("Tableau.webm", video)).toBe(true);
    expect(downloadBlob).toHaveBeenCalledWith("Tableau.webm", video);
    expect(download).not.toHaveBeenCalled();
  });
  it("coque : le Blob part tel quel à l'écriture, qui le lit par morceaux (OS12)", async () => {
    const dialog = { open: vi.fn(async () => null), save: vi.fn(async () => "/home/u/Tableau.webm") };
    const fs = { readFile: vi.fn(async () => b()), writeFile: vi.fn(async (_p: string, _d: Uint8Array | Blob) => undefined) };
    const video = new Blob([new Uint8Array([7, 8])]);
    expect(await createTauriTypedFiles(dialog, fs, VIDEO_TYPE).save("Tableau.webm", video)).toBe(true);
    expect(fs.writeFile.mock.calls).toEqual([["/home/u/Tableau.webm", video]]);
    expect(fs.writeFile.mock.calls[0]![1]).toBe(video);
  });
});

describe("VIDEO_TYPE (OJ61, O19)", () => {
  it("vidéo du tableau : .webm, video/webm, filtre « Vidéo » en mots simples", () => {
    expect(VIDEO_TYPE).toEqual({ extension: ".webm", mime: "video/webm", filter: { name: "Vidéo", extensions: ["webm"] }, accept: ".webm,video/webm" });
  });
});

describe("C13 : copies au format .iwb et .ubz (D17)", () => {
  it("C13 : IWB_TYPE et UBZ_TYPE : extension, filtre sans « IWB/CFF », ZIP", () => {
    expect(IWB_TYPE).toEqual({ extension: ".iwb", mime: "application/zip", filter: { name: "Tableau .iwb", extensions: ["iwb"] }, accept: ".iwb" });
    expect(UBZ_TYPE).toEqual({ extension: ".ubz", mime: "application/zip", filter: { name: "Tableau OpenBoard .ubz", extensions: ["ubz"] }, accept: ".ubz" });
  });
  it("C13 : web : save télécharge la copie en application/zip", async () => {
    const download = vi.fn();
    expect(await createWebTypedFiles({ pickFile: vi.fn(), download }, IWB_TYPE).save("Cours.iwb", b(5))).toBe(true);
    expect(download).toHaveBeenCalledWith("Cours.iwb", b(5), "application/zip");
  });
});
