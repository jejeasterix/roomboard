import { describe, expect, it } from "vitest";
import * as table from "../shortcuts";
import type { GridGesture } from "../shortcuts";
import { NO_PICTURE, PICTURES } from "./pictures";
import { HIGH, WIDE, type Mark } from "./pieces";

/** Toutes les listes de gestes de `shortcuts.ts`, une liste neuve comprise. */
const LISTS = Object.entries(table).filter(([name]) => name.endsWith("_GESTURES")) as unknown as ReadonlyArray<readonly [string, readonly GridGesture[]]>;
const IDS = LISTS.flatMap(([, rows]) => rows.map((g) => g.id));

const flat = (marks: readonly Mark[]): Mark[] => marks.flatMap((m) => [m, ...(Array.isArray(m[2]) ? flat(m[2] as readonly Mark[]) : [])]);

describe("OT75 : les dessins de l'Aide", () => {
  it("les listes de gestes sont trouvées dans shortcuts.ts", () => {
    expect(LISTS.length).toBeGreaterThan(15);
    expect(new Set(IDS).size).toBe(IDS.length);
  });
  it("chaque geste a un dessin, ou est listé « sans image » avec sa raison ; jamais les deux", () => {
    expect(IDS.filter((id) => !Object.hasOwn(PICTURES, id) && !Object.hasOwn(NO_PICTURE, id)), "geste neuf : lui dessiner une image dans pictures.ts, ou le mettre dans NO_PICTURE avec sa raison").toEqual([]);
    expect(IDS.filter((id) => Object.hasOwn(PICTURES, id) && Object.hasOwn(NO_PICTURE, id))).toEqual([]);
    for (const [id, why] of Object.entries(NO_PICTURE)) expect(why.length, id).toBeGreaterThan(10);
  });
  it("aucun dessin ni aucune raison ne reste pour un geste retiré", () => {
    expect([...Object.keys(PICTURES), ...Object.keys(NO_PICTURE)].filter((id) => !IDS.includes(id))).toEqual([]);
  });
  it("aucun dessin n'est vide, ni n'a une coordonnée fausse, ni une couleur à lui", () => {
    for (const [id, picture] of Object.entries(PICTURES)) {
      const marks = flat(picture);
      expect(marks.length, id).toBeGreaterThan(1);
      for (const [tag, attrs] of marks) {
        expect(JSON.stringify(attrs), `${id} ${tag}`).not.toMatch(/NaN|undefined|null|Infinity|#[0-9a-f]{3}/i);
        expect(Object.keys(attrs), `${id} ${tag}`).not.toEqual(expect.arrayContaining(["fill"]));
      }
    }
  });
  it("chaque mot écrit et chaque cadre posé tient dans le dessin", () => {
    for (const [id, picture] of Object.entries(PICTURES))
      for (const [tag, a, inside] of picture) {
        if (tag === "rect") {
          expect(Number(a["x"]), id).toBeGreaterThanOrEqual(0);
          expect(Number(a["y"]), id).toBeGreaterThanOrEqual(0);
          expect(Number(a["x"]) + Number(a["width"]), id).toBeLessThanOrEqual(WIDE);
          expect(Number(a["y"]) + Number(a["height"]), id).toBeLessThanOrEqual(HIGH);
        }
        if (tag === "text") {
          expect(Number(a["x"]), `${id} ${String(inside)}`).toBeGreaterThan(0);
          expect(Number(a["y"]), `${id} ${String(inside)}`).toBeLessThanOrEqual(HIGH - 2);
        }
      }
  });
});
