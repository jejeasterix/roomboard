// OT76 : jets d'essai, communs aux trois fichiers qui jouent 1 000 jets par sorte (séparés pour tourner en parallèle).
import { expect, it } from "vitest";
import { DIE_KINDS, type DieKind } from "../chance/dice/kinds";
import { rotate, shapeOf } from "../chance/dice/shapes";
import { outline, planThrow, poseAt, tableFor, topFace, type ThrowPlan, type ThrowRequest } from "../chance/dice/throw";
import { rollDice, type RandomSource } from "../chance/random";

/** Suite reproductible (xorshift 32 bits). */
export function seeded(seed: number): RandomSource {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>>= 0);
  };
}
export const TABLE = (kinds: readonly DieKind[]) => tableFor(1280, 800, kinds);
/** Fenêtre des dés sur la table : 360 × 330 px en haut, au milieu. */
export const windowBox = (kinds: readonly DieKind[]) => {
  const u = TABLE(kinds).px;
  return { x0: -180 / u, x1: 180 / u, y1: (400 - 96) / u, y0: (400 - 426) / u };
};
export const request = (kinds: readonly DieKind[], random: RandomSource, extra: Partial<ThrowRequest> = {}): ThrowRequest => {
  const faces = rollDice(kinds.map((k) => DIE_KINDS[k].faces.length), random);
  return { dice: kinds.map((kind, i) => ({ kind, face: faces[i]! })), table: TABLE(kinds), boxes: [windowBox(kinds)], launch: { from: { x: 0, y: 2 } }, random, ...extra };
};
/** Défauts d'un jet fini : vide s'il est bon. */
export function faults(r: ThrowRequest, p: ThrowPlan): string[] {
  const out: string[] = [];
  const end = r.dice.map((_, i) => poseAt(p, i, p.duration));
  r.dice.forEach((d, i) => {
    const s = shapeOf(d.kind);
    if (topFace(d.kind, end[i]!.quat) !== d.face) out.push(`dé ${i} : face ${topFace(d.kind, end[i]!.quat)} au lieu de ${d.face}`);
    const tilt = rotate(end[i]!.quat, s.reads[d.face - 1]!.axis)[2];
    if (tilt < Math.cos(Math.PI / 360)) out.push(`dé ${i} : de travers`);
    if (Math.abs(end[i]!.pos[2] - s.height) > 0.02) out.push(`dé ${i} : pas posé sur la table`);
    const o = outline(r.table, d.kind, end[i]!);
    if (o.x0 < -r.table.w / 2 || o.x1 > r.table.w / 2 || o.y0 < -r.table.h / 2 || o.y1 > r.table.h / 2) out.push(`dé ${i} : hors de l'écran`);
    for (const b of r.boxes) if (o.x1 > b.x0 && o.x0 < b.x1 && o.y1 > b.y0 && o.y0 < b.y1) out.push(`dé ${i} : sous une fenêtre`);
  });
  return out;
}


export function thousandThrows(name: string, kinds: readonly DieKind[]): void {
  it(`${name}, 1 000 jets : la face montrée est la valeur tirée ; aucun dé de travers, sur un autre, hors de l'écran ni sous la fenêtre`, () => {
    const random = seeded(76);
    const bad: string[] = [];
    const seen = new Set<number>();
    let [none, short, long] = [0, Infinity, 0];
    for (let n = 0; n < 1000; n++) {
      const r = request(kinds, random);
      const p = planThrow(r);
      if (p === null) {
        none++;
        continue;
      }
      bad.push(...faults(r, p));
      seen.add(topFace(kinds.at(-1)!, poseAt(p, kinds.length - 1, p.duration).quat));
      short = Math.min(short, p.duration);
      long = Math.max(long, p.duration);
    }
    expect(bad).toEqual([]);
    expect(none).toBe(0);
    expect(seen.size).toBe(DIE_KINDS[kinds.at(-1)!].faces.length);
    expect(short).toBeGreaterThanOrEqual(1.35);
    expect(long).toBeLessThanOrEqual(3.2);
  }, 300_000);
}
