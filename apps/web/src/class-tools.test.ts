import { describe, expect, it, vi } from "vitest";
import { ACTIONS, type HostTargets } from "./app/toolbar-host";
import { CLASS_TABS, CLASS_TOOLS, classToolsOf, ephemeralFade } from "./class-tools";
import { ACTION_TABLE, TOOL_TABLE } from "./toolbar";
import { ACTION_ICONS, ICONS, TOOL_ICONS } from "./ui/icons";

const items = (tab: "classe" | "maths") => classToolsOf(tab).map((c) => c.item);

describe("registre des outils de classe (OH12, DA-1)", () => {
  it("dix-sept outils, dans l'ordre de la planche (OJ61 : Enregistrer juste après la Photo ; OH14 : le temps après Présenter ; OH13 : Rideau, Projecteur, Loupe à la suite ; OH15 : Dés, Tirage au sort ; OI69 : Page web, Bloc de code ; OH16 : Note avant le Cadre ; OH17 : Photo avant la Note ; OI68 : Cadre en fin)", () => {
    expect(items("classe").map((i) => i.id)).toEqual(["laser", "ephemeral-pen", "present", "timer", "stopwatch", "clock", "curtain", "spotlight", "magnifier", "dice", "name-draw", "web-page", "code-block", "photo", "record", "sticky-note", "frame"]);
    expect(items("classe").map((i) => i.label)).toEqual(["Pointeur laser", "Stylo éphémère", "Présenter", "Minuteur", "Chronomètre", "Horloge", "Rideau", "Projecteur", "Loupe", "Dés", "Tirage au sort", "Page web", "Bloc de code", "Photo", "Enregistrer", "Note", "Cadre"]);
    expect(CLASS_TOOLS.find((c) => c.item.id === "ephemeral-pen")?.hint).toBe("l'encre qui s'efface seule");
  });
  it("OH14 : Minuteur, Chronomètre, Horloge ouvrent la même fenêtre sur leur onglet", () => {
    const timeWindow = vi.fn();
    const t = { timeWindow } as unknown as HostTargets;
    ACTIONS["timer"]!(t);
    ACTIONS["stopwatch"]!(t);
    ACTIONS["clock"]!(t);
    expect(timeWindow.mock.calls).toEqual([["timer"], ["stopwatch"], ["clock"]]);
    expect(() => ACTIONS["timer"]!({} as HostTargets)).not.toThrow();
    expect([ACTION_ICONS["timer"], ACTION_ICONS["stopwatch"], ACTION_ICONS["clock"]]).toEqual(["hourglass", "timer", "clock"]);
    expect(CLASS_TOOLS.some((c) => c.item.id === "minuteur")).toBe(false);
  });
  it("chaque outil de classe a sa table, son icône et son gestionnaire", () => {
    for (const { item } of CLASS_TOOLS) {
      if (item.kind === "tool") {
        expect(Object.hasOwn(TOOL_TABLE, item.tool!), item.id).toBe(true);
        expect(Object.hasOwn(ICONS, TOOL_ICONS[item.tool!]!), item.id).toBe(true);
      } else {
        expect(item.kind).toBe("action");
        expect(Object.hasOwn(ACTION_TABLE, item.action!), item.id).toBe(true);
        expect(Object.hasOwn(ICONS, ACTION_ICONS[item.action!]!), item.id).toBe(true);
        expect(typeof ACTIONS[item.action!], item.id).toBe("function");
      }
      expect(item.requires).toEqual([]);
    }
  });
  it("le bouton de la boîte a sa table, son icône et son gestionnaire", () => {
    expect(ACTION_TABLE["class-tools"]?.label).toBe("Outils de classe");
    expect(ACTION_ICONS["class-tools"]).toBe("toolbox");
    expect(typeof ACTIONS["class-tools"]).toBe("function");
  });
  it("ephemeralFade : réglage en cours, sinon dernier délai, sinon 10 s", () => {
    expect(ephemeralFade("3", null)).toBe("3");
    expect(ephemeralFade("off", "30")).toBe("30");
    expect(ephemeralFade("off", null)).toBe("10");
  });
});

describe("OI68 : le Cadre dans les outils de classe", () => {
  // Le Cadre juste après Présenter décalait la grille clavier (3 colonnes) : ↓ depuis la première vignette tombait sur
  // lui au lieu du Minuteur (essai OH14 S2), et le Tirage au sort sortait des dix → de l'essai OH15 S4.
  it("OI68 le Cadre est la dernière vignette de l'onglet Classe ; aucune vignette d'avant ne change de place", () => {
    const ids = items("classe").map((i) => i.id);
    expect(ids.at(-1)).toBe("frame");
    expect(ids.filter((id) => id !== "frame")).toEqual(["laser", "ephemeral-pen", "present", "timer", "stopwatch", "clock", "curtain", "spotlight", "magnifier", "dice", "name-draw", "web-page", "code-block", "photo", "record", "sticky-note"]);
    expect(ids[3]).toBe("timer");
    expect(ids.indexOf("name-draw")).toBe(10);
    expect(items("classe").at(-1)).toMatchObject({ kind: "tool", tool: "frame", label: "Cadre" });
    expect(items("maths").some((i) => i.id === "frame")).toBe(false);
  });
});

describe("OH16 : la Note dans les outils de classe", () => {
  it("OH16 : Note juste avant le Cadre (OH17 : la Photo, OJ61 : Enregistrer, juste avant la Note), dix-sept vignettes, aucune vignette d'avant ne bouge", () => {
    const ids = items("classe").map((i) => i.id);
    expect(ids).toHaveLength(17); // OH17 : + Photo ; OJ61 : + Enregistrer, juste avant la Note
    expect(ids.slice(-4)).toEqual(["photo", "record", "sticky-note", "frame"]);
    expect(ids.slice(0, 13)).toEqual(["laser", "ephemeral-pen", "present", "timer", "stopwatch", "clock", "curtain", "spotlight", "magnifier", "dice", "name-draw", "web-page", "code-block"]);
    expect(items("classe").at(-2)).toMatchObject({ kind: "tool", tool: "sticky-note", label: "Note" });
    expect(items("maths").some((i) => i.id === "sticky-note")).toBe(false);
  });
});

describe("OH45 : onglet « Maths » du registre", () => {
  it("OH45 (DA-5) : onglet « Maths » : Règle, Équerre, Rapporteur, Compas, Calculatrice, Polygone, Géoplan ; « Classe » par défaut inchangé", () => {
    expect(CLASS_TABS.map((t) => [t.id, t.label])).toEqual([["classe", "Classe"], ["maths", "Maths"]]);
    expect(items("maths").map((i) => [i.id, i.label])).toEqual([["ruler", "Règle"], ["set-square", "Équerre"], ["protractor", "Rapporteur"], ["compass", "Compas"], ["calculator", "Calculatrice"], ["polygon", "Polygone"], ["geoboard", "Géoplan"], ["times-table", "Table de multiplication"], ["number-line", "Droite graduée"], ["fractions", "Fractions"], ["base-ten", "Blocs de base dix"], ["money", "Monnaie"], ["solids", "Solides"], ["curve", "Courbe"], ["grid-zone", "Zone quadrillée"], ["formula", "Formule"]]); // OK25 : + Zone quadrillée ; OH46 M4 : + Formule
    // OH49 : Solides, juste après Monnaie ; OK16 : Courbe, en fin d'onglet ; OH46 M4 : Formule, tout à la fin.
    expect(items("maths").at(-1)!.id).toBe("formula");
    expect(classToolsOf("maths").every((c) => c.tab === "maths")).toBe(true);
  });
  it("OH45 (#27) : les quatre actions appellent HostTargets.instrument ; hôte partiel : sans effet", () => {
    const instrument = vi.fn();
    for (const k of ["ruler", "set-square", "protractor", "compass"]) ACTIONS[k]!({ instrument } as unknown as HostTargets);
    expect(instrument.mock.calls.map((c) => c[0])).toEqual(["ruler", "set-square", "protractor", "compass"]);
    expect(() => ACTIONS["ruler"]!({} as unknown as HostTargets)).not.toThrow();
  });
  it("OH15 : Dés appelle chance(\"dice\") ; hôte partiel sans effet", () => {
    const chance = vi.fn();
    ACTIONS["dice"]!({ chance } as unknown as HostTargets);
    expect(chance).toHaveBeenCalledWith("dice");
    ACTIONS["name-draw"]!({ chance } as unknown as HostTargets);
    expect(chance.mock.calls).toEqual([["dice"], ["draw"]]);
    expect(() => ACTIONS["dice"]!({} as unknown as HostTargets)).not.toThrow();
  });
});

describe("OH17 : Photo dans les outils de classe", () => {
  it("Photo : icône Lucide, indice en mots de tous les jours, gestionnaire branché ; OJ61 : Enregistrer livré à côté", () => {
    expect(ACTION_TABLE["photo"]?.label).toBe("Photo");
    expect(ACTION_ICONS["photo"]).toBe("camera");
    expect(CLASS_TOOLS.find((c) => c.item.id === "photo")?.hint).toBe("une partie de la page en image");
    const photo = vi.fn();
    ACTIONS["photo"]!({ photo } as unknown as HostTargets);
    expect(photo).toHaveBeenCalledTimes(1);
    expect(() => ACTIONS["photo"]!({} as HostTargets)).not.toThrow();
    expect(Object.hasOwn(ACTION_TABLE, "record")).toBe(true);
  });
});

describe("OJ61 : Enregistrer dans les outils de classe", () => {
  it("Enregistrer : icône Lucide video, indice en mots de tous les jours, gestionnaire branché ; hôte partiel sans effet", () => {
    expect(ACTION_TABLE["record"]?.label).toBe("Enregistrer");
    expect(ACTION_ICONS["record"]).toBe("video");
    expect(ICONS["video"]).toBeDefined();
    expect(CLASS_TOOLS.find((c) => c.item.id === "record")?.hint).toBe("le tableau en vidéo");
    const record = vi.fn();
    ACTIONS["record"]!({ record } as unknown as HostTargets);
    expect(record).toHaveBeenCalledTimes(1);
    expect(() => ACTIONS["record"]!({} as HostTargets)).not.toThrow();
  });
  it("classToolsOf cache les vignettes que le moteur ne sait pas faire, sans déplacer les autres", () => {
    const ids = classToolsOf("classe", new Set(["record"])).map((c) => c.item.id);
    expect(ids).toHaveLength(16);
    expect(ids.slice(-3)).toEqual(["photo", "sticky-note", "frame"]);
    expect(classToolsOf("classe").map((c) => c.item.id)).toContain("record");
  });
});
