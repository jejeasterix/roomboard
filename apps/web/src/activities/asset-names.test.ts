import { describe, expect, it } from "vitest";
import { isActivityOrWebAssetName } from "./asset-names";

describe("isActivityOrWebAssetName", () => {
  it("admet page-web.png, bloc-de-code.png et activite.png", () => {
    expect(isActivityOrWebAssetName("page-web.png")).toBe(true);
    expect(isActivityOrWebAssetName("bloc-de-code.png")).toBe(true);
    expect(isActivityOrWebAssetName("activite.png")).toBe(true);
  });
  it("refuse une image ordinaire, un nom vide ou proche", () => {
    expect(isActivityOrWebAssetName("photo.png")).toBe(false);
    expect(isActivityOrWebAssetName("")).toBe(false);
    expect(isActivityOrWebAssetName("Activite.png")).toBe(false);
    expect(isActivityOrWebAssetName("activite.png.jpg")).toBe(false);
  });
});
