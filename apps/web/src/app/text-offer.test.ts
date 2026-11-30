import { describe, expect, it } from "vitest";
import { createTextOffer } from "./text-offer";

describe("pont de la proposition de reconnaître le texte (OI77, D12)", () => {
  it("fermé au départ ; show l'ouvre, close le ferme", () => {
    const o = createTextOffer();
    expect(o.open()).toBe(false);
    o.show();
    expect(o.open()).toBe(true);
    o.close();
    expect(o.open()).toBe(false);
  });
  it("show deux fois : une seule proposition, une fois fermée elle ne revient pas seule", () => {
    const o = createTextOffer();
    o.show();
    o.show();
    o.close();
    expect(o.open()).toBe(false);
  });
});
