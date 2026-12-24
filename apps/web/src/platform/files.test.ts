import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  chooseHostKind,
  detectHostEnvironment,
  ensureExtension,
  FILE_FILTER,
  FLIPCHART_EXTENSION,
  hasErrorName,
  IMPORT_EXTENSIONS,
  IMPORT_FILTER,
  OFFICE_IMPORT_EXTENSIONS,
  AUDIO_EXTENSIONS,
  VIDEO_EXTENSIONS,
  parseHostChoice,
  ROOMBOARD_MIME,
  UNTITLED,
} from "./files";
import { OFFICE_EXTENSIONS } from "./office-import";

const fn = (): void => undefined;

describe("contrat des fichiers (D26, DA8)", () => {
  it("détection : Tauri par isTauri ou __TAURI_INTERNALS__, FSA seulement avec les deux sélecteurs", () => {
    expect(detectHostEnvironment({})).toEqual({ tauri: false, fsa: false });
    expect(detectHostEnvironment({ isTauri: true })).toEqual({ tauri: true, fsa: false });
    expect(detectHostEnvironment({ __TAURI_INTERNALS__: {} })).toEqual({ tauri: true, fsa: false });
    expect(detectHostEnvironment({ __TAURI_INTERNALS__: null })).toEqual({ tauri: false, fsa: false });
    expect(detectHostEnvironment({ showSaveFilePicker: fn })).toEqual({ tauri: false, fsa: false });
    expect(detectHostEnvironment({ showSaveFilePicker: fn, showOpenFilePicker: fn })).toEqual({ tauri: false, fsa: true });
  });

  it("choix : auto préfère Tauri puis FSA puis le repli ; repli forcé partout", () => {
    const all = { tauri: true, fsa: true };
    expect(chooseHostKind(all, "auto")).toBe("tauri");
    expect(chooseHostKind({ tauri: false, fsa: true }, "auto")).toBe("fsa");
    expect(chooseHostKind({ tauri: false, fsa: false }, "auto")).toBe("repli");
    expect(chooseHostKind(all, "repli")).toBe("repli");
    expect(chooseHostKind(all, "fsa")).toBe("fsa");
    expect(chooseHostKind({ tauri: true, fsa: false }, "fsa")).toBe("repli");
  });

  it("réglage ?fichiers= : repli, fsa, sinon auto", () => {
    expect(parseHostChoice("")).toBe("auto");
    expect(parseHostChoice("?fichiers=repli")).toBe("repli");
    expect(parseHostChoice("?echelons=2&fichiers=fsa")).toBe("fsa");
    expect(parseHostChoice("?fichiers=tauri")).toBe("auto");
    expect(parseHostChoice("?fichiers=REPLI")).toBe("auto");
  });

  it("nom : extension .roomboard ajoutée une fois, nom vide → Sans titre.roomboard", () => {
    expect(ensureExtension("cours")).toBe("cours.roomboard");
    expect(ensureExtension("cours.roomboard")).toBe("cours.roomboard");
    expect(ensureExtension("Cours.ROOMBOARD")).toBe("Cours.ROOMBOARD");
    expect(ensureExtension("  ")).toBe(UNTITLED);
    expect(UNTITLED).toBe("Sans titre.roomboard");
  });

  it("type et filtre : application/x-roomboard, extension roomboard (D24)", () => {
    expect(ROOMBOARD_MIME).toBe("application/x-roomboard");
    expect(FILE_FILTER).toEqual({ name: "Document RoomBoard", extensions: ["roomboard"] });
  });
});

describe("FileHost : onDrop (T86)", () => {
  it("le type FileHost exige onDrop", () => {
    // @ts-expect-error onDrop manque
    const h: import("./files").FileHost = { kind: "repli", open: async () => null, save: async () => null };
    expect(h.kind).toBe("repli");
  });

  it("filtre « Importer » : .roomboard, .rbitem, .pdf, images d'U33 (sans TIFF ni RAW), vidéos, sons et objets 3D, C13 .iwb et .ubz, Office (R14, R18, PF3, C14, C15 X32, OG90)", () => {
    expect(IMPORT_FILTER).toEqual({
      name: "Images, vidéos, sons, 3D, PDF, Office, tableaux et documents RoomBoard",
      extensions: [
        "roomboard", "rbitem", "rbpack", "pdf", "iwb", "ubz", "notebook", "olf", "flipchart",
        "png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "svg", "avif", "heic", "heif",
        "mp4", "m4v", "mov", "webm", "ogv",
        "m4a", "mp3", "wav", "ogg", "oga",
        "glb", "gltf", "obj", "mtl", "stl", "ply", "bin", "zip",
        "docx", "odt", "xlsx", "xlsm", "ods", "pptx", "odp", "doc", "xls", "ppt", "rtf",
      ],
    });
  });
});

describe("IMPORT_EXTENSIONS (C13 lots 2 et 3)", () => {
  it("C13 N22 : IMPORT_EXTENSIONS offre notebook et olf", () => {
    const l = IMPORT_EXTENSIONS as readonly string[];
    expect(l.indexOf("notebook")).toBe(l.indexOf("ubz") + 1);
    expect(l.indexOf("olf")).toBe(l.indexOf("notebook") + 1);
  });
  it("C13 : IMPORT_EXTENSIONS offre flipchart", () => {
    const l = IMPORT_EXTENSIONS as readonly string[];
    expect(l.indexOf("flipchart")).toBe(l.indexOf("olf") + 1);
    expect(FLIPCHART_EXTENSION).toBe(".flipchart");
  });
  it("OG90 : les extensions Office d'« Importer » sont celles que le registre reconnaît (OFFICE_EXTENSIONS)", () => {
    expect([...OFFICE_EXTENSIONS]).toEqual([".docx", ".odt", ".xlsx", ".xlsm", ".ods", ".pptx", ".odp", ".doc", ".xls", ".ppt", ".rtf"]);
    for (const e of OFFICE_IMPORT_EXTENSIONS) expect(IMPORT_EXTENSIONS as readonly string[]).toContain(e);
  });
  it("C13 N22 : le filtre nomme les tableaux", () => {
    expect(IMPORT_FILTER.name).toContain("tableaux");
  });
});

describe("extensions des médias (C14, mineur de relecture)", () => {
  it("VIDEO_EXTENSIONS et AUDIO_EXTENSIONS valent MEDIA_EXTENSIONS de la coque (roomboard-shell)", () => {
    const rs = readFileSync(join(__dirname, "../../../../crates/roomboard-shell/src/lib.rs"), "utf8");
    const block = /pub const MEDIA_EXTENSIONS: &\[&str\] = &\[([^\]]*)\]/.exec(rs);
    expect(block).not.toBeNull();
    const rust = [...(block?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort();
    expect(rust.length).toBeGreaterThan(0);
    expect([...VIDEO_EXTENSIONS, ...AUDIO_EXTENSIONS].sort()).toEqual(rust);
  });
});

describe("hasErrorName (T79)", () => {
  it("reconnaît le nom d'erreur demandé seulement", () => {
    expect(hasErrorName(Object.assign(new Error("x"), { name: "AbortError" }), "AbortError")).toBe(true);
    expect(hasErrorName(new Error("x"), "AbortError")).toBe(false);
    expect(hasErrorName(null, "AbortError")).toBe(false);
  });
});
