import { describe, expect, it } from "vitest";
import { orbitPose, solidFaceLight } from "./model-view-three";

const CUBE_RADIUS = Math.sqrt(3) / 2;
const NORMALS: readonly (readonly [number, number, number])[] = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];
const deg = (d: number): number => (d * Math.PI) / 180;

/** Faces vues (normale du côté de la caméra) pour une vue : [éclairement, cosinus avec l'axe de la caméra]. */
function seen(yaw: number, pitch: number, aspect: number): { l: number; c: number }[] {
  const p = orbitPose({ yaw, pitch }, CUBE_RADIUS, aspect, 20);
  const d = Math.hypot(p.x, p.y, p.z);
  return NORMALS.map((n) => ({ n, c: (n[0] * p.x + n[1] * p.y + n[2] * p.z) / d }))
    .filter((f) => f.c >= 0.1)
    .map((f) => ({ l: solidFaceLight(f.n, { yaw, pitch }, CUBE_RADIUS, aspect), c: f.c }));
}

describe("OJ8 : éclairage des faces d'un solide", () => {
  it("aucune face vue n'est sous 45 % de la plus claire, quelle que soit la vue (cube, 3:4 et 4:3)", () => {
    const worst: string[] = [];
    for (const aspect of [3 / 4, 4 / 3]) {
      for (let y = -90; y <= 90; y += 5) {
        for (let pi = -60; pi <= 60; pi += 10) {
          const f = seen(deg(y), deg(pi), aspect);
          const ratio = Math.min(...f.map((x) => x.l)) / Math.max(...f.map((x) => x.l));
          if (ratio < 0.45) worst.push(`yaw ${y} pitch ${pi} : ${(ratio * 100).toFixed(0)} %`);
        }
      }
    }
    expect(worst, worst.slice(0, 5).join(" ; ")).toEqual([]);
  });
  it("aux vues d'usage (vue par défaut, ses miroirs, un peu plus tournée), deux faces nettement vues restent distinctes de 8 % au moins", () => {
    const flat: string[] = [];
    for (const [y, pi] of [[30, 20], [-30, 20], [20, 20], [-20, 20], [60, 20], [-60, 20], [30, 0], [-30, 0]] as const) {
      const f = seen(deg(y), deg(pi), 1).filter((x) => x.c >= 0.3).map((x) => x.l).sort((a, b) => b - a);
      for (let i = 1; i < f.length; i++) if ((f[i - 1] ?? 0) / (f[i] ?? 1) < 1.08) flat.push(`yaw ${y} pitch ${pi}`);
    }
    expect(flat).toEqual([]);
  });
});
