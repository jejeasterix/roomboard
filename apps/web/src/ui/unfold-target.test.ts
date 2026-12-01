import { describe, expect, it } from "vitest";
import { createUnfoldTarget } from "./unfold-target";

describe("OH49 M14 : dernière valeur demandée du dépliage", () => {
  it("OH49 M14 → → rapides pendant une écriture asynchrone : deux pas, pas un seul", async () => {
    const t = createUnfoldTarget();
    let release!: () => void;
    const slow = new Promise<void>((r) => { release = r; });
    const asked: number[] = [];
    const write = (v: number): Promise<void> => { asked.push(v); return slow; };
    const p1 = t.step(0, 1, write); // le réglage écrit reste à 0 pendant toute l'écriture
    const p2 = t.step(0, 1, write);
    const p3 = t.step(0, -1, write);
    expect(asked).toEqual([0.25, 0.5, 0.25]);
    release();
    await Promise.all([p1, p2, p3]);
    expect(t.step(0.25, 1, async () => undefined)).toBeDefined();
    expect(asked).toHaveLength(3);
  });
  it("OH49 M14 une demande d'animation ou de réglette devient la base du pas suivant ; bornes 0 et 1", async () => {
    const t = createUnfoldTarget();
    const noop = async (): Promise<void> => undefined;
    const asked: number[] = [];
    const write = async (v: number): Promise<void> => { asked.push(v); };
    void t.track(1, new Promise<void>(() => undefined)); // dépliage animé en cours, jamais fini
    await t.step(0, 1, write);
    await t.step(0, -1, write);
    expect(asked).toEqual([1, 0.75]);
    void noop;
  });
});
