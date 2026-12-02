// OI68 (T3, DA2, DA3) : module des cadres, sans DOM, contre le faux cœur et le gabarit `frameTemplateFor(realCore)`.
import { describe, expect, it } from "vitest";
import type { Bounds, Change, Command, CoreDocument } from "../core/api";
import { realCore } from "../test-support/real-core";
import { FRAME_TEMPLATE_IDS, frameTemplateFor } from "./frame-template";
import {
  A4_MM,
  addFrame,
  a4Of,
  a4Size,
  carriedIds,
  FRAME_GAP,
  FRAME_KIND,
  FRAME_OVERLAP_MESSAGE,
  frameAt,
  frameAwareBounds,
  frameAwareDoc,
  frameHit,
  frameMembers,
  frameRectOf,
  frameStepTo,
  isFrameView,
  mergeChanges,
  overlaps,
  placeRect,
  rankAfterFrames,
  settleInserted,
  SLIDE_PREFIX,
  slideFrames,
  slideFramesOfViews,
  unwrapDelta,
  wrapRect,
  type FrameShape,
  type SlideFrame,
  type Tally,
} from "./frames";

// `apps/web` n'a pas `@types/node` : `node:fs` par import dynamique typé localement (patron de `frame-template.test.ts`).
interface NodeFs { readFileSync(p: URL, enc: "utf8"): string }
const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;

const tpl = frameTemplateFor(realCore);

function fresh(): { doc: CoreDocument; page: string } {
  const doc = realCore.blank();
  return { doc, page: doc.pageIds()[0] ?? "" };
}

const box = (x0: number, y0: number, x1: number, y1: number): Bounds => ({ x0, y0, x1, y1 });

function addRect(doc: CoreDocument, page: string, b: Bounds): string {
  const cmd = {
    type: "AddShape",
    page,
    shape: "rect",
    x0: b.x0,
    y0: b.y0,
    x1: b.x1,
    y1: b.y1,
    style: { color: "#000000", width: 2 },
  } as unknown as Command;
  const id = doc.apply(cmd).ids[0];
  if (id === undefined) throw new Error("rectangle non créé");
  return id;
}

function frame(doc: CoreDocument, page: string, b: Bounds, shape: FrameShape = "free", tally: Tally = { steps: 0 }): string {
  return addFrame(doc, tpl, page, shape, b, tally).id;
}

const sf = (id: string, rect: Bounds): SlideFrame => ({ id, rect, name: null, label: id, a4: null });

const center = (doc: CoreDocument, id: string): readonly [number, number] => {
  const b = doc.bounds([id]);
  if (b === null) throw new Error(`sans boîte : ${id}`);
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
};

const expectRect = (got: Bounds | null, want: Bounds): void => {
  expect(got).not.toBeNull();
  if (got === null) return;
  expect(got.x0).toBeCloseTo(want.x0, 6);
  expect(got.y0).toBeCloseTo(want.y0, 6);
  expect(got.x1).toBeCloseTo(want.x1, 6);
  expect(got.y1).toBeCloseTo(want.y1, 6);
};

describe("OI68 frames.ts", () => {
  it("OI68 constantes : noms exacts, message de chevauchement, A4 en mm", () => {
    expect(FRAME_KIND).toBe("frame");
    expect(FRAME_GAP).toBe(32);
    expect(SLIDE_PREFIX).toBe("Diapo");
    expect(A4_MM).toEqual([210, 297]);
    expect(FRAME_OVERLAP_MESSAGE).toBe("Deux cadres ne peuvent pas se chevaucher.");
  });

  it("OI68 slideFrames : ordre de la page, « Diapo 1 », « Diapo 2 », nom gardé, renumérotation après Restack", () => {
    const { doc, page } = fresh();
    const a = frame(doc, page, box(0, 0, 400, 300));
    const b = frame(doc, page, box(500, 0, 900, 300));
    let frames = slideFrames(doc, page);
    expect(frames.map((f) => [f.id, f.label, f.name])).toEqual([[a, "Diapo 1", null], [b, "Diapo 2", null]]);
    expectRect(frames[0]?.rect ?? null, box(0, 0, 400, 300));
    doc.apply({ type: "SetShapeLabel", id: b, label: "Titre" } as Command);
    doc.apply({ type: "Restack", ids: [b], to: 0 });
    frames = slideFrames(doc, page);
    expect(frames.map((f) => [f.id, f.label, f.name])).toEqual([[b, "Titre", "Titre"], [a, "Diapo 2", null]]);
    // Même calcul depuis des vues déjà lues (rendu, export).
    const views = doc.elementIds(page).flatMap((id) => {
      const v = doc.element(id);
      return v === null ? [] : [v];
    });
    expect(slideFramesOfViews(views).map((f) => f.label)).toEqual(["Titre", "Diapo 2"]);
  });

  it("OI68 a4Of : 210×297 portrait, 297×210 paysage, 1×1 null", () => {
    const view = (id: string) => {
      const v = tpl.element(id);
      if (!isFrameView(v)) throw new Error(`pas un cadre : ${id}`);
      return v;
    };
    expect(a4Of(view(FRAME_TEMPLATE_IDS.portrait))).toBe("portrait");
    expect(a4Of(view(FRAME_TEMPLATE_IDS.landscape))).toBe("landscape");
    expect(a4Of(view(FRAME_TEMPLATE_IDS.free))).toBeNull();
    expect(frameRectOf(view(FRAME_TEMPLATE_IDS.portrait))).toEqual(box(0, 0, 210, 297));
    expect(isFrameView(null)).toBe(false);
    const { doc, page } = fresh();
    expect(isFrameView(doc.element(addRect(doc, page, box(0, 0, 10, 10))))).toBe(false);
  });

  it("OI68 frameMembers : centre dedans membre, centre dehors non, cadre jamais membre", () => {
    const { doc, page } = fresh();
    const f = frame(doc, page, box(0, 0, 400, 300));
    const g = frame(doc, page, box(500, 0, 900, 300));
    const inside = addRect(doc, page, box(10, 10, 50, 50));
    const straddling = addRect(doc, page, box(-40, 100, 60, 140)); // centre (10, 120) : dedans
    const outside = addRect(doc, page, box(350, 250, 500, 400)); // centre (425, 325) : dehors
    const members = frameMembers(doc, page, slideFrames(doc, page));
    expect(members.get(inside)).toBe(f);
    expect(members.get(straddling)).toBe(f);
    expect(members.has(outside)).toBe(false);
    expect(members.has(f)).toBe(false);
    expect(members.has(g)).toBe(false);
  });

  it("OI68 frameMembers : recalculé du document — sorti par un simple déplacement, plus membre ; posé dedans, membre sans écriture", () => {
    // Discrimine DA2 contre le patron `cell` (champ par élément) ou une liste de membres gardée en mémoire : aucune
    // commande d'appartenance n'est écrite ici, seules des `Transform`. La même liste `frames` est relue après chaque
    // écriture : un cache qui ne suit pas la version du document rendrait l'ancienne appartenance.
    const { doc, page } = fresh();
    const f = frame(doc, page, box(0, 0, 400, 300));
    const r = addRect(doc, page, box(100, 100, 200, 200));
    const later = addRect(doc, page, box(1000, 1000, 1050, 1050));
    const frames = slideFrames(doc, page);
    expect(frameMembers(doc, page, frames).get(r)).toBe(f);
    expect(frameMembers(doc, page, frames).has(later)).toBe(false);

    doc.apply({ type: "Transform", ids: [r], matrix: [1, 0, 0, 1, 1000, 0] });
    doc.apply({ type: "Transform", ids: [later], matrix: [1, 0, 0, 1, -900, -900] });
    const after = frameMembers(doc, page, frames);
    expect(after.has(r)).toBe(false);
    expect(after.get(later)).toBe(f);
    expect(carriedIds(doc, page, [f])).toEqual([f, later]);
    // Rien n'est enregistré : ni lien sur l'objet, ni liste de membres dans le cadre.
    expect(doc.element(later)).not.toHaveProperty("cell");
    expect(doc.element(later)).not.toHaveProperty("frame");
    const fv = doc.element(f);
    expect(isFrameView(fv) ? Object.keys(fv.unknown).sort() : null).toEqual(["h", "sourceKind", "w"]);
  });

  it("OI68 carriedIds : cadre + membres, ordre de la page ; sans cadre : ids inchangés", () => {
    const { doc, page } = fresh();
    const member = addRect(doc, page, box(10, 10, 50, 50));
    const f = frame(doc, page, box(0, 0, 400, 300)); // rangé sous le contenu (D6)
    const away = addRect(doc, page, box(600, 600, 650, 650));
    expect(doc.elementIds(page)).toEqual([f, member, away]);
    expect(carriedIds(doc, page, [f])).toEqual([f, member]);
    expect(carriedIds(doc, page, [away, f])).toEqual([f, member, away]);
    expect(carriedIds(doc, page, [away, member])).toEqual([away, member]);
  });

  it("OI68 overlaps : recouvrement vrai, bords qui se touchent faux, except ignoré", () => {
    const frames = [sf("a", box(0, 0, 100, 100)), sf("b", box(200, 0, 300, 100))];
    expect(overlaps(frames, box(50, 50, 150, 150))).toBe(true);
    expect(overlaps(frames, box(100, 0, 200, 100))).toBe(false);
    expect(overlaps(frames, box(0, 100, 100, 200))).toBe(false);
    expect(overlaps(frames, box(50, 50, 150, 150), new Set(["a"]))).toBe(false);
    expect(overlaps(frames, box(150, 50, 250, 150), new Set(["a"]))).toBe(true);
    expect(overlaps([], box(0, 0, 1, 1))).toBe(false);
  });

  it("OI68 frameAt et wrapRect : cadre sous le point, marge de 32 autour d'une boîte", () => {
    const frames = [sf("a", box(0, 0, 100, 100)), sf("b", box(100, 0, 200, 100))];
    expect(frameAt(frames, 50, 50)?.id).toBe("a");
    expect(frameAt(frames, 100, 50)?.id).toBe("b"); // bord commun : le plus haut
    expect(frameAt(frames, 250, 50)).toBeNull();
    expect(wrapRect(box(10, 20, 30, 40))).toEqual(box(-22, -12, 62, 72));
  });

  it("OI68 frameAwareBounds : boîte d'un cadre seul = rect, union avec un rectangle", () => {
    const { doc, page } = fresh();
    const f = frame(doc, page, box(0, 0, 400, 300));
    const r = addRect(doc, page, box(600, 100, 700, 500));
    expect(doc.bounds([f])).toBeNull(); // le cœur ne rend plus de boîte pour un cadre (D27)
    const bounds = frameAwareBounds(doc);
    expectRect(bounds([f]), box(0, 0, 400, 300));
    const rb = doc.bounds([r]);
    expect(rb).not.toBeNull();
    if (rb === null) return;
    expectRect(bounds([f, r]), box(0, Math.min(0, rb.y0), rb.x1, Math.max(300, rb.y1)));
    expectRect(bounds([r]), rb);
    expect(bounds([])).toBeNull();
  });

  it("OI68 frameHit : bord au doigt à 20 px d'écran oui, intérieur non, nom au-dessus oui, souris à 12 px non", () => {
    const frames = [sf("a", box(0, 0, 400, 300)), sf("b", box(400, 0, 800, 300))];
    const zoom = 2;
    expect(frameHit(frames, 10, 150, zoom, true)).toBe("a"); // 20 px d'écran du bord gauche, dedans
    expect(frameHit(frames, -10, 150, zoom, true)).toBe("a"); // 20 px dehors
    expect(frameHit(frames, 200, 150, zoom, true)).toBeNull(); // intérieur
    expect(frameHit(frames, 50, -6, zoom, false)).toBe("a"); // bande du nom, au-dessus du bord haut
    expect(frameHit(frames, 6, 150, zoom, false)).toBeNull(); // souris à 12 px
    expect(frameHit(frames, 2, 150, zoom, false)).toBe("a"); // souris à 4 px
    expect(frameHit(frames, 400, 150, zoom, false)).toBe("b"); // bord commun : le plus haut
  });

  it("OI68 frameAwareDoc : hitTest rend le cadre par son bord puis le cœur ; idsInRect ajoute un cadre contenu entier ; version() délégué", () => {
    const { doc, page } = fresh();
    const f = frame(doc, page, box(0, 0, 400, 300));
    const r = addRect(doc, page, box(100, 100, 200, 200));
    const wrapped = frameAwareDoc(doc, () => ({ zoom: 1, touch: false }));
    expect(wrapped.hitTest(page, 2, 250, 1)).toBe(f);
    expect(wrapped.hitTest(page, 150, 150, 1)).toBe(r);
    expect(wrapped.hitTest(page, 300, 250, 1)).toBeNull();
    expect(wrapped.idsInRect(page, box(-10, -10, 410, 310))).toEqual([f, r]);
    expect(wrapped.idsInRect(page, box(50, 50, 250, 250))).toEqual([r]);
    expectRect(wrapped.bounds([f]), box(0, 0, 400, 300));
    expect(wrapped.version()).toBe(doc.version());
    wrapped.apply({ type: "Transform", ids: [r], matrix: [1, 0, 0, 1, 5, 0] });
    expect(wrapped.version()).toBe(doc.version());
    expect(wrapped.elementIds(page)).toEqual(doc.elementIds(page));
  });

  it("OI68 frameAwareDoc au doigt : un élément touché dans la bande du bord intérieure l'emporte ; bande du nom et bord vide : le cadre", () => {
    const { doc, page } = fresh();
    const f = frame(doc, page, box(0, 0, 800, 600));
    const shape = (s: string, b: Bounds): string => {
      const cmd = { type: "AddShape", page, shape: s, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, style: { color: "#000000", width: 2 } };
      const id = doc.apply(cmd as unknown as Command).ids[0];
      if (id === undefined) throw new Error("forme non créée");
      return id;
    };
    const circle = shape("ellipse", box(5, 5, 35, 35));
    const across = shape("rect", box(300, -30, 360, 30)); // à cheval sur le bord haut, sous la bande du nom
    const wrapped = frameAwareDoc(doc, () => ({ zoom: 1, touch: true }));
    expect(wrapped.hitTest(page, 20, 20, 1)).toBe(circle); // bande du bord (24 px), cœur touché : l'élément
    expect(wrapped.hitTest(page, 10, 300, 1)).toBe(f); // bande du bord, rien dessous : le cadre
    expect(wrapped.hitTest(page, 330, -10, 1)).toBe(f); // bande du nom, au-dessus du bord : toujours le cadre
    expect(wrapped.hitTest(page, 330, 10, 1)).toBe(across); // bande du bord intérieure : l'élément
  });

  it("OI68 frameAwareDoc, deux cadres collés : un élément du premier, sous la bande extérieure du voisin, l'emporte ; bande vide : le voisin", () => {
    const { doc, page } = fresh();
    frame(doc, page, box(0, 0, 800, 600));
    const b = frame(doc, page, box(800, 0, 1600, 600));
    const cmd = { type: "AddShape", page, shape: "ellipse", x0: 772, y0: 290, x1: 798, y1: 316, style: { color: "#000000", width: 2 } };
    const circle = doc.apply(cmd as unknown as Command).ids[0];
    if (circle === undefined) throw new Error("cercle non créé");
    const wrapped = frameAwareDoc(doc, () => ({ zoom: 1, touch: true }));
    expect(wrapped.hitTest(page, 785, 303, 1)).toBe(circle); // dans A, bande extérieure de B : le cercle
    expect(wrapped.hitTest(page, 785, 100, 1)).toBe(b); // dans A, bande extérieure de B, rien dessous : B
    expect(wrapped.hitTest(page, 815, 303, 1)).toBe(b); // bande intérieure de B, vide : B
  });

  it("OI68 a4Size : page par défaut = 210 × 1920/297 et 297 × 1920/297", () => {
    const [pw, ph] = a4Size(null, "portrait");
    expect(pw).toBeCloseTo((210 * 1920) / 297, 9);
    expect(ph).toBeCloseTo(1920, 9);
    const [lw, lh] = a4Size(null, "landscape");
    expect(lw).toBeCloseTo(1920, 9);
    expect(lh).toBeCloseTo((210 * 1920) / 297, 9);
  });

  it("OI68 placeRect : centré sans cadre ; à droite du plus à droite (+32) si chevauchement", () => {
    expect(placeRect(100, 50, [500, 500], [])).toEqual(box(450, 475, 550, 525));
    // Le plus à droite (a) n'est pas le dernier de l'ordre (b) : x suit a, y suit b.
    const frames = [sf("a", box(1000, 0, 1400, 300)), sf("b", box(0, 100, 400, 400))];
    expect(placeRect(200, 100, [100, 150], frames)).toEqual(box(1432, 100, 1632, 200));
    // Sans chevauchement, il reste centré (écart écrit à D31).
    expect(placeRect(200, 100, [700, 500], frames)).toEqual(box(600, 450, 800, 550));
  });

  it("OI68 unwrapDelta : à droite du cadre ; jamais dans le cadre voisin", () => {
    const member = box(100, 100, 200, 150);
    const f = sf("f", box(0, 0, 400, 300));
    expect(unwrapDelta(member, f.rect, [f])).toEqual([332, 0]);
    const g = sf("g", box(420, 0, 800, 300));
    const h = sf("h", box(-900, 0, -500, 300));
    expect(unwrapDelta(member, f.rect, [h, f, g])).toEqual([732, 0]);
  });

  it("OI68 rankAfterFrames et frameStepTo : rangs de Restack, null au bout", () => {
    const frames = [sf("F1", box(0, 0, 1, 1)), sf("F2", box(2, 0, 3, 1)), sf("F3", box(4, 0, 5, 1))];
    expect(rankAfterFrames(["a", "F1", "b", "F2", "c", "N"], "N", frames.slice(0, 2))).toBe(4);
    expect(rankAfterFrames(["a", "N"], "N", [])).toBe(0);
    const stack = ["a", "F1", "b", "F2", "c", "F3"];
    expect(frameStepTo(stack, frames, "F1", "up")).toBe(3);
    expect(frameStepTo(stack, frames, "F2", "down")).toBe(1);
    expect(frameStepTo(stack, frames, "F3", "up")).toBeNull();
    expect(frameStepTo(stack, frames, "F1", "down")).toBeNull();
    expect(frameStepTo(stack, frames, "a", "up")).toBeNull();
    // Les rangs rendus sont ceux de `Restack` du cœur.
    const { doc, page } = fresh();
    const a = frame(doc, page, box(0, 0, 100, 100));
    const b = frame(doc, page, box(200, 0, 300, 100));
    const to = frameStepTo(doc.elementIds(page), slideFrames(doc, page), a, "up");
    expect(to).not.toBeNull();
    doc.apply({ type: "Restack", ids: [a], to: to ?? 0 });
    expect(slideFrames(doc, page).map((x) => x.id)).toEqual([b, a]);
  });

  it("OI68 mergeChanges : union sans doublon, version de la seconde", () => {
    const a: Change = { pages: ["p"], ids: ["x", "y"], removed: [], full: false, version: 3 };
    const b: Change = { pages: ["p", "q"], ids: ["y", "z"], removed: ["w"], full: true, version: 5 };
    expect(mergeChanges(a, b)).toEqual({ pages: ["p", "q"], ids: ["x", "y", "z"], removed: ["w"], full: true, version: 5 });
  });

  it("OI68 addFrame : un lot, rang au-dessus du dernier cadre", () => {
    const { doc, page } = fresh();
    const f1 = frame(doc, page, box(0, 0, 400, 300));
    const f2 = frame(doc, page, box(500, 0, 900, 300));
    const content = addRect(doc, page, box(2000, 2000, 2100, 2100));
    const [w, h] = a4Size(doc.page(page), "portrait");
    const rect = box(1000, 0, 1000 + w, h);
    const tally: Tally = { steps: 0 };
    const v0 = doc.version();
    const made = addFrame(doc, tpl, page, "portrait", rect, tally);
    expect(tally.steps).toBe(3);
    expect(doc.version() - v0).toBe(3);
    expect(made.change.version).toBe(doc.version());
    expect(made.change.ids).toContain(made.id);
    const frames = slideFrames(doc, page);
    expect(frames.map((x) => x.id)).toEqual([f1, f2, made.id]);
    const last = frames[2];
    expect(last?.a4).toBe("portrait");
    expect(last?.label).toBe("Diapo 3");
    expectRect(last?.rect ?? null, rect);
    const stack = doc.elementIds(page);
    expect(stack.indexOf(made.id)).toBe(stack.indexOf(f2) + 1);
    expect(stack.indexOf(made.id)).toBeLessThan(stack.indexOf(content));
    expectRect(frameAwareBounds(doc)([made.id]), rect);
    // Le gabarit n'a pas bougé : trois cadres.
    expect(tpl.elementIdsOfKind(tpl.pageIds()[0] ?? "", "frame").length).toBe(3);
  });

  it("OI68 settleInserted : copie collée sur un cadre → décalée à droite, dernière diapo ; sans cadre arrivé : null", () => {
    const { doc, page } = fresh();
    const f1 = frame(doc, page, box(0, 0, 400, 300));
    const member = addRect(doc, page, box(100, 100, 200, 200));
    const f2 = frame(doc, page, box(500, 0, 900, 300));
    const content = addRect(doc, page, box(3000, 3000, 3100, 3100));

    const frag = doc.extract(page, carriedIds(doc, page, [f1]));
    const inserted = doc.insertFragment(frag, page, 0, 0).ids;
    frag.free();
    const tally: Tally = { steps: 0 };
    const change = settleInserted(doc, page, inserted, tally);
    expect(change).not.toBeNull();
    expect(tally.steps).toBe(2);
    const frames = slideFrames(doc, page);
    expect(frames.map((x) => x.id).slice(0, 2)).toEqual([f1, f2]);
    const copy = frames[2];
    expect(copy !== undefined && inserted.includes(copy.id)).toBe(true);
    expect(copy?.label).toBe("Diapo 3");
    expectRect(copy?.rect ?? null, box(932, 0, 1332, 300));
    // Le contenu de la copie a suivi son cadre, et reste membre de la copie.
    const memberCopy = inserted.find((id) => id !== copy?.id) ?? "";
    expect(center(doc, memberCopy)).toEqual([center(doc, member)[0] + 932, center(doc, member)[1]]);
    expect(frameMembers(doc, page, frames).get(memberCopy)).toBe(copy?.id);
    const stack = doc.elementIds(page);
    expect(stack.indexOf(copy?.id ?? "")).toBe(stack.indexOf(f2) + 1);
    expect(stack.indexOf(copy?.id ?? "")).toBeLessThan(stack.indexOf(content));
    expect(overlaps(frames, copy?.rect ?? box(0, 0, 0, 0), new Set([copy?.id ?? ""]))).toBe(false);

    // Sans cadre arrivé : rien.
    const solo = doc.extract(page, [content]);
    const loose = doc.insertFragment(solo, page, 10, 10).ids;
    solo.free();
    const quiet: Tally = { steps: 0 };
    expect(settleInserted(doc, page, loose, quiet)).toBeNull();
    expect(quiet.steps).toBe(0);
  });

  it("OI68 settleInserted : copie posée hors de tout cadre → non décalée, rangée dernière diapo sous le contenu", () => {
    const { doc, page } = fresh();
    const f1 = frame(doc, page, box(0, 0, 400, 300));
    const content = addRect(doc, page, box(3000, 3000, 3100, 3100));
    const frag = doc.extract(page, [f1]);
    const inserted = doc.insertFragment(frag, page, 0, 1000).ids;
    frag.free();
    const tally: Tally = { steps: 0 };
    expect(settleInserted(doc, page, inserted, tally)).not.toBeNull();
    expect(tally.steps).toBe(1); // le seul `Restack`
    const frames = slideFrames(doc, page);
    expectRect(frames[1]?.rect ?? null, box(0, 1000, 400, 1300));
    expect(doc.elementIds(page)).toEqual([f1, frames[1]?.id, content]);
  });

  it("OI68 frames.ts sans DOM : aucun import de ui/ ni app/, aucune copie d'A4_PT", () => {
    const src = fs.readFileSync(new URL("./frames.ts", import.meta.url), "utf8");
    const imports = src.split("\n").filter((l) => /^\s*import\b/.test(l) || /\bfrom\s+"/.test(l));
    expect(imports.some((l) => /\/(ui|app)\//.test(l))).toBe(false);
    expect(src).not.toMatch(/595\.28|841\.89/);
  });
});
