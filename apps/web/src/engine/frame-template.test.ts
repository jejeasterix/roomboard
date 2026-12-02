// OI68 (T2, D29) : le gabarit du cadre embarqué est celui de la fixture du cœur, et se lit par chaque cœur.
import { describe, expect, it } from "vitest";
import { realCore } from "../test-support/real-core";
import { FRAME_RBITEM_BASE64, FRAME_TEMPLATE_IDS, frameTemplateFor } from "./frame-template";

// `apps/web` n'a pas `@types/node` : `node:fs` par import dynamique typé localement (patron de `wasm-core.contract.test.ts`).
interface NodeFs { readFileSync(p: URL): Uint8Array }
const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;
const fixture = new URL("../../../../crates/roomboard-core/tests/fixtures/cadre-modele.rbitem", import.meta.url);

describe("OI68 gabarit du cadre", () => {
  it("OI68 FRAME_RBITEM_BASE64 décode les octets de cadre-modele.rbitem", () => {
    const bytes = Uint8Array.from(atob(FRAME_RBITEM_BASE64), (c) => c.charCodeAt(0));
    expect(bytes.length).toBeGreaterThan(0);
    expect(bytes).toEqual(new Uint8Array(fs.readFileSync(fixture)));
  });

  it("OI68 frameTemplateFor(realCore) : trois cadres aux ids fixes, boîtes 1×1, 210×297, 297×210, même objet au second appel", () => {
    const tpl = frameTemplateFor(realCore);
    const page = tpl.pageIds()[0] ?? "";
    expect([...tpl.elementIdsOfKind(page, "frame")].sort()).toEqual(Object.values(FRAME_TEMPLATE_IDS).sort());
    const boxes = [
      [FRAME_TEMPLATE_IDS.free, 1, 1],
      [FRAME_TEMPLATE_IDS.portrait, 210, 297],
      [FRAME_TEMPLATE_IDS.landscape, 297, 210],
    ] as const;
    for (const [id, w, h] of boxes) {
      // Un cadre est un inconnu : la vue n'a ni forme propre ni nom (D27).
      expect(tpl.element(id)).toEqual({ id, kind: "unknown", transform: [1, 0, 0, 1, 0, 0], unknown: { sourceKind: "frame", w, h } });
    }
    expect(frameTemplateFor(realCore)).toBe(tpl);
  });
});
