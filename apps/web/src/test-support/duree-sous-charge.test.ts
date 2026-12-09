import { describe, expect, it } from "vitest";
import { dureeSousLimite } from "./duree-sous-charge";

// Ligne 376 : la garde de charge des tests à seuil de temps. Charges simulées, aucune attente réelle.
const sansDormir = { dormir: async () => {}, pasMs: 1, maxMs: 10 };
const charges = (...c: Array<number | null>) => {
  let i = 0;
  return () => c[Math.min(i++, c.length - 1)] ?? null;
};

describe("dureeSousLimite : garde de charge d'un test à seuil de temps", () => {
  it("dans le seuil : vert, même sous charge haute", async () => {
    expect(await dureeSousLimite(100, () => 5, { ...sansDormir, lireCharge: () => 20 })).toBe(5);
  });
  it("rouge sous charge basse (< 6) : reste rouge, sans rejeu", async () => {
    let appels = 0;
    await expect(dureeSousLimite(100, () => (appels++, 500), { ...sansDormir, lireCharge: () => 2 })).rejects.toThrow(/\(sous 6\) : rouge/);
    expect(appels).toBe(1);
  });
  it("rouge à 6 ou plus puis charge revenue sous 6 : rejoué une fois, vert si le rejeu passe", async () => {
    const durees = [500, 50];
    let appels = 0;
    // Lectures : avant et après la 1re mesure (haute), puis l'attente (basse), puis la 2e mesure (basse).
    const ok = await dureeSousLimite(100, () => durees[appels++]!, { ...sansDormir, lireCharge: charges(9, 9, 1, 1, 1) });
    expect(ok).toBe(50);
    expect(appels).toBe(2);
  });
  it("rouge à 6 ou plus et charge qui ne redescend pas : NON CONCLUANT, jamais un vert", async () => {
    let appels = 0;
    await expect(dureeSousLimite(100, () => (appels++, 500), { ...sansDormir, lireCharge: () => 12 })).rejects.toThrow(/NON CONCLUANT/);
    expect(appels).toBe(1);
  });
  it("rouge rejoué encore rouge : sous charge basse reste rouge, sous charge haute NON CONCLUANT", async () => {
    await expect(dureeSousLimite(100, () => 500, { ...sansDormir, lireCharge: charges(9, 9, 1, 1, 1) })).rejects.toThrow(/rouge après un rejeu/);
    await expect(dureeSousLimite(100, () => 500, { ...sansDormir, lireCharge: charges(9, 9, 1, 8, 8) })).rejects.toThrow(/NON CONCLUANT/);
  });
  it("charge illisible : rouge reste rouge (comme les essais navigateur)", async () => {
    await expect(dureeSousLimite(100, () => 500, { ...sansDormir, lireCharge: () => null })).rejects.toThrow(/\(sous 6\) : rouge/);
  });
});
