import { describe, expect, it } from "vitest";
import { fitFor, fitFrame, fitPage, fitWidth, scrollBounds, scrollTo, topBelowIslands, IDENTITY, MAX_ZOOM, MIN_ZOOM, panBy, screenToWorld, worldToScreen, zoomAt, type Camera, fitRooms, freeRooms } from "./camera";

describe("camera (D17)", () => {
  const cam: Camera = { zoom: 2, tx: 10, ty: -20 };

  it("écran et monde : aller-retour exact", () => {
    const [wx, wy] = screenToWorld(cam, 110, 80);
    expect([wx, wy]).toEqual([50, 50]);
    expect(worldToScreen(cam, wx, wy)).toEqual([110, 80]);
  });

  it("zoomAt garde le point du monde sous le pointeur", () => {
    const before = screenToWorld(cam, 300, 200);
    const z = zoomAt(cam, 300, 200, 1.5);
    expect(z.zoom).toBeCloseTo(3);
    const after = screenToWorld(z, 300, 200);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it("zoomAt borne le zoom entre 10 % et 800 %", () => {
    expect(MIN_ZOOM).toBe(0.1);
    expect(MAX_ZOOM).toBe(8);
    expect(zoomAt(IDENTITY, 0, 0, 100).zoom).toBe(MAX_ZOOM);
    expect(zoomAt(IDENTITY, 0, 0, 0.001).zoom).toBe(MIN_ZOOM);
  });

  it("zoomAt ignore un facteur nul, négatif ou non fini", () => {
    for (const f of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(zoomAt(cam, 5, 5, f)).toBe(cam);
  });

  it("panBy déplace la vue et ignore un delta non fini", () => {
    expect(panBy(cam, 5, -7)).toEqual({ zoom: 2, tx: 15, ty: -27 });
    expect(panBy(cam, Number.NaN, 1)).toBe(cam);
  });

  it("fitPage centre la page 1920 × 1080 avec 5 % de marge", () => {
    const c = fitPage(1280, 720);
    expect(c.zoom).toBeCloseTo((1280 / 1920) * 0.95);
    expect(c.tx).toBeCloseTo(32);
    expect(c.ty).toBeCloseTo(18);
    const [x0, y0] = worldToScreen(c, 0, 0);
    const [x1, y1] = worldToScreen(c, 1920, 1080);
    expect(x0 + x1).toBeCloseTo(1280);
    expect(y0 + y1).toBeCloseTo(720);
  });

  it("fitPage sur une vue vide : identité", () => {
    expect(fitPage(0, 720)).toBe(IDENTITY);
  });

  it("fitWidth cadre la largeur : 95 % de la vue, centrée, haut de page à 16 px", () => {
    const c = fitWidth(1000, 400);
    expect(c.zoom).toBeCloseTo((1000 / 1920) * 0.95, 10);
    expect(c.tx).toBeCloseTo((1000 - 1920 * c.zoom) / 2, 10);
    expect(c.ty).toBe(16);
  });

  it("fitWidth ne dépend pas de la hauteur de la vue (page infinie)", () => {
    expect(fitWidth(1000, 400).zoom).toBe(fitWidth(1000, 4000).zoom);
  });

  it("fitWidth : vue vide → identité", () => {
    expect(fitWidth(0, 300)).toEqual({ zoom: 1, tx: 0, ty: 0 });
  });
  describe("topBelowIslands (OF83)", () => {
    const stage = { top: 0, bottom: 1080 };
    it("sans îlot : 16 px, comme avant", () => {
      expect(topBelowIslands(stage, [])).toBe(16);
    });
    it("îlots du haut de 56 px (maquette 01) : rangée contextuelle réservée dessous (8 + 56), puis 12 px : y 148", () => {
      expect(topBelowIslands(stage, [{ top: 16, bottom: 72 }, { top: 16, bottom: 72 }])).toBe(148);
    });
    it("barre sur deux rangées (104 px) : une seule rangée réservée, de la hauteur de l'îlot le plus bas d'une rangée", () => {
      expect(topBelowIslands(stage, [{ top: 16, bottom: 72 }, { top: 16, bottom: 120 }])).toBe(196);
    });
    it("écart de la rangée contextuelle donné par l'appelant", () => {
      expect(topBelowIslands(stage, [{ top: 16, bottom: 72 }], 10)).toBe(150);
    });
    it("ignore les îlots du bas et une barre verticale posée sur un côté", () => {
      expect(topBelowIslands(stage, [{ top: 16, bottom: 72 }, { top: 1008, bottom: 1064 }, { top: 16, bottom: 900 }])).toBe(148);
    });
    it("îlot vide ou caché (hauteur nulle) : ignoré", () => {
      expect(topBelowIslands(stage, [{ top: 0, bottom: 0 }])).toBe(16);
    });
    it("mesure depuis le haut de la scène", () => {
      expect(topBelowIslands({ top: 40, bottom: 1120 }, [{ top: 56, bottom: 112 }])).toBe(148);
    });
  });
});

describe("fitFor (décision 10)", () => {
  const frame = { x0: 0, y0: 0, x1: 1920, y1: 3413.33 };
  it("fitFor portrait : largeur de page, haut de page sous top (OG24, H4 renversée)", () => {
    expect(fitFor("portrait", 1000, 800, frame, null, 100)).toEqual(fitWidth(1000, 800, 1920, 0.95, 100));
    expect(fitFor("portrait", 1000, 800, frame, null, 100)).not.toEqual(fitFrame(1000, 800, frame, 100));
  });
  it("fitFor four-three (OH72) : page entière visible, comme fitFrame, décalage arrondi au pixel", () => {
    const f = { x0: 0, y0: 0, x1: 1920, y1: 1440 };
    expect(fitFor("four-three", 1600, 900, f, null, 16)).toEqual({ zoom: 868 / 1440, tx: Math.round((1600 - (1920 * 868) / 1440) / 2), ty: 16 }); // OT35 : de 16 px sous le haut à 16 px du bas
    const c = fitFor("four-three", 1400, 1500, f, null, 16);
    expect([Number.isInteger(c.tx), Number.isInteger(c.ty)]).toEqual([true, true]);
    expect(1440 * c.zoom).toBeLessThanOrEqual(1500 - 16);
  });
  it("OT35 (C7) : fitFor landscape = page entière dans la place libre ; en pleine largeur au second appui", () => {
    const f = { x0: 0, y0: 0, x1: 1920, y1: 1080 };
    const rooms = [{ x0: 148, y0: 148, x1: 1264, y1: 716 }];
    const c = fitFor("landscape", 1280, 800, f, null, 148, rooms);
    expect(c).toEqual({ zoom: 568 / 1080, tx: 148, ty: 148 });
    expect(1920 * c.zoom + c.tx).toBeLessThanOrEqual(1264);
    expect(1080 * c.zoom + c.ty).toBeLessThanOrEqual(716);
    expect(fitFor("landscape", 1000, 800, f, null, 100, rooms, true)).toEqual(fitWidth(1000, 800, 1920, 0.95, 100));
  });
  it("OT35 : un portrait ne lit pas la place libre : pleine largeur", () => {
    const f = { x0: 0, y0: 0, x1: 1920, y1: 3413 };
    expect(fitFor("portrait", 1000, 800, f, null, 100, [{ x0: 400, y0: 300, x1: 500, y1: 400 }])).toEqual(fitWidth(1000, 800, 1920, 0.95, 100));
  });
  it("fitFor infini sans contenu : 1920 × 1080 en largeur", () => {
    expect(fitFor("infinite", 1000, 800, null, null, 100)).toEqual(fitWidth(1000, 800, 1920, 0.95, 100));
  });
  it("fitFor infini avec contenu : contenu entier visible", () => {
    const c = fitFor("infinite", 1000, 800, null, { x0: -500, y0: -500, x1: 500, y1: 500 }, 100);
    expect(c.ty + -500 * c.zoom).toBeGreaterThanOrEqual(100 - 1e-6);
    expect(c.ty + 500 * c.zoom).toBeLessThanOrEqual(800 + 1e-6);
  });
});

describe("topBelowIslands : îlots latéraux", () => {
  const stage = { top: 0, bottom: 900 };
  const top = { top: 8, bottom: 56 };
  const base = topBelowIslands(stage, [top]);
  it("un îlot latéral haut de 600 px ne change pas fitTop", () => {
    expect(topBelowIslands(stage, [top, { top: 0, bottom: 600, side: true }])).toBe(base);
  });
  it("un îlot latéral replié (48 px, en haut du côté) est ignoré", () => {
    expect(topBelowIslands(stage, [top, { top: 0, bottom: 48, side: true }])).toBe(base);
    expect(topBelowIslands(stage, [{ top: 0, bottom: 48, side: true }])).toBe(16);
  });
});

describe("OT35 : place libre entre les barres", () => {
  const stage = { top: 0, left: 0, right: 1280, bottom: 800 };
  const box = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });
  const menu = box(16, 16, 56, 56);
  const history = box(16, 728, 381, 56);
  const side = { ...box(16, 80, 56, 156), side: true };
  const tools = { ...box(298, 16, 840, 56), row: 56 };
  it("barre en haut : sous sa rangée, au-dessus de l'îlot du bas, à droite du côté et de la colonne du panneau", () => {
    expect(freeRooms(stage, [menu, history, side, tools], 64)[0]).toEqual({ x0: 72 + 12 + 64, y0: 72 + 8 + 56 + 12, x1: 1264, y1: 716 });
  });
  it("barre en bas : la rangée est réservée en bas, plus en haut", () => {
    const low = { ...box(411, 728, 840, 56), row: 56 };
    expect(freeRooms(stage, [menu, history, side, low], 64)[0]).toEqual({ x0: 148, y0: 84, x1: 1264, y1: 728 - 12 - 8 - 56 });
  });
  it("seconde place, sous l'îlot latéral : elle gagne sur une tablette debout", () => {
    const tall = { top: 0, left: 0, right: 820, bottom: 1180 };
    const rooms = freeRooms(tall, [menu, side, box(16, 1108, 381, 56)], 64);
    expect(rooms[1]).toEqual({ x0: 16, y0: 248, x1: 804, y1: 1096 });
    expect(fitRooms(820, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, rooms)).toEqual({ zoom: 788 / 1920, tx: 16, ty: 248 });
  });
  it("îlot latéral traîné au milieu, îlot vide : ne comptent pas", () => {
    const moved = { ...box(600, 200, 56, 156), side: true };
    expect(freeRooms(stage, [moved, { ...box(0, 0, 0, 0), side: true }])).toEqual([{ x0: 16, y0: 16, x1: 1264, y1: 784 }]);
  });
  it("sans îlot à gauche, la colonne du panneau reste gardée ; aucune barre (présentation) : rien de gardé", () => {
    expect(freeRooms(stage, [tools], 64)).toEqual([{ x0: 84, y0: 148, x1: 1264, y1: 784 }, { x0: 16, y0: 212, x1: 1264, y1: 784 }]);
    expect(freeRooms(stage, [], 0)).toEqual([{ x0: 16, y0: 16, x1: 1264, y1: 784 }]);
  });
  it("barre d'outils rangée à la verticale : sa rangée, posée à côté, est gardée du même côté", () => {
    expect(freeRooms(stage, [{ ...box(1208, 100, 56, 600), side: true, row: 72 }])[0]).toMatchObject({ x1: 1208 - 12 - 8 - 72 });
  });
  it("barre verticale courte : sa rangée peut descendre plus bas qu'elle, aucune place n'est proposée dessous", () => {
    expect(freeRooms(stage, [{ ...box(16, 148, 56, 160), side: true, row: 56 }])).toHaveLength(1);
  });
  it("aucune place : identité, jamais une caméra NaN", () => {
    expect(fitRooms(100, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, [{ x0: 80, y0: 80, x1: 20, y1: 20 }])).toEqual({ zoom: 1, tx: 0, ty: 0 });
  });
});

describe("scrollBounds, scrollTo (OG24 : ascenseur du portrait)", () => {
  const frame = { x0: 0, y0: 0, x1: 1920, y1: 3413.33 };
  const fitted = fitWidth(1000, 800, 1920, 0.95, 100);
  it("haut de page sous top au plus haut, bas de page à `bottom` px du bas au plus bas", () => {
    const b = scrollBounds(fitted, frame, 800, 100, 16)!;
    expect(b.max).toBeCloseTo(100, 6);
    expect(b.min + frame.y1 * fitted.zoom).toBeCloseTo(800 - 16, 6);
  });
  it("page qui tient dans la vue : aucun défilement", () => {
    expect(scrollBounds(fitPage(1000, 800, 1920, 3413.33), frame, 800, 16, 16)).toBeNull();
  });
  it("scrollTo borne ty à la page ; une vue déjà hors bornes n'y saute pas", () => {
    const b = scrollBounds(fitted, frame, 800, 100, 16)!;
    expect(scrollTo(fitted, 1e6, b).ty).toBeCloseTo(b.max, 6);
    expect(scrollTo(fitted, -1e6, b).ty).toBeCloseTo(b.min, 6);
    expect(scrollTo(fitted, -1e6, b)).toMatchObject({ zoom: fitted.zoom, tx: fitted.tx });
    const outside = { ...fitted, ty: b.max + 50 };
    expect(scrollTo(outside, b.max + 80, b).ty).toBe(b.max + 50);
    expect(scrollTo(outside, b.max + 20, b).ty).toBe(b.max + 20);
  });
});

describe("OS15 (E1-9)", () => {
  it("une boîte non finie ne rend pas une caméra NaN", () => {
    expect(fitFrame(800, 600, { x0: 0, y0: 0, x1: Number.NaN, y1: 100 }, 0)).toEqual(IDENTITY);
    expect(fitFrame(800, 600, { x0: -Infinity, y0: 0, x1: 100, y1: 100 }, 0)).toEqual(IDENTITY);
  });
});

describe("OT74 : barre d'outils à taille réglée (`sized`)", () => {
  const stage = { left: 0, right: 960, top: 0, bottom: 540 };
  const menu = { left: 16, right: 72, top: 16, bottom: 72 };
  const row = 96 + 8;
  it("plus haute qu'un tiers de la scène, elle réserve quand même le haut, et sa propre rangée", () => {
    const tall = { left: 16, right: 944, top: 80, bottom: 290 };
    expect(topBelowIslands(stage, [menu, tall])).toBe(148); // sans réglage : inchangé
    expect(topBelowIslands(stage, [menu, { ...tall, row, sized: true }])).toBe(290 + 8 + row + 12);
  });
  it("en bas, elle réserve le bas et sa rangée ; aucune rangée en haut", () => {
    const low = { left: 16, right: 944, top: 260, bottom: 460, row, sized: true };
    const [room] = freeRooms(stage, [menu, low]);
    expect([room!.y0, room!.y1]).toEqual([72 + 12, 260 - 12 - 8 - row]);
  });
  it("à gauche, avec la barre des pages entre elle et sa rangée : la page commence après la rangée", () => {
    const tools = { left: 16, right: 300, top: 80, bottom: 460, row, sized: true, side: true };
    const pages = { left: 308, right: 364, top: 80, bottom: 240, side: true };
    // Barre large : la barre des pages est alors au-delà du premier quart de la scène (480 px).
    const wide = [{ ...tools, right: 600 }, { ...pages, left: 608, right: 664 }];
    for (const list of [wide, [...wide].reverse()]) expect(freeRooms({ ...stage, right: 1920 }, list)[0]!.x0).toBe(664 + 8 + row + 12);
    for (const list of [[tools, pages], [pages, tools]]) expect(freeRooms({ ...stage, right: 1920 }, list)[0]!.x0).toBe(364 + 8 + row + 12);
    // Le panneau d'options se pose après la rangée : les deux places s'ajoutent.
    expect(freeRooms({ ...stage, right: 1920 }, [tools, pages], 64)[0]!.x0).toBe(364 + 8 + row + 64 + 12);
  });
  it("OT85 : à droite, la même chose en miroir : la page s'arrête avant la rangée, ouverte après la barre des pages", () => {
    const tools = { left: 1700, right: 1904, top: 80, bottom: 460, row, sized: true, side: true };
    const pages = { left: 1636, right: 1692, top: 80, bottom: 240, side: true };
    for (const list of [[tools, pages], [pages, tools]]) expect(freeRooms({ ...stage, right: 1920 }, list)[0]!.x1).toBe(1636 - 8 - row - 12);
  });
  it("au milieu ou sur un côté : comme les autres", () => {
    expect(topBelowIslands(stage, [menu, { left: 0, right: 400, top: 200, bottom: 340, row, sized: true }])).toBe(148);
    expect(topBelowIslands(stage, [menu, { left: 0, right: 200, top: 80, bottom: 500, row, sized: true, side: true }])).toBe(148);
  });
});
