import { describe, expect, it, vi } from "vitest";
import { realCore, realWasm } from "../test-support/real-core";
import { CoreLostError, isCorePanic } from "./panic";

const NOW = "2026-12-23T12:00:00Z";
const thrown = (f: () => unknown): unknown => {
  try {
    f();
  } catch (e) {
    return e;
  }
  return null;
};

/** Appel du vrai module coupé en route : la création de l'objet rendu lève, et l'emprunt du document n'est jamais rendu,
 *  exactement comme après une panique (`panic = abort` en Wasm : aucun nettoyage). */
function cutShort(f: () => unknown): unknown {
  const real = globalThis.Object;
  const broken = function () {
    throw new Error("coupé");
  };
  globalThis.Object = broken as unknown as ObjectConstructor;
  try {
    f();
  } catch (e) {
    return e;
  } finally {
    globalThis.Object = real;
  }
  return null;
}

describe("panique du cœur (OS4, R7-1)", () => {
  function board() {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const id = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 4 }, fill: null }).ids[0]!;
    return { doc, id };
  }
  it("lecture coupée en route : l'enregistrement marche encore, le travail est dans le fichier", () => {
    const { doc, id } = board();
    expect(cutShort(() => doc.element(id))).toMatchObject({ message: "coupé" });
    const back = realCore.load(doc.save(NOW, "0.1.0"));
    expect(back.elementIds(back.pageIds()[0]!)).toEqual([id]);
    expect(doc.saveParts(NOW, "0.1.0")).toHaveLength(2);
    // Écrire, en revanche, lève l'erreur d'emprunt : reconnue comme une panique.
    expect(isCorePanic(thrown(() => doc.apply({ type: "Delete", ids: [id] })))).toBe(true);
  });
  // OS8 : l'écriture coupée garde l'emprunt exclusif ; sans la poignée de secours, `save` lève l'erreur d'emprunt pour toujours.
  it("écriture coupée en route : dite, puis le document revient à sa dernière écriture finie, enregistrable et modifiable", () => {
    const { doc, id } = board();
    const page = doc.pageIds()[0]!;
    const shape = { type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 4 }, fill: null } as const;
    const v = doc.version();
    expect(cutShort(() => doc.apply(shape))).toMatchObject({ message: "coupé" });
    expect(isCorePanic(thrown(() => doc.apply({ type: "Delete", ids: [id] })))).toBe(true);
    const ids = doc.elementIds(page);
    expect(ids).toHaveLength(2);
    expect(ids).toContain(id);
    expect(doc.version()).toBeGreaterThan(v); // l'onglet reste « modifié »
    expect(realCore.load(doc.save(NOW, "0.1.0")).elementIds(page)).toEqual(ids);
    expect(doc.saveParts(NOW, "0.1.0")).toHaveLength(2);
    const added = doc.apply(shape).ids[0]!;
    expect(doc.undo().full).toBe(true);
    expect(doc.elementIds(page)).not.toContain(added);
    doc.free();
  });
  // Panique dans une transaction : yrs garde son verrou et la poignée ne rend rien (prouvé côté Rust,
  // `rescue_opens_the_last_finished_write`) ; ici, ce que la page reçoit alors.
  it("écriture coupée dans une transaction : l'erreur dit que le document est perdu", () => {
    const { doc, id } = board();
    cutShort(() => doc.apply({ type: "Delete", ids: [id] }));
    const open = vi.spyOn(realWasm.Rescue.prototype, "open").mockReturnValue(undefined);
    try {
      const e = thrown(() => doc.apply({ type: "Delete", ids: [id] }));
      expect(e).toBeInstanceOf(CoreLostError);
      expect(isCorePanic(e)).toBe(true);
      expect(isCorePanic(thrown(() => doc.save(NOW, "0.1.0")))).toBe(true);
    } finally {
      open.mockRestore();
    }
  });
  it("déroutement du module : reconnu", () => {
    expect(isCorePanic(new WebAssembly.RuntimeError("unreachable"))).toBe(true);
  });
  it("un refus ordinaire du cœur n'est pas une panique", () => {
    const { doc } = board();
    const e = thrown(() => doc.apply({ type: "RemovePage", page: doc.pageIds()[0]! }));
    expect(e).toBeInstanceOf(Error);
    expect(isCorePanic(e)).toBe(false);
  });
});
