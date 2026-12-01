import { describe, expect, it } from "vitest";
import { createUnfoldTarget } from "./unfold-target";

describe("OH49 M14 : dernière valeur demandée du dépliage, par solide", () => {
  it("OH49 M14 → → rapides pendant une écriture asynchrone : deux pas, pas un seul", async () => {
    const t = createUnfoldTarget();
    let release!: () => void;
    const slow = new Promise<void>((r) => { release = r; });
    const asked: number[] = [];
    const write = (v: number): Promise<void> => { asked.push(v); return slow; };
    const p1 = t.step("a", 0, 1, write); // le réglage écrit reste à 0 pendant toute l'écriture
    const p2 = t.step("a", 0, 1, write);
    const p3 = t.step("a", 0, -1, write);
    expect(asked).toEqual([0.25, 0.5, 0.25]);
    release();
    await Promise.all([p1, p2, p3]);
    expect(asked).toHaveLength(3);
    expect(t.current("a")).toBeNull();
    const after: number[] = [];
    await t.step("a", 0.5, 1, async (v) => { after.push(v); }); // cible oubliée : part du réglage écrit (0,5), pas de la dernière demande (0,25)
    expect(after).toEqual([0.75]);
  });
  it("OH49 M14 une demande d'animation ou de réglette devient la base du pas suivant ; bornes 0 et 1", async () => {
    const t = createUnfoldTarget();
    const asked: number[] = [];
    const write = async (v: number): Promise<void> => { asked.push(v); };
    void t.track("a", 1, new Promise<void>(() => undefined)); // dépliage animé en cours, jamais fini
    const a = t.step("a", 0, 1, write); // 1 + 0,25 borné à 1
    const b = t.step("a", 0, -1, write); // part de la demande en cours (1), pas du réglage écrit (0)
    await Promise.all([a, b]);
    expect(asked).toEqual([1, 0.75]);
  });
  it("OH49 M14 la cible n'est rendue que pour son solide ; un pas sur un autre solide part de son réglage écrit", async () => {
    const t = createUnfoldTarget();
    void t.track("a", 1, new Promise<void>(() => undefined));
    expect(t.current("a")).toBe(1);
    expect(t.current("b")).toBeNull();
    const asked: number[] = [];
    await t.step("b", 0, 1, async (v) => { asked.push(v); });
    expect(asked).toEqual([0.25]);
  });
});
