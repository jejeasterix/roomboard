import { describe, expect, it, vi } from "vitest";
import type { ToolbarHost } from "../app/toolbar-host";
import type { ToolbarView } from "./item-state";
import { OBJECT_ACTIONS, objectActionLook, objectActionShown, playObjectAction } from "./object-bar";

const base: ToolbarView = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["a"], selectionUnits: 1 };
const shown = (v: ToolbarView): string[] => OBJECT_ACTIONS.filter((a) => objectActionShown(a.id, v)).map((a) => a.id);

describe("actions de la barre d'objet (OG41, D19)", () => {
  it("ordre : principales puis « … » (Premier plan, Arrière-plan, Exporter la sélection)", () => {
    expect(OBJECT_ACTIONS.filter((a) => !a.more).map((a) => a.id)).toEqual(["chart", "duplicate", "copy", "paste", "group", "ungroup", "frame-unwrap", "frame-rename", "frame-present", "image", "open-page", "web-card-image", "edit-block", "edit-activity", "chart-bars", "chart-pie", "mirror", "hide", "hide-cells", "show-cells", "break-blocks", "group-blocks", "angles", "rotation-center", "keep-original", "to-shape", "delete"]);
    expect(OBJECT_ACTIONS.filter((a) => a.more).map((a) => a.label)).toEqual(["Mettre dans un cadre", "Premier plan", "Arrière-plan", "Exporter la sélection", "Reconnaître le texte", "Cacher l'image d'origine", "Retirer le centre"]);
  });
  it("OH48 : « Casser » et « Faire une dizaine » ont chacun leur icône, distincte de Grouper et Dégrouper", () => {
    const icon = (id: string): string => OBJECT_ACTIONS.find((a) => a.id === id)!.icon;
    const four = ["group", "ungroup", "break-blocks", "group-blocks"].map(icon);
    expect(new Set(four).size).toBe(4);
  });
  it("seuls les boutons utiles : Coller avec presse-papiers, Grouper dès deux unités, Dégrouper avec un groupe, Image seule", () => {
    expect(shown(base)).toEqual(["duplicate", "copy", "rotation-center", "delete", "layer-front", "layer-back", "export"]);
    expect(shown({ ...base, canPaste: true })).toContain("paste");
    expect(shown({ ...base, selection: ["a", "b"], selectionUnits: 2 })).toContain("group");
    expect(shown({ ...base, selectionGrouped: true })).toContain("ungroup");
    expect(shown({ ...base, selectionImage: "a" })).toContain("image");
    expect(shown({ ...base, selection: [] })).toEqual([]);
  });
  it("OG73 : Symétrique avec des lignes candidates (mirrorable), Cacher sans tableau, média ni 3D (hideable) ; sans sélection : ni l'un ni l'autre", () => {
    expect(shown({ ...base, mirrorable: true, hideable: true })).toEqual(["duplicate", "copy", "mirror", "hide", "rotation-center", "delete", "layer-front", "layer-back", "export"]);
    expect(shown({ ...base, mirrorable: false, hideable: false })).toEqual(["duplicate", "copy", "rotation-center", "delete", "layer-front", "layer-back", "export"]);
    expect(shown({ ...base, selection: [], mirrorable: true, hideable: true })).toEqual([]);
  });
  it("OG73 : apparence qui suit la vue : Montrer (œil) quand tout est caché, Symétrique pressé pendant le choix de l'axe", () => {
    const by = (id: string) => OBJECT_ACTIONS.find((a) => a.id === id)!;
    expect(objectActionLook(by("hide"), base)).toEqual({ label: "Cacher", icon: "eye-off", pressed: null });
    expect(objectActionLook(by("hide"), { ...base, selectionHidden: true })).toEqual({ label: "Montrer", icon: "eye", pressed: null });
    expect(objectActionLook(by("mirror"), base)).toEqual({ label: "Symétrique", icon: "flip-horizontal", pressed: false });
    expect(objectActionLook(by("mirror"), { ...base, mirroring: true })).toEqual({ label: "Symétrique", icon: "flip-horizontal", pressed: true });
    expect(objectActionLook(by("copy"), { ...base, mirroring: true })).toEqual({ label: "Copier", icon: "copy", pressed: null });
  });
  it("routes : sélection, runAction des calques, panneau d'image", () => {
    const host = { selection: vi.fn(), runAction: vi.fn(), imagePanel: vi.fn() } as unknown as ToolbarHost;
    for (const a of OBJECT_ACTIONS) playObjectAction(a.id, host);
    expect((host.selection as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["chart", "duplicate", "copy", "paste", "group", "ungroup", "open-page", "web-card-image", "edit-block", "edit-activity", "chart-bars", "chart-pie", "mirror", "hide", "hide-cells", "show-cells", "break-blocks", "group-blocks", "angles", "rotation-center", "keep-original", "to-shape", "delete", "export", "remove-center"]);
    expect((host.runAction as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["frame-wrap", "frame-unwrap", "frame-rename", "frame-present", "layer-front", "layer-back"]);
    expect(host.imagePanel).toHaveBeenCalledTimes(1);
  });
});

describe("OH48 barre de l'élément : cases ombrées", () => {
  it("OH48 M11 (#14) : « Tout cacher » et « Tout montrer » suivent les cases ombrées du tableau choisi ; joués par selection", () => {
    const v = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["t"] } as ToolbarView;
    expect(objectActionShown("hide-cells", { ...v, cellsToHide: true })).toBe(true);
    expect(objectActionShown("hide-cells", { ...v, cellsToHide: false })).toBe(false);
    expect(objectActionShown("show-cells", { ...v, cellsToShow: true })).toBe(true);
    expect(objectActionShown("show-cells", { ...v, selection: [], cellsToShow: true })).toBe(false);
    const selection = vi.fn();
    const host = { selection, runAction: vi.fn(), imagePanel: vi.fn() } as unknown as Pick<ToolbarHost, "selection" | "runAction" | "imagePanel">;
    playObjectAction("hide-cells", host);
    playObjectAction("show-cells", host);
    expect(selection.mock.calls).toEqual([["hide-cells"], ["show-cells"]]);
    expect(OBJECT_ACTIONS.filter((a) => a.id === "hide-cells" || a.id === "show-cells").map((a) => [a.label, a.icon, a.more])).toEqual([["Tout cacher", "eye-off", false], ["Tout montrer", "eye", false]]);
  });
});

describe("OH47 barre de l'élément : angles, centre de rotation", () => {
  const by = (id: string) => OBJECT_ACTIONS.find((a) => a.id === id)!;
  it("OH47 ordre : … Symétrique, Cacher, Angles, Centre de rotation, Garder la figure de départ, Supprimer ; « Retirer le centre » dans « … »", () => {
    expect(OBJECT_ACTIONS.filter((a) => !a.more).map((a) => a.label).slice(16)).toEqual(["Symétrique", "Cacher", "Tout cacher", "Tout montrer", "Casser", "Faire une dizaine", "Angles", "Centre de rotation", "Garder la figure de départ", "Convertir en forme", "Supprimer"]);
    expect(OBJECT_ACTIONS.filter((a) => a.more).map((a) => a.id).at(-1)).toBe("remove-center");
    expect([by("angles").icon, by("rotation-center").icon, by("keep-original").icon]).toEqual(["protractor", "locate-fixed", "copy-check"]);
  });
  it("OH47 montrés : Angles si angleable ; Centre de rotation avec une sélection ; Garder et Retirer le centre seulement avec un centre posé", () => {
    expect(shown(base)).not.toContain("angles");
    expect(shown({ ...base, angleable: true })).toContain("angles");
    expect(shown(base)).toContain("rotation-center");
    expect(shown({ ...base, selection: [] })).toEqual([]);
    expect(shown(base)).not.toContain("keep-original");
    expect(shown(base)).not.toContain("remove-center");
    const posed = shown({ ...base, centerPosed: true });
    expect(posed).toContain("keep-original");
    expect(posed).toContain("remove-center");
  });
  it("OH47 pressés : Angles (anglesShown), Centre de rotation (centering), Garder (keepOriginal)", () => {
    const on: ToolbarView = { ...base, anglesShown: true, centering: true, keepOriginal: true };
    expect([by("angles"), by("rotation-center"), by("keep-original")].map((x) => objectActionLook(x, on).pressed)).toEqual([true, true, true]);
    expect([by("angles"), by("rotation-center"), by("keep-original")].map((x) => objectActionLook(x, base).pressed)).toEqual([false, false, false]);
  });
  it("OH47 jeu : chaque bouton appelle host.selection(son id)", () => {
    const host = { selection: vi.fn(), runAction: vi.fn(), imagePanel: vi.fn() } as unknown as ToolbarHost;
    for (const id of ["angles", "rotation-center", "keep-original", "remove-center"] as const) playObjectAction(id, host);
    expect((host.selection as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["angles", "rotation-center", "keep-original", "remove-center"]);
  });
  it("OI68 cadre choisi seul : ni Cacher, ni Symétrique, ni Centre de rotation (sans effet sur un cadre) ; un objet : les trois", () => {
    const able = { ...base, mirrorable: true, hideable: true };
    expect(shown(able)).toEqual(expect.arrayContaining(["mirror", "hide", "rotation-center"]));
    const solo = shown({ ...able, frameSelected: true });
    for (const id of ["mirror", "hide", "rotation-center"]) expect(solo).not.toContain(id);
    expect(solo).toContain("frame-rename");
  });
  it("OI68 frame-rename montré pour un cadre seul ; frame-wrap si canWrap ; frame-unwrap si inFrame ; aucun grisé", () => {
    expect(shown(base)).not.toContain("frame-rename");
    expect(shown(base)).not.toContain("frame-wrap");
    expect(shown(base)).not.toContain("frame-unwrap");
    expect(shown({ ...base, frameSelected: true })).toContain("frame-rename");
    expect(shown(base)).not.toContain("frame-present");
    expect(shown({ ...base, frameSelected: true })).toContain("frame-present");
    expect(OBJECT_ACTIONS.find((x) => x.id === "frame-present")?.label).toBe("Présenter les cadres");
    expect(shown({ ...base, canWrap: true })).toContain("frame-wrap");
    expect(shown({ ...base, inFrame: true })).toContain("frame-unwrap");
    expect(shown({ ...base, selection: [], frameSelected: true, canWrap: true, inFrame: true })).toEqual([]);
    const by = (id: string) => OBJECT_ACTIONS.find((a) => a.id === id)!;
    expect([by("frame-wrap").label, by("frame-unwrap").label, by("frame-rename").label]).toEqual(["Mettre dans un cadre", "Retirer du cadre", "Renommer"]);
    expect(objectActionLook(by("frame-wrap"), base).pressed).toBeNull();
  });
      it("OH48 M10 (#32) : « Casser » et « Faire une dizaine / centaine » suivent les blocs choisis ; libellé selon la vue", () => {
        const v = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["u"] } as ToolbarView;
        expect(objectActionShown("break-blocks", { ...v, blocksBreak: true })).toBe(true);
        expect(objectActionShown("break-blocks", v)).toBe(false);
        expect(objectActionShown("group-blocks", { ...v, blocksGroup: "ten" })).toBe(true);
        expect(objectActionShown("group-blocks", { ...v, blocksGroup: null })).toBe(false);
        const g = OBJECT_ACTIONS.find((a) => a.id === "group-blocks")!;
        expect(objectActionLook(g, { ...v, blocksGroup: "ten" }).label).toBe("Faire une dizaine");
        expect(objectActionLook(g, { ...v, blocksGroup: "hundred" }).label).toBe("Faire une centaine");
        expect(OBJECT_ACTIONS.find((a) => a.id === "break-blocks")!.label).toBe("Casser");
        const selection = vi.fn();
        const host = { selection, runAction: vi.fn(), imagePanel: vi.fn() } as unknown as Pick<ToolbarHost, "selection" | "runAction" | "imagePanel">;
        playObjectAction("break-blocks", host);
        playObjectAction("group-blocks", host);
        expect(selection.mock.calls).toEqual([["break-blocks"], ["group-blocks"]]);
      });
    
});

describe("OI69 barre d'un élément web", () => {
  // État réel du moteur : une image web sélectionnée a `selectionWeb` rempli et `selectionImage` nul (engine.ts, OI69).
  const v = (selectionWeb: ToolbarView["selectionWeb"], selectionImage: string | null = selectionWeb === null ? "w" : null): ToolbarView =>
    ({ tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["w"], selectionImage, selectionWeb }) as ToolbarView;
  it("image web : pas d'Image, Ouvrir dans le navigateur (page), Modifier (bloc)", () => {
    const page = shown(v({ id: "w", type: "page", trusted: true }));
    expect(page).toContain("open-page");
    expect(page).not.toContain("image");
    expect(page).not.toContain("edit-block");
    const bloc = shown(v({ id: "w", type: "code", trusted: false }));
    expect(bloc).toContain("edit-block");
    expect(bloc).not.toContain("open-page");
    expect(bloc).not.toContain("image");
    expect(page).not.toContain("recognize-text");
    expect(bloc).not.toContain("recognize-text");
    expect(OBJECT_ACTIONS.find((a) => a.id === "open-page")!.label).toBe("Ouvrir dans le navigateur");
    expect(OBJECT_ACTIONS.find((a) => a.id === "edit-block")!.label).toBe("Modifier");
  });
  it("edit-activity : montrée pour une activité seule", () => {
    const l = shown(v({ id: "w", type: "activite", trusted: true, modele: "quiz" }));
    expect(l).toContain("edit-activity");
    expect(l).not.toContain("edit-block");
    expect(l).not.toContain("image");
    expect(l).not.toContain("open-page");
    expect(shown(v({ id: "w", type: "code", trusted: true }))).not.toContain("edit-activity");
    expect(OBJECT_ACTIONS.find((a) => a.id === "edit-activity")).toMatchObject({ label: "Modifier l'activité", icon: "pen-line", more: false });
    expect(OBJECT_ACTIONS.findIndex((a) => a.id === "edit-activity")).toBe(OBJECT_ACTIONS.findIndex((a) => a.id === "edit-block") + 1);
  });
  it("edit-activity : cachée pour une inconnue", () => {
    expect(shown(v({ id: "w", type: "activite", trusted: false }))).not.toContain("edit-activity");
  });
  it("image ordinaire : Image présente, rien de web", () => {
    const l = shown(v(null));
    expect(l).toContain("image");
    expect(l).toContain("recognize-text");
    expect(l).not.toContain("open-page");
    expect(l).not.toContain("edit-block");
  });
  it("Image de secours sur une page web seulement (ni bloc, ni image ordinaire)", () => {
    expect(shown(v({ id: "w", type: "page", trusted: true }))).toContain("web-card-image");
    expect(shown(v({ id: "w", type: "code", trusted: true }))).not.toContain("web-card-image");
    expect(shown(v(null))).not.toContain("web-card-image");
    const act = OBJECT_ACTIONS.find((a) => a.id === "web-card-image")!;
    expect([act.label, act.icon, act.more]).toEqual(["Image de secours", "id-card", false]);
    const host = { selection: vi.fn(), runAction: vi.fn(), imagePanel: vi.fn() } as unknown as ToolbarHost;
    playObjectAction("web-card-image", host);
    expect(host.selection).toHaveBeenCalledWith("web-card-image");
  });
});

describe("OI77 (D11) : Reconnaître le texte", () => {
  const by = OBJECT_ACTIONS.find((a) => a.id === "recognize-text");
  const base: ToolbarView = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["i"], selectionUnits: 1 };
  it("dans le menu « … », icône scan-text, seulement pour une image seule", () => {
    expect(by).toMatchObject({ label: "Reconnaître le texte", icon: "scan-text", more: true, shortcut: "recognize-text" });
    expect(objectActionShown("recognize-text", { ...base, selectionImage: "i" })).toBe(true);
    expect(objectActionShown("recognize-text", base)).toBe(false);
    expect(objectActionShown("recognize-text", { ...base, selection: [], selectionImage: null })).toBe(false);
  });
  it("jeu : relayé à host.recognizeText", () => {
    const host = { selection: vi.fn(), runAction: vi.fn(), imagePanel: vi.fn(), recognizeText: vi.fn() } as unknown as ToolbarHost;
    playObjectAction("recognize-text", host);
    expect(host.recognizeText).toHaveBeenCalledTimes(1);
  });
});

describe("OI77 (D16) : Cacher / Montrer l'image d'origine", () => {
  const act = OBJECT_ACTIONS.find((a) => a.id === "source-cover")!;
  const vue = (sourceCover: "shown" | "hidden" | null): ToolbarView => ({ selection: ["a"], sourceCover } as unknown as ToolbarView);
  it("montrée seulement quand la page porte un cache, dans « … »", () => {
    expect([objectActionShown("source-cover", vue(null)), objectActionShown("source-cover", vue("shown")), objectActionShown("source-cover", vue("hidden")), act.more]).toEqual([false, true, true, true]);
  });
  it("mots de tous les jours : le libellé suit l'état", () => {
    expect(objectActionLook(act, vue("shown")).label).toBe("Montrer l'image d'origine");
    expect(objectActionLook(act, vue("hidden")).label).toBe("Cacher l'image d'origine");
  });
  it("joue toggleSourceCover de l'hôte", () => {
    const toggleSourceCover = vi.fn();
    playObjectAction("source-cover", { toggleSourceCover } as never);
    expect(toggleSourceCover).toHaveBeenCalledTimes(1);
  });
});

describe("OH16 barre de l'élément : Convertir en forme", () => {
  it("OH16 : « Convertir en forme » montré seulement si toShape ; icône shapes ; joue selection(\"to-shape\")", () => {
    const action = OBJECT_ACTIONS.find((a) => a.id === "to-shape");
    expect(action).toMatchObject({ label: "Convertir en forme", icon: "shapes", more: false });
    expect(shown(base)).not.toContain("to-shape");
    expect(shown({ ...base, toShape: false })).not.toContain("to-shape");
    expect(shown({ ...base, toShape: true })).toContain("to-shape");
    expect(shown({ ...base, selection: [], toShape: true })).not.toContain("to-shape");
    const host = { selection: vi.fn(), runAction: vi.fn(), imagePanel: vi.fn() } as unknown as ToolbarHost;
    playObjectAction("to-shape", host);
    expect((host.selection as ReturnType<typeof vi.fn>).mock.calls).toEqual([["to-shape"]]);
    expect((host.runAction as ReturnType<typeof vi.fn>).mock.calls).toEqual([]);
  });
});

describe("OK16 (M16) : Diagramme, Barres, Camembert", () => {
  it("« Diagramme » en tête pour un tableau choisi seul (Maj+F10 puis Entrée) ; absent sinon", () => {
    const l = shown({ ...base, selectionTable: "t" });
    expect(l[0]).toBe("chart");
    expect(shown(base)).not.toContain("chart");
    expect(OBJECT_ACTIONS.find((a) => a.id === "chart")).toMatchObject({ label: "Diagramme", icon: "chart-column-big", more: false });
  });
  it("diagramme choisi : « Barres » et « Camembert », pressé selon le type ; ni « Image » ni « Reconnaître le texte »", () => {
    const v = { ...base, selectionChart: { id: "c", type: "camembert" as const } };
    const l = shown(v);
    expect(l).toContain("chart-bars");
    expect(l).toContain("chart-pie");
    expect(l).not.toContain("image");
    expect(l).not.toContain("recognize-text");
    const by = (id: string) => OBJECT_ACTIONS.find((a) => a.id === id)!;
    expect(objectActionLook(by("chart-pie"), v)).toEqual({ label: "Camembert", icon: "chart-pie", pressed: true });
    expect(objectActionLook(by("chart-bars"), v)).toEqual({ label: "Barres", icon: "chart-column-big", pressed: false });
    expect(shown(base)).not.toContain("chart-bars");
  });
});
