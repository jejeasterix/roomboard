import { describe, expect, it } from "vitest";
import { createAssetStore } from "../core/asset-store";
import { encodePngSync } from "../platform/png-encode";
import { withPngText } from "../platform/png-text";
import { CHART_KEY, encodeChart, type ChartSpec } from "./chart-file";
import { createChartLinks } from "./chart-links";

const spec: ChartSpec = { v: 1, table: "t1", type: "camembert", titre: "", noms: ["a"], valeurs: [1] };

describe("createChartLinks · index (OK16)", () => {
  it("diagramme.png lu une fois, abonnés prévenus ; autre nom : null sans lecture", async () => {
    const assets = createAssetStore();
    const png = withPngText(encodePngSync(1, 1, 3, new Uint8Array(3)), CHART_KEY, encodeChart(spec));
    const id = await assets.put(new Blob([png as BlobPart]));
    const names: Record<string, string> = { [id]: "diagramme.png", other: "photo.png" };
    const doc = { asset: (a: string) => (names[a] ? { id: a, name: names[a]!, mime: "image/png", size: 1 } : null), element: () => null, elementIdsOfKind: () => [] };
    const links = createChartLinks({ doc: doc as never, assets });
    let calls = 0;
    const arrived = new Promise<void>((done) => links.onChange(() => { calls++; done(); }));
    expect(links.peek("other")).toBeNull();
    expect(links.peek(id)).toBeUndefined();
    await arrived;
    expect(links.peek(id)).toEqual(spec);
    expect(calls).toBe(1);
  });
});
