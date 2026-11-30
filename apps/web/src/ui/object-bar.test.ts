import { describe, expect, it, vi } from "vitest";
import type { ToolbarHost } from "../app/toolbar-host";
import type { ToolbarView } from "./item-state";
import { OBJECT_ACTIONS, objectActionLook, objectActionShown, playObjectAction } from "./object-bar";

const base: ToolbarView = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["a"], selectionUnits: 1 };
const shown = (v: ToolbarView): string[] => OBJECT_ACTIONS.filter((a) => objectActionShown(a.id, v)).map((a) => a.id);

describe("actions de la barre d'objet (OG41, D19)", () => {
  it("ordre : principales puis « … » (Premier plan, Arrière-plan, Exporter la sélection)", () => {
    expect(OBJECT_ACTIONS.filter((a) => !a.more).map((a) => a.id)).toEqual(["duplicate", "copy", "paste", "group", "ungroup", "image", "mirror", "hide", "angles", "rotation-center", "keep-original", "delete"]);
    expect(OBJECT_ACTIONS.filter((a) => a.more).map((a) => a.label)).toEqual(["Premier plan", "Arrière-plan", "Exporter la sélection", "Reconnaître le texte", "Retirer le centre"]);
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
    expect((host.selection as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["duplicate", "copy", "paste", "group", "ungroup", "mirror", "hide", "angles", "rotation-center", "keep-original", "delete", "export", "remove-center"]);
    expect((host.runAction as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["layer-front", "layer-back"]);
    expect(host.imagePanel).toHaveBeenCalledTimes(1);
  });
});

describe("OH47 barre de l'élément : angles, centre de rotation", () => {
  const by = (id: string) => OBJECT_ACTIONS.find((a) => a.id === id)!;
  it("OH47 ordre : … Symétrique, Cacher, Angles, Centre de rotation, Garder la figure de départ, Supprimer ; « Retirer le centre » dans « … »", () => {
    expect(OBJECT_ACTIONS.filter((a) => !a.more).map((a) => a.label).slice(6)).toEqual(["Symétrique", "Cacher", "Angles", "Centre de rotation", "Garder la figure de départ", "Supprimer"]);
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
