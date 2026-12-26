import { describe, expect, it } from "vitest";
import { rollDice } from "../random";
import { request, seeded, TABLE, windowBox } from "../../test-support/dice-throws";
import { mulQuat, shapeOf, type Quat } from "./shapes";
import { planThrow, poseAt, throwTries, topFace, type Pose } from "./throw";

describe("OT76 : le jet", () => {
  it("même hasard, même jet", () => {
    const a = planThrow(request(["d6", "d20"], seeded(5)))!;
    const b = planThrow(request(["d6", "d20"], seeded(5)))!;
    expect(a.frames).toEqual(b.frames);
  });
  it("le doigt donne le sens et la force : loin à droite d'un geste vif, moins loin d'un geste lent", () => {
    const run = (speed: number) => {
      let sum = 0;
      for (let i = 1; i <= 40; i++) {
        const p = planThrow(request(["d6"], seeded(i), { boxes: [], launch: { from: { x: -4, y: 0 }, velocity: { x: speed, y: 0 } } }))!;
        const early = poseAt(p, 0, 0.15).pos;
        expect(early[0]).toBeGreaterThan(-4);
        sum += early[0] + 4;
      }
      return sum / 40;
    };
    expect(run(24)).toBeGreaterThan(run(8) * 1.8);
  });
  it("un dé seul se relance de sa place et de sa pose, les autres ne bougent pas", () => {
    const random = seeded(9);
    const first = planThrow(request(["d6", "d6", "d20"], random))!;
    const at = [0, 1, 2].map((i) => poseAt(first, i, first.duration));
    const kinds = ["d6", "d6", "d20"] as const;
    const table = TABLE(kinds);
    for (let n = 0; n < 50; n++) {
      const face = rollDice([20], random)[0]!;
      const p = planThrow({
        dice: [{ kind: "d20", face, start: at[2]! }], still: [{ kind: "d6", pose: at[0]! }, { kind: "d6", pose: at[1]! }],
        table, boxes: [windowBox(kinds)], launch: { from: { x: at[2]!.pos[0], y: at[2]!.pos[1] }, hop: true }, random,
      })!;
      const s = poseAt(p, 0, 0);
      expect(Math.hypot(s.pos[0] - at[2]!.pos[0], s.pos[1] - at[2]!.pos[1], s.pos[2] - at[2]!.pos[2])).toBeLessThan(0.05);
      const q = mulQuat(s.quat, at[2]!.quat.map((v, i) => (i < 3 ? -v : v)) as unknown as Quat);
      expect(Math.abs(q[3])).toBeGreaterThan(0.999);
      expect(topFace("d20", poseAt(p, 0, p.duration).quat)).toBe(face);
    }
  });
  it("mouvement crédible : aucun dé ne gagne d'énergie, ne traverse la table ni un autre dé", () => {
    for (let n = 1; n <= 40; n++) {
      const p = planThrow(request(["d6", "d6", "d20", "d8"], seeded(n)))!;
      const past: number[] = [];
      for (let t = 0; t < p.duration - 0.02; t += 1 / 60) {
        const [from, to] = [t, t + 1 / 120].map((x) => p.dice.map((_, i) => poseAt(p, i, x))) as [Pose[], Pose[]];
        const [now, next] = [from, to].map((l) => l.map((x) => x.pos)) as [Pose["pos"][], Pose["pos"][]];
        const energy = p.dice.reduce((a, d, i) => {
          const v = [0, 1, 2].map((c) => (next[i]![c]! - now[i]![c]!) * 120);
          const s = shapeOf(d.kind);
          const q = from[i]!.quat;
          const half = Math.acos(Math.min(1, Math.abs(mulQuat(to[i]!.quat, [-q[0], -q[1], -q[2], q[3]])[3])));
          return a + s.mass * (44 * now[i]![2] + (v[0]! ** 2 + v[1]! ** 2 + v[2]! ** 2) / 2) + (Math.max(...s.inertia) * (half * 240) ** 2) / 2;
        }, 0);
        expect(energy).toBeLessThan((past.length === 0 ? Infinity : Math.max(...past.slice(-3))) * 1.02 + 1); // une image à cheval sur un choc lit trop peu
        past.push(energy);
        now.forEach((a, i) => {
          const h = shapeOf(p.dice[i]!.kind).height;
          expect(a[2]).toBeGreaterThan(h - 0.09);
          now.slice(i + 1).forEach((b, j) => expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThan((h + shapeOf(p.dice[i + 1 + j]!.kind).height) * 0.86));
        });
      }
    }
  }, 60_000); // calcul long, aucune durée jugée : le délai par défaut tombait sous charge
  it("les chocs sont relevés, avec leur force et leur moment : sur la table et entre dés, plus forts au début", () => {
    const p = planThrow(request(["d6", "d6"], seeded(3)))!;
    expect(p.impacts.length).toBeGreaterThan(3);
    expect(p.impacts.some((h) => h.on === "table")).toBe(true);
    expect(Array.from({ length: 30 }, (_, i) => planThrow(request(["d6", "d6", "d6", "d6"], seeded(i + 1)))!).some((q) => q.impacts.some((h) => h.on === "die"))).toBe(true);
    expect(p.impacts.every((h) => h.strength > 0 && h.strength <= 1 && h.t <= p.duration)).toBe(true);
    const mean = (l: readonly { strength: number }[]) => l.reduce((a, h) => a + h.strength, 0) / l.length;
    const mid = Math.floor(p.impacts.length / 2);
    expect(mean(p.impacts.slice(0, mid))).toBeGreaterThan(mean(p.impacts.slice(mid)));
  });
  it("le calcul rend la main entre deux mouvements", () => {
    const tries = throwTries(request(["d6", "d6"], seeded(1), { boxes: [{ x0: -99, x1: 99, y0: -99, y1: 99 }] }));
    for (let i = 0; i < 20; i++) expect(tries.next()).toEqual({ done: false, value: undefined });
  });
  it("aucune place libre : aucun jet", () => {
    expect(planThrow(request(["d6", "d6"], seeded(1), { boxes: [{ x0: -99, x1: 99, y0: -99, y1: 99 }] }))).toBeNull();
  });
});
