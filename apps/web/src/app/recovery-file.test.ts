import { describe, expect, it } from "vitest";
import { decodeRecovery, encodeRecovery, NewerRecoveryError } from "./recovery-file";

const doc = {
  header: { name: "Leçon é.roomboard", pages: 3, media: [{ id: "a".repeat(64), mime: "image/png", size: 3 }], file: true },
  manifest: new Uint8Array([1, 2]),
  ybin: new Uint8Array([3, 4, 5]),
};

describe("fichier d'une copie de reprise (OT34, C1)", () => {
  it("aller et retour", async () => {
    expect(await decodeRecovery(await encodeRecovery(doc))).toEqual(doc);
  });
  it("un octet changé, une fin coupée ou un autre fichier : refus avant toute lecture par le cœur", async () => {
    const good = await encodeRecovery(doc);
    const flipped = good.slice();
    flipped[40] = flipped[40]! ^ 1;
    for (const bad of [flipped, good.subarray(0, good.length - 1), new Uint8Array(), new Uint8Array(200)]) await expect(decodeRecovery(bad)).rejects.toThrow("copie abîmée");
  });
  it("version plus récente : distinguée d'une copie abîmée, pour être gardée", async () => {
    const next = (await encodeRecovery(doc)).slice();
    next[9] = 2;
    await expect(decodeRecovery(next)).rejects.toBeInstanceOf(NewerRecoveryError);
  });
});
