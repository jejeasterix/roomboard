import { describe, expect, it, vi } from "vitest";
import { ACTIONS, type HostTargets } from "./app/toolbar-host";
import { CLASS_TABS, CLASS_TOOLS, classToolsOf, ephemeralFade } from "./class-tools";
import { ACTION_TABLE, TOOL_TABLE } from "./toolbar";
import { ACTION_ICONS, ICONS, TOOL_ICONS } from "./ui/icons";

const items = (tab: "classe" | "maths") => classToolsOf(tab).map((c) => c.item);

describe("registre des outils de classe (OH12, DA-1)", () => {
  it("seize outils, dans l'ordre de la planche (OJ61 : Enregistrer juste après la Photo ; OH14 : le temps après Présenter ; OH13 : Rideau, Projecteur, Loupe à la suite ; OH15 : Dés, Tirage au sort ; OI69 : Page web ; OT37 : Bloc de code seulement au choix dans le profil ; OH16 : Note avant le Cadre ; OH17 : Photo avant la Note ; OI68 : Cadre en fin)", () => {
    expect(items("classe").map((i) => i.id)).toEqual(["present", "laser", "ephemeral-pen", "curtain", "spotlight", "magnifier", "timer", "stopwatch", "clock", "dice", "name-draw", "sticky-note", "frame", "photo", "web-page", "record"]);
    expect(items("classe").map((i) => i.label)).toEqual(["Présenter", "Pointeur laser", "Stylo éphémère", "Rideau", "Projecteur", "Loupe", "Minuteur", "Chronomètre", "Horloge", "Dés", "Tirage au sort", "Note", "Cadre", "Photo", "Page web", "Filmer le tableau"]);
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

// OI68 et OH16 tenaient des places fixes dans la planche ; OT58 (25/12/2026, maquette 2) les range par groupe.
describe("OI68, OH16 : le Cadre et la Note dans les outils de classe", () => {
  it("outils de l'onglet Classe seulement, avec leur libellé", () => {
    for (const [id, label] of [["frame", "Cadre"], ["sticky-note", "Note"]]) {
      expect(items("classe").find((i) => i.id === id)).toMatchObject({ kind: "tool", tool: id, label });
      expect(items("maths").some((i) => i.id === id)).toBe(false);
    }
  });
});

describe("OH45 : onglet « Maths » du registre", () => {
  it("OH45 (DA-5) : onglet « Maths » : Règle, Équerre, Rapporteur, Compas, Calculatrice, Polygone, Géoplan ; « Classe » par défaut inchangé", () => {
    expect(CLASS_TABS.map((t) => [t.id, t.label])).toEqual([["classe", "Classe"], ["maths", "Maths"]]);
    expect(items("maths").map((i) => [i.id, i.label])).toEqual([["ruler", "Règle"], ["set-square", "Équerre"], ["protractor", "Rapporteur"], ["compass", "Compas"], ["calculator", "Calculatrice"], ["polygon", "Polygone"], ["geoboard", "Géoplan"], ["times-table", "Table de multiplication"], ["number-line", "Droite graduée"], ["fractions", "Fractions"], ["base-ten", "Blocs de base dix"], ["money", "Monnaie"], ["solids", "Solides"], ["curve", "Courbe"], ["grid-zone", "Zone quadrillée"]]); // OK25 : + Zone quadrillée
    // OH49 : Solides, juste après Monnaie ; OK16 : Courbe, en fin d'onglet.
    expect(items("maths").at(-1)!.id).toBe("grid-zone");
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
    expect(ACTION_TABLE["record"]?.label).toBe("Filmer le tableau");
    expect(ACTION_ICONS["record"]).toBe("video");
    expect(ICONS["video"]).toBeDefined();
    expect(CLASS_TOOLS.find((c) => c.item.id === "record")?.hint).toBe("une vidéo à garder");
    const record = vi.fn();
    ACTIONS["record"]!({ record } as unknown as HostTargets);
    expect(record).toHaveBeenCalledTimes(1);
    expect(() => ACTIONS["record"]!({} as HostTargets)).not.toThrow();
  });
  it("classToolsOf cache les vignettes que le moteur ne sait pas faire, sans déplacer les autres", () => {
    const ids = classToolsOf("classe", new Set(["record"])).map((c) => c.item.id);
    expect(ids).toHaveLength(15);
    expect(ids.slice(-3)).toEqual(["frame", "photo", "web-page"]);
    expect(classToolsOf("classe").map((c) => c.item.id)).toContain("record");
  });
});

describe("OT58 (maquette 2) : la boîte de classe rangée en trois groupes", () => {
  it("Montrer, Animer, Ajouter à la page ; OT37 : « Bloc de code » n'y est plus, il reste une action à mettre dans une barre", () => {
    const by = (g: string) => classToolsOf("classe").filter((c) => c.group === g).map((c) => c.item.id);
    expect(CLASS_TOOLS.some((c) => c.item.id === "code-block")).toBe(false);
    expect(ACTION_TABLE["code-block"]?.label).toBe("Bloc de code");
    expect(by("Montrer")).toEqual(["present", "laser", "ephemeral-pen", "curtain", "spotlight", "magnifier"]);
    expect(by("Animer")).toEqual(["timer", "stopwatch", "clock", "dice", "name-draw"]);
    expect(by("Ajouter à la page")).toEqual(["sticky-note", "frame", "photo", "web-page", "record"]);
    expect(items("classe").map((i) => i.id)).toEqual(["present", "laser", "ephemeral-pen", "curtain", "spotlight", "magnifier", "timer", "stopwatch", "clock", "dice", "name-draw", "sticky-note", "frame", "photo", "web-page", "record"]);
  });
});
