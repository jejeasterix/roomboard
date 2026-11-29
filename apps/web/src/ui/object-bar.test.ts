import { describe, expect, it, vi } from "vitest";
import type { ToolbarHost } from "../app/toolbar-host";
import type { ToolbarView } from "./item-state";
import { OBJECT_ACTIONS, objectActionLook, objectActionShown, playObjectAction } from "./object-bar";

const base: ToolbarView = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["a"], selectionUnits: 1 };
const shown = (v: ToolbarView): string[] => OBJECT_ACTIONS.filter((a) => objectActionShown(a.id, v)).map((a) => a.id);

describe("actions de la barre d'objet (OG41, D19)", () => {
  it("ordre : principales puis « … » (Premier plan, Arrière-plan, Exporter la sélection)", () => {
    expect(OBJECT_ACTIONS.filter((a) => !a.more).map((a) => a.id)).toEqual(["duplicate", "copy", "paste", "group", "ungroup", "image", "mirror", "hide", "delete"]);
    expect(OBJECT_ACTIONS.filter((a) => a.more).map((a) => a.label)).toEqual(["Premier plan", "Arrière-plan", "Exporter la sélection"]);
  });
  it("seuls les boutons utiles : Coller avec presse-papiers, Grouper dès deux unités, Dégrouper avec un groupe, Image seule", () => {
    expect(shown(base)).toEqual(["duplicate", "copy", "delete", "layer-front", "layer-back", "export"]);
    expect(shown({ ...base, canPaste: true })).toContain("paste");
    expect(shown({ ...base, selection: ["a", "b"], selectionUnits: 2 })).toContain("group");
    expect(shown({ ...base, selectionGrouped: true })).toContain("ungroup");
    expect(shown({ ...base, selectionImage: "a" })).toContain("image");
    expect(shown({ ...base, selection: [] })).toEqual([]);
  });
  it("OG73 : Symétrique avec des lignes candidates (mirrorable), Cacher sans tableau, média ni 3D (hideable) ; sans sélection : ni l'un ni l'autre", () => {
    expect(shown({ ...base, mirrorable: true, hideable: true })).toEqual(["duplicate", "copy", "mirror", "hide", "delete", "layer-front", "layer-back", "export"]);
    expect(shown({ ...base, mirrorable: false, hideable: false })).toEqual(["duplicate", "copy", "delete", "layer-front", "layer-back", "export"]);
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
    expect((host.selection as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["duplicate", "copy", "paste", "group", "ungroup", "mirror", "hide", "delete", "export"]);
    expect((host.runAction as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["layer-front", "layer-back"]);
    expect(host.imagePanel).toHaveBeenCalledTimes(1);
  });
});
