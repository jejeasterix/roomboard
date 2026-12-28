import { describe, expect, it } from "vitest";
import { clearOfOptions, clearOfZones, fitWindow, freeRank, moveWindow, placeBeside, placeBesideOrCascade, placeNext, placeOrFold, readableBand, READABLE_END, READABLE_TOP, resizeWindow, RIGID_CASCADE_STEP, shownRank, SIDE_GAP, spreadWindows, startRect, WINDOW_CASCADE_STEP, type WindowLimits, type WindowRect } from "./tool-window";
import { GAP } from "./island-place";

const LIM: WindowLimits = { min: { w: 384, h: 520 }, area: { w: 1280, h: 800 } };
const R = { x: 848, y: 88, w: 416, h: 560 };
describe("géométrie d'une fenêtre d'outil (OH14, DA-1, #9)", () => {
  it("startRect : coin haut droit, à 16 du bord droit, haut donné", () => {
    expect(startRect({ w: 1280, h: 800 }, 88, { w: 416, h: 560 })).toEqual(R);
    expect(startRect({ w: 0, h: 0 }, 88, { w: 416, h: 560 }).x).toBe(0);
  });
  it("moveWindow : bornée dans la case (placeWithin)", () => {
    expect(moveWindow(R, { x: -50, y: 900 }, LIM)).toEqual({ x: 0, y: 240, w: 416, h: 560 });
  });
  it("moveWindow : points entiers", () => {
    expect(moveWindow(R, { x: 10.6, y: 20.2 }, LIM)).toEqual({ x: 11, y: 20, w: 416, h: 560 });
  });
  it("resizeWindow : jamais sous la plus petite (384 × 520)", () => {
    expect(resizeWindow(R, -100, -100, LIM)).toMatchObject({ w: 384, h: 520 });
  });
  it("resizeWindow : la plus grande laisse 32 de la case", () => {
    expect(resizeWindow({ ...R, x: 0, y: 0 }, 5000, 5000, LIM)).toEqual({ x: 0, y: 0, w: 1248, h: 768 });
  });
  it("resizeWindow qui déborde : la fenêtre recule dans la case", () => {
    expect(resizeWindow(R, 120, 0, LIM)).toEqual({ x: 744, y: 88, w: 536, h: 560 });
  });
  it("fitWindow : case rétrécie, la fenêtre rentre (redimensionnement de l'application)", () => {
    expect(fitWindow(R, { min: LIM.min, area: { w: 800, h: 600 } })).toEqual({ x: 384, y: 40, w: 416, h: 560 });
    expect(fitWindow({ ...R, w: 900, h: 700 }, { min: LIM.min, area: { w: 800, h: 600 } })).toMatchObject({ w: 768, h: 568 });
  });
  it("case sans mise en page (0 × 0) : rien à borner", () => {
    const free: WindowLimits = { min: LIM.min, area: { w: 0, h: 0 } };
    expect(moveWindow(R, { x: 5, y: 6 }, free)).toEqual({ x: 5, y: 6, w: 416, h: 560 });
    expect(resizeWindow(R, 100, 100, free)).toMatchObject({ w: 516, h: 660 });
  });
});

describe("OJ7 : place d'une fenêtre neuve à côté de la précédente", () => {
  const area = { w: 1600, h: 1000 };
  const size = { w: 416, h: 400 };
  const home = { x: 1100, y: 96 };
  const first = { x: 1100, y: 96, w: 416, h: 400 };
  it("la première : à la place de départ", () => {
    expect(placeBeside([], size, home, area)).toEqual(home);
  });
  it("la suivante : à gauche de la précédente, écart de 16 points, même hauteur", () => {
    expect(SIDE_GAP).toBe(16);
    expect(placeBeside([first], size, home, area)).toEqual({ x: 1100 - 16 - 416, y: 96 });
  });
  it("ne se recouvre jamais : chaque fenêtre posée à côté laisse un jour de 16 points", () => {
    const placed = [first];
    for (let i = 0; i < 2; i++) {
      const p = placeBeside(placed, size, home, area)!;
      placed.push({ ...p, ...size });
    }
    const [a, b, c] = placed as [typeof first, typeof first, typeof first];
    expect(a.x - (b.x + b.w)).toBe(16);
    expect(b.x - (c.x + c.w)).toBe(16);
  });
  it("plus de place à gauche : rangée suivante, sous la précédente, à la place de départ", () => {
    const prev = { x: 20, y: 96, w: 416, h: 400 };
    expect(placeBeside([prev], size, home, area)).toEqual({ x: 1100, y: 96 + 400 + 16 });
  });
  it("ni à gauche ni dessous : null (l'appelant retombe en cascade)", () => {
    const prev = { x: 20, y: 500, w: 416, h: 400 };
    expect(placeBeside([prev], size, home, area)).toBeNull();
  });
  it("case non mesurée (0 × 0) : à gauche tant que x reste positif", () => {
    expect(placeBeside([first], size, home, { w: 0, h: 0 })).toEqual({ x: 668, y: 96 });
  });
  it("placeBesideOrCascade : la place à côté quand il y en a une", () => {
    expect(placeBesideOrCascade([first], size, home, area)).toEqual({ x: 1100 - 16 - 416, y: 96 });
  });
  it("placeBesideOrCascade : sans place, cascade depuis la place de départ, vers la gauche et le bas", () => {
    const prev = { x: 20, y: 500, w: 416, h: 400 };
    expect(WINDOW_CASCADE_STEP).toBe(32);
    expect(placeBesideOrCascade([prev], size, home, area)).toEqual({ x: 1100 - 32, y: 96 + 32 });
  });
  it("placeBesideOrCascade : petite case (iPad) : chaque fenêtre en cascade a sa propre place, dans la case", () => {
    const box = { w: 800, h: 760 };
    const sz = { w: 416, h: 560 };
    const start = { x: 384, y: 88 };
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (let n = 0; n < 5; n++) placed.push({ ...placeBesideOrCascade(placed, sz, start, box), ...sz });
    expect(placed.map((r) => `${r.x},${r.y}`)).toEqual(["384,88", "352,120", "320,152", "288,184", "384,88"]);
    for (const r of placed) expect(r.x >= 0 && r.y + r.h <= box.h).toBe(true);
  });
});

describe("OJ7 : place suivante, fenêtres rétrécies côte à côte quand la case est étroite", () => {
  const min = { w: 384, h: 520 };
  const size = { w: 416, h: 560 };
  const apart = (a: WindowRect, b: WindowRect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  const inside = (r: WindowRect, area: { w: number; h: number }): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= area.w && r.y + r.h <= area.h;
  it("iPad (820 de large) : la deuxième tient à côté de la première, sans recouvrement, dans la case", () => {
    const lim: WindowLimits = { min, area: { w: 820, h: 1000 } };
    const home = { x: 820 - 16 - 416, y: 88 };
    const first = { ...home, ...size };
    const { fresh, prev } = placeNext([first], size, home, lim);
    expect(prev).toBeDefined();
    expect(apart(prev!, fresh)).toBe(true);
    expect(fresh.x - 0).toBe(16);
    expect(prev!.x - (fresh.x + fresh.w)).toBe(SIDE_GAP);
    expect(prev!.x + prev!.w).toBe(first.x + first.w);
    expect(fresh.w).toBe(prev!.w);
    expect(fresh.w).toBeGreaterThanOrEqual(min.w);
    expect(inside(fresh, lim.area) && inside(prev!, lim.area)).toBe(true);
  });
  it("bureau (1440 de large) : la deuxième à gauche à pleine taille, la première intacte", () => {
    const lim: WindowLimits = { min, area: { w: 1440, h: 900 } };
    const home = { x: 1440 - 16 - 416, y: 88 };
    const first = { ...home, ...size };
    const { fresh, prev } = placeNext([first], size, home, lim);
    expect(prev).toBeUndefined();
    expect(fresh).toEqual({ x: home.x - SIDE_GAP - 416, y: 88, w: 416, h: 560 });
  });
  it("case trop étroite pour deux fenêtres au minimum : cascade, première intacte", () => {
    const lim: WindowLimits = { min, area: { w: 700, h: 1000 } };
    const home = { x: 700 - 16 - 416, y: 88 };
    const { fresh, prev } = placeNext([{ ...home, ...size }], size, home, lim);
    expect(prev).toBeUndefined();
    expect(fresh).toEqual({ x: home.x - WINDOW_CASCADE_STEP, y: 88 + WINDOW_CASCADE_STEP, w: 416, h: 560 });
  });
  it("iPad : la première fermée, la neuve se pose à droite de celle restée à gauche, sans la recouvrir", () => {
    const lim: WindowLimits = { min, area: { w: 820, h: 1000 } };
    const home = { x: 820 - 16 - 416, y: 88 };
    const left = { x: 16, y: 88, w: 386, h: 560 };
    const { fresh, prev } = placeNext([left], size, home, lim);
    expect(prev).toBeUndefined();
    expect(fresh).toEqual({ x: 16 + 386 + SIDE_GAP, y: 88, w: 820 - 16 - (16 + 386 + SIDE_GAP), h: 560 });
    expect(apart(left, fresh) && inside(fresh, lim.area)).toBe(true);
  });
  it("bureau : la première fermée, la neuve reprend la place de départ libre", () => {
    const lim: WindowLimits = { min, area: { w: 1440, h: 900 } };
    const home = { x: 1440 - 16 - 416, y: 88 };
    const left = { x: home.x - SIDE_GAP - 416, y: 88, w: 416, h: 560 };
    expect(placeNext([left], size, home, lim)).toEqual({ fresh: { ...home, ...size } });
  });
  it("bureau : une première fenêtre agrandie n'est pas rétrécie à l'ouverture de la deuxième", () => {
    const lim: WindowLimits = { min, area: { w: 1440, h: 900 } };
    const home = { x: 1440 - 16 - 416, y: 88 };
    const big = { x: 16, y: 88, w: 900, h: 560 };
    expect(placeNext([big], size, home, lim).prev).toBeUndefined();
  });
  it("bureau : A, B, A fermée, puis C et D : aucune fenêtre n'en recouvre une autre", () => {
    const lim: WindowLimits = { min, area: { w: 1440, h: 900 } };
    const home = { x: 1440 - 16 - 416, y: 88 };
    // Comme App.tsx : la taille arrive dans un rectangle qui porte aussi x et y (la place de départ).
    const open = (wins: WindowRect[]): WindowRect[] => [...wins, placeNext(wins, { ...home, ...size }, home, lim).fresh];
    const ab = open(open([]));
    const bcd = open(open(ab.slice(1)));
    for (let i = 0; i < bcd.length; i++) for (let j = i + 1; j < bcd.length; j++) expect(apart(bcd[i]!, bcd[j]!), `${i}/${j}`).toBe(true);
  });
  it("iPad : A, B, A fermée, puis C et D : le partage rétréci ne recouvre pas B", () => {
    const lim: WindowLimits = { min, area: { w: 820, h: 1000 } };
    const home = { x: 820 - 16 - 416, y: 88 };
    let wins: WindowRect[] = [];
    const open = (): void => {
      const { fresh, prev } = placeNext(wins, { ...home, ...size }, home, lim);
      if (prev !== undefined) wins = [...wins.slice(0, -1), prev];
      wins = [...wins, fresh];
    };
    open();
    open();
    wins = wins.slice(1);
    open();
    open();
    const [b, c, d] = wins as [WindowRect, WindowRect, WindowRect];
    // B et C côte à côte, entières ; D, sans place, en cascade : jamais posée sur B par le partage rétréci.
    expect(apart(b, c) && inside(b, lim.area) && inside(c, lim.area)).toBe(true);
    expect(d.x === b.x && d.w < size.w).toBe(false);
  });
  it("bureau 1280 et 1440, ouvertures et fermetures mêlées : jamais une fenêtre neuve exactement sur une autre", () => {
    for (const w of [1280, 1440]) {
      const lim: WindowLimits = { min, area: { w, h: 900 } };
      const home = { x: w - 16 - 416, y: 88 };
      for (const plan of ["oofoo", "ooofoo", "oooffoo", "ooooo"]) {
        let wins: WindowRect[] = [];
        for (const step of plan) {
          if (step === "f") wins = wins.slice(1);
          else {
            const { fresh } = placeNext(wins, { ...home, ...size }, home, lim);
            expect(wins.some((r) => r.x === fresh.x && r.y === fresh.y), `${w} ${plan}`).toBe(false);
            wins = [...wins, fresh];
          }
        }
      }
    }
  });
  it("case trop basse : cascade", () => {
    const lim: WindowLimits = { min, area: { w: 820, h: 640 } };
    const home = { x: 388, y: 88 };
    expect(placeNext([{ ...home, ...size }], size, home, lim).prev).toBeUndefined();
  });
});

describe("OJ7-R2 : fenêtres à taille fixe (calculatrice, dés, tirage)", () => {
  const apart = (a: WindowRect, b: WindowRect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  const inside = (r: WindowRect, area: { w: number; h: number }): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= area.w && r.y + r.h <= area.h;
  const calc = { w: 284, h: 596 };
  it("iPad (820) : deux calculatrices côte à côte, sans rétrécir la première", () => {
    const area = { w: 820, h: 1000 };
    const lim: WindowLimits = { min: calc, area };
    const home = { x: 820 - 16 - 284, y: 88 };
    const first = { ...home, ...calc };
    const { fresh, prev } = placeNext([first], calc, home, lim, { rigid: true });
    expect(prev).toBeUndefined();
    expect(fresh).toMatchObject({ w: 284, h: 596 });
    expect(apart(first, fresh) && inside(fresh, area)).toBe(true);
  });
  it("le départ pris et rien à gauche : la neuve se pose à droite de la fenêtre ouverte, sans la recouvrir", () => {
    const area = { w: 820, h: 1000 };
    const lim: WindowLimits = { min: calc, area };
    const first = { x: 16, y: 88, ...calc };
    const { fresh, prev } = placeNext([first], calc, { x: 16, y: 88 }, lim, { rigid: true });
    expect(prev).toBeUndefined();
    expect(fresh).toEqual({ x: 16 + 284 + SIDE_GAP, y: 88, ...calc });
  });
  it("sans rangée de place : dessous, sans recouvrement, taille intacte", () => {
    const area = { w: 700, h: 1400 };
    const lim: WindowLimits = { min: calc, area };
    const home = { x: 400, y: 88 };
    const first = { ...home, ...calc };
    const second = placeNext([first], calc, home, lim, { rigid: true }).fresh;
    const third = placeNext([first, second], calc, home, lim, { rigid: true }).fresh;
    for (const [a, b] of [[first, second], [first, third], [second, third]] as const) expect(apart(a, b)).toBe(true);
    expect(inside(third, area) && inside(second, area)).toBe(true);
    expect(third).toMatchObject({ w: 284, h: 596 });
  });
  it("obstacles : une fenêtre du temps évite une calculatrice au coin, sans la déplacer ni la rétrécir", () => {
    const area = { w: 1280, h: 800 };
    const lim: WindowLimits = { min: { w: 384, h: 520 }, area };
    const size = { w: 416, h: 560 };
    const home = { x: 848, y: 88 };
    const obstacle = { x: 980, y: 88, ...calc };
    const { fresh, prev } = placeNext([], size, home, lim, { obstacles: [obstacle] });
    expect(prev).toBeUndefined();
    expect(fresh).toMatchObject({ w: 416, h: 560 });
    expect(apart(fresh, obstacle) && inside(fresh, area)).toBe(true);
  });
  it("obstacles : sur une case étroite, jamais de rétrécissement contre l'obstacle", () => {
    const area = { w: 820, h: 1180 };
    const lim: WindowLimits = { min: { w: 384, h: 520 }, area };
    const size = { w: 416, h: 560 };
    const home = { x: 388, y: 88 };
    const obstacle = { x: 520, y: 88, ...calc };
    const { fresh, prev } = placeNext([], size, home, lim, { obstacles: [obstacle] });
    expect(prev).toBeUndefined();
    expect(fresh).toMatchObject({ w: 416, h: 560 });
    expect(apart(fresh, obstacle) && inside(fresh, area)).toBe(true);
  });
  it("tient compte de toutes les fenêtres posées (Dés, Tirage, Dés sur 820)", () => {
    const area = { w: 820, h: 1100 };
    const dice = { w: 322, h: 365 };
    const draw = { w: 413, h: 629 };
    const home = { x: 820 - 16 - 322, y: 88 };
    const rects: WindowRect[] = [];
    for (const size of [dice, draw, dice]) rects.push({ ...placeNext(rects, size, home, { min: size, area }, { rigid: true }).fresh, ...size });
    rects.forEach((r, i) => {
      expect(inside(r, area)).toBe(true);
      rects.slice(i + 1).forEach((o) => expect(apart(r, o)).toBe(true));
    });
  });
  it("freeRank : plus petit rang libre ; fermer le premier ne renumérote pas", () => {
    expect(freeRank([])).toBe(0);
    expect(freeRank([0, 1])).toBe(2);
    expect(freeRank([1])).toBe(0);
  });
  it("shownRank : rien pour une fenêtre seule au premier rang, rang + 1 dès que deux sont ouvertes ou que le rang n'est pas le premier", () => {
    expect(shownRank(0, 1)).toBeUndefined();
    expect(shownRank(0, 2)).toBe(1);
    expect(shownRank(1, 2)).toBe(2);
    expect(shownRank(1, 1)).toBe(2);
  });
});

describe("OJ7-R3 : barre de couleurs et panneau d'options évités", () => {
  const apart = (a: WindowRect, b: WindowRect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  const inside = (r: WindowRect, area: { w: number; h: number }): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= area.w && r.y + r.h <= area.h;
  const calc = { w: 284, h: 596 };
  // Bureau (capture OJ7-R2 `apres-calc-bureau`) : panneau d'options à gauche, rangée des couleurs sous l'îlot d'outils.
  const deskArea = { w: 1280, h: 800 };
  const deskZones: WindowRect[] = [
    { x: 64, y: 128, w: 284, h: 560 },
    { x: 544, y: 128, w: 176, h: 56 },
  ];
  // iPad (820) : panneau d'options à gauche, rangée des couleurs au milieu.
  const padArea = { w: 820, h: 1500 };
  const padZones: WindowRect[] = [
    { x: 40, y: 200, w: 300, h: 640 },
    { x: 330, y: 200, w: 160, h: 56 },
  ];
  it("bureau : la 2e calculatrice ne se pose ni sur la rangée des couleurs ni sur le panneau", () => {
    const home = { x: deskArea.w - 16 - calc.w, y: 136 };
    const rects: WindowRect[] = [];
    for (let i = 0; i < 3; i++) rects.push(placeNext(rects, calc, home, { min: calc, area: deskArea }, { rigid: true, avoid: deskZones }).fresh);
    for (const r of rects) for (const z of deskZones) expect(apart(r, z)).toBe(true);
  });
  it("820 : chaque fenêtre du hasard ou calculatrice évite les deux zones tant qu'une place libre existe", () => {
    const home = { x: padArea.w - 16 - calc.w, y: 264 };
    const first = placeNext([], calc, home, { min: calc, area: padArea }, { rigid: true, avoid: padZones }).fresh;
    const second = placeNext([first], calc, home, { min: calc, area: padArea }, { rigid: true, avoid: padZones }).fresh;
    for (const r of [first, second]) for (const z of padZones) expect(apart(r, z)).toBe(true);
  });
  it("une fenêtre du temps évite aussi les deux zones", () => {
    const size = { w: 416, h: 560 };
    const home = { x: deskArea.w - 16 - size.w, y: 136 };
    const first = { ...home, ...size };
    // Case haute : la place à gauche de la première mord sur la rangée des couleurs, celle du dessous est libre.
    const { fresh } = placeNext([first], size, home, { min: { w: 384, h: 520 }, area: { w: 1280, h: 1400 } }, { avoid: deskZones });
    for (const z of deskZones) expect(apart(fresh, z)).toBe(true);
    expect(apart(fresh, first)).toBe(true);
  });
  it("lâchée sur le panneau, la fenêtre glisse à la place libre la plus proche, dans la case", () => {
    const dropped = { x: 200, y: 200, ...calc };
    const r = clearOfZones(dropped, deskZones, deskArea);
    for (const z of deskZones) expect(apart(r, z)).toBe(true);
    expect(inside(r, deskArea)).toBe(true);
    expect(r).toMatchObject(calc);
    expect(r).toEqual({ x: 64 + 284 + 8, y: 200, ...calc });
  });
  it("au clavier, la flèche fait passer la fenêtre de l'autre côté de la zone, dans le sens de la flèche", () => {
    // Flèche bas depuis le dessus de la rangée des couleurs : elle passe dessous, pas à côté.
    const down = { x: 560, y: 100, w: 120, h: 40 };
    expect(clearOfZones(down, deskZones, deskArea, { dx: 0, dy: 1 })).toEqual({ x: 560, y: 128 + 56 + 8, w: 120, h: 40 });
    // Flèche gauche contre le panneau, sans place à sa gauche : la place libre la plus proche (retour à droite du panneau).
    const left = { x: 340, y: 200, ...calc };
    expect(clearOfZones(left, deskZones, deskArea, { dx: -1, dy: 0 })).toEqual({ x: 356, y: 200, ...calc });
  });
  it("aucune place libre de tout : une place qui ne couvre aucune fenêtre passe avant la cascade (le panneau se replie)", () => {
    // 820 (capture OJ7-R2 `apres-hasard-ipad`) : Dés 1 au coin, le Tirage ne tient ni à gauche hors du panneau ni dessous.
    const area = { w: 820, h: 1100 };
    const dice = { x: 482, y: 200, w: 322, h: 365 };
    const draw = { w: 413, h: 629 };
    const panel = { x: 16, y: 190, w: 340, h: 660 };
    const home = { x: 820 - 16 - 413, y: 200 };
    const { fresh } = placeNext([dice], draw, home, { min: draw, area }, { rigid: true, avoid: [panel] });
    expect(apart(fresh, dice)).toBe(true);
    expect(inside(fresh, area)).toBe(true);
  });
  it("la place à droite du panneau mord sur la rangée des couleurs : la fenêtre passe à droite du panneau et sous la rangée", () => {
    // Mesures de l'essai S10 à 1 440 × 900.
    const zones = [{ x: 80, y: 80, w: 284, h: 616 }, { x: 640, y: 80, w: 160, h: 56 }];
    expect(clearOfZones({ x: 106, y: 128, ...calc }, zones, { w: 1440, h: 860 })).toEqual({ x: 364 + 8, y: 136 + 8, ...calc });
  });
  it("flèche gauche depuis la droite de la rangée des couleurs : elle avance (sous la rangée), jamais ramenée en arrière", () => {
    const pushed = { x: 728 - 16, y: 150, ...calc };
    const r = clearOfZones(pushed, deskZones, deskArea, { dx: -1, dy: 0 });
    expect(r.x).toBeLessThan(pushed.x);
    for (const z of deskZones) expect(apart(r, z)).toBe(true);
  });
  it("hors de toute zone, ou sans place libre : la fenêtre reste où on la pose", () => {
    const free = { x: 900, y: 300, ...calc };
    expect(clearOfZones(free, deskZones, deskArea)).toEqual(free);
    const full = [{ x: 0, y: 0, w: 1280, h: 760 }];
    expect(clearOfZones(free, full, deskArea)).toEqual(free);
  });
});

describe("OJ7-R3 : la place manque (3 calculatrices et plus à 820)", () => {
  const calc = { w: 284, h: 596 };
  const area = { w: 820, h: 1000 };
  it("décalage visible : la neuve laisse libre le coin haut droit (64 × 64) de chaque fenêtre ouverte, donc son « Fermer » de 48 px", () => {
    const home = { x: 820 - 16 - 284, y: 88 };
    const rects: WindowRect[] = [];
    for (let i = 0; i < 5; i++) rects.push(placeNext(rects, calc, home, { min: calc, area }, { rigid: true }).fresh);
    rects.forEach((r, i) => {
      expect(r).toMatchObject(calc);
      const corner = { x: r.x + r.w - RIGID_CASCADE_STEP, y: r.y, w: RIGID_CASCADE_STEP, h: RIGID_CASCADE_STEP };
      for (const later of rects.slice(i + 1)) {
        const hides = later.x < corner.x + corner.w && corner.x < later.x + later.w && later.y < corner.y + corner.h && corner.y < later.y + later.h;
        expect(hides).toBe(false);
      }
    });
    expect(RIGID_CASCADE_STEP).toBeGreaterThanOrEqual(48 + 8);
  });
  it("moins de 64 px de marge en hauteur : jamais deux fenêtres à la même place (repli sur le pas de 32)", () => {
    const low = { w: 1280, h: 800 };
    const draw = { w: 413, h: 629 };
    const home = { x: 1280 - 16 - 413, y: 136 };
    const rects: WindowRect[] = [];
    for (let i = 0; i < 3; i++) rects.push(placeNext(rects, draw, home, { min: draw, area: low }, { rigid: true }).fresh);
    const keys = rects.map((r) => `${r.x},${r.y}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OJ7-R4 : la cascade garde lisible le haut de chaque fenêtre (titre, « Fermer », afficheur)", () => {
  const calc = { w: 284, h: 596 };
  const hidesBand = (later: WindowRect, r: WindowRect): boolean => {
    const b = readableBand(r);
    return later.x < b.x + b.w && b.x < later.x + later.w && later.y < b.y + b.h && b.y < later.y + later.h;
  };
  const open = (n: number, size: { w: number; h: number }, home: { x: number; y: number }, area: { w: number; h: number }): WindowRect[] => {
    const rects: WindowRect[] = [];
    for (let i = 0; i < n; i++) rects.push(placeNext(rects, size, home, { min: size, area }, { rigid: true }).fresh);
    return rects;
  };
  const readable = (rects: readonly WindowRect[]): void =>
    rects.forEach((r, i) => {
      for (const later of rects.slice(i + 1)) expect(hidesBand(later, r)).toBe(false);
    });
  it("820 : la 3e calculatrice ne cache pas l'afficheur de la 2e (ni de la 1re)", () => {
    const area = { w: 820, h: 1000 };
    const rects = open(3, calc, { x: 820 - 16 - 284, y: 88 }, area);
    for (const r of rects) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= area.w && r.y + r.h <= area.h).toBe(true);
    readable(rects);
    // La 2e se pose à côté de la 1re ; la 3e, faute de place, passe sous le haut de l'une d'elles.
    expect(rects[2]!.y).toBeGreaterThanOrEqual(rects[0]!.y + READABLE_TOP);
  });
  it("le haut gardé couvre la barre de titre, le « Fermer » de 48 px et l'afficheur", () => {
    expect(READABLE_TOP).toBeGreaterThanOrEqual(8 + 48 + 4 + 48);
    expect(READABLE_END).toBeGreaterThanOrEqual(RIGID_CASCADE_STEP);
  });
  it("moins de 32 px de marge en hauteur : les fenêtres ne s'empilent plus, chacune garde son haut lisible", () => {
    const area = { w: 1280, h: 800 };
    const draw = { w: 413, h: 629 };
    const home = { x: 1280 - 16 - 413, y: 136 + 20 }; // 15 px de marge en hauteur
    const rects = open(3, draw, home, area);
    const keys = rects.map((r) => `${r.x},${r.y}`);
    expect(new Set(keys).size).toBe(3);
    readable(rects);
    for (const r of rects) expect(r.x >= 0 && r.y + r.h <= area.h).toBe(true);
  });
});

describe("OJ7-R4 : la place manque sur petit écran : le panneau d'options se replie, aucune fenêtre ne le couvre", () => {
  const calc = { w: 284, h: 596 };
  const time = { w: 416, h: 560 };
  const apart = (a: WindowRect, b: WindowRect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  // Lu dans le navigateur à 820 × 1 180 : panneau d'options déplié, rangée des couleurs, panneau replié (poignée 48 px).
  const panel = { x: 80, y: 260, w: 284, h: 616 };
  const colors = { x: 330, y: 196, w: 160, h: 56 };
  const folded = { x: 80, y: 260, w: 56, h: 108 };
  it("820 : la fenêtre du temps qui suit une calculatrice couvrait le panneau : il se replie, elle évite le panneau replié", () => {
    const area = { w: 820, h: 1180 };
    const first = { x: 520, y: 204, ...calc };
    const place = (avoid: readonly WindowRect[]) => placeNext([], time, { x: 820 - 16 - 416, y: 204 }, { min: { w: 384, h: 520 }, area }, { obstacles: [first], avoid });
    // Sur main : la place retenue couvre le panneau déplié.
    expect(apart(place([panel, colors]).fresh, panel)).toBe(false);
    const { placed, fold } = placeOrFold(place, [panel, colors], () => ({ panel, folded }));
    expect(fold).toBe(true);
    expect(apart(placed.fresh, folded)).toBe(true);
    expect(apart(placed.fresh, first)).toBe(true);
  });
  it("place libre hors du panneau : rien ne se replie", () => {
    const area = { w: 1440, h: 900 };
    const place = (avoid: readonly WindowRect[]) => placeNext([], calc, { x: 1140, y: 88 }, { min: calc, area }, { rigid: true, avoid });
    const { placed, fold } = placeOrFold(place, [panel, colors], () => ({ panel, folded }));
    expect(fold).toBe(false);
    expect(placed.fresh).toMatchObject({ x: 1140, y: 88 });
  });
  it("replié, il serait encore couvert : rien ne se replie, la première place reste", () => {
    const place = () => ({ fresh: { x: 60, y: 250, ...calc } });
    const { placed, fold } = placeOrFold(place, [panel, colors], () => ({ panel, folded }));
    expect(fold).toBe(false);
    expect(placed.fresh).toMatchObject({ x: 60, y: 250 });
  });
  it("panneau déjà replié (aucun panneau déplié lu) : la place ordinaire", () => {
    const place = (avoid: readonly WindowRect[]) => placeNext([], calc, { x: 0, y: 0 }, { min: calc, area: { w: 820, h: 1180 } }, { rigid: true, avoid });
    expect(placeOrFold(place, [folded], () => null).fold).toBe(false);
  });
});

describe("OK15 : une activité neuve se pose à droite du panneau d'options, ou le panneau se replie", () => {
  const panel: WindowRect = { x: 80, y: 80, w: 284, h: 720 };
  it("sans panneau déplié : rien à laisser", () => {
    expect(clearOfOptions(null, 820, 480)).toEqual({ left: 0, fold: false });
  });
  it("1 600 px : la place à droite du panneau (bord + écart) suffit, le panneau reste", () => {
    expect(clearOfOptions({ panel }, 1600, 480)).toEqual({ left: 364 + GAP, fold: false });
  });
  it("820 px : moins de 480 px à droite du panneau, il se replie et rien n'est laissé", () => {
    expect(clearOfOptions({ panel }, 820, 480)).toEqual({ left: 0, fold: true });
  });
  it("juste assez de place : le panneau reste", () => {
    expect(clearOfOptions({ panel }, 364 + GAP + 480, 480).fold).toBe(false);
    expect(clearOfOptions({ panel }, 364 + GAP + 479, 480).fold).toBe(true);
  });
});

describe("OU32 : la case rétrécit, les fenêtres ouvertes s'écartent", () => {
  const timer: WindowRect = { x: 848, y: 88, w: 416, h: 560 };
  const draw: WindowRect = { x: 397, y: 88, w: 435, h: 400 };
  const cross = (a: WindowRect, b: WindowRect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const inside = (r: WindowRect, a: { w: number; h: number }) => r.x >= 0 && r.y >= 0 && r.x + r.w <= a.w && r.y + r.h <= a.h;
  const pushed = (r: WindowRect, a: { w: number; h: number }): WindowRect => ({ ...r, x: Math.min(r.x, a.w - r.w), y: Math.min(r.y, a.h - r.h) });
  const shrink = (before: readonly WindowRect[], area: { w: number; h: number }, avoid: readonly WindowRect[] = []) => spreadWindows(before.map((b) => ({ before: b, now: pushed(b, area) })), area, 88, avoid);

  it("la place existe : aucune ne se recouvre ; celle qui était encore dans la case n'a pas bougé", () => {
    const area = { w: 820, h: 1180 };
    const [t, d] = shrink([timer, { ...draw, x: 300 }], area);
    expect(d).toEqual({ ...draw, x: 300 });
    expect(cross(t!, d!)).toBe(false);
    expect(inside(t!, area)).toBe(true);
    expect(t!.y).toBeGreaterThanOrEqual(88);
  });
  it("tailles réelles à 820 × 1 180 : la fenêtre poussée n'a aucune place, l'autre lui en fait", () => {
    const area = { w: 820, h: 1180 };
    const [t, d] = shrink([timer, { x: 419, y: 152, w: 361, h: 628 }], area);
    expect(cross(t!, d!)).toBe(false);
    expect(inside(t!, area) && inside(d!, area)).toBe(true);
  });
  it("la place existe à côté du panneau d'options : il n'est pas couvert non plus", () => {
    const area = { w: 1100, h: 1180 };
    const panel: WindowRect = { x: 16, y: 88, w: 284, h: 500 };
    const out = shrink([timer, draw], area, [panel]);
    expect(cross(out[0]!, out[1]!)).toBe(false);
    expect(out.some((r) => cross(r, panel))).toBe(false);
  });
  it("la place manque : le bout droit de chaque barre de titre, « Fermer » compris, reste à découvert, quelle que soit celle du dessus", () => {
    for (const area of [{ w: 820, h: 800 }, { w: 820, h: 720 }, { w: 700, h: 800 }]) {
      const [t, d] = shrink([timer, { ...draw, x: 380 }], area);
      expect(cross(readableBand(t!), d!), `${area.w} × ${area.h}`).toBe(false);
      expect(cross(readableBand(d!), t!), `${area.w} × ${area.h}`).toBe(false);
      expect(inside(t!, area) && inside(d!, area)).toBe(true);
    }
  });
  it("la place manque sous des îlots sur deux rangées (tailles réelles à 700 × 800) : l'une monte, les deux restent à portée", () => {
    const area = { w: 700, h: 800 };
    const wins = [timer, { x: 34, y: 152, w: 362, h: 629 }].map((b) => ({ before: b, now: pushed(b, area) }));
    const [t, d] = spreadWindows(wins, area, 196);
    expect(cross(readableBand(t!), d!) || cross(readableBand(d!), t!)).toBe(false);
    expect(inside(t!, area) && inside(d!, area)).toBe(true);
  });
  it("rien ne bouge sans raison : aucune ne se touche, ou l'enseignant les avait déjà mises l'une sur l'autre", () => {
    const area = { w: 1100, h: 800 };
    const far = [{ ...timer, x: 20 }, { ...draw, x: 600 }];
    expect(shrink(far, area)).toEqual(far);
    const stacked = [{ ...timer, x: 300 }, { ...draw, x: 350 }];
    expect(shrink(stacked, area)).toEqual(stacked);
  });
  /** « Fermer » de chacune : 48 px au bout droit de la barre de titre, sous aucune autre. */
  const closes = (l: readonly WindowRect[]) => l.every((a, i) => l.every((b, j) => i === j || !cross({ x: a.x + a.w - 64, y: a.y, w: 64, h: 56 }, b)));
  it("déjà un peu l'une sur l'autre, « Fermer » visibles : le bord ne les met pas pile l'une sur l'autre", () => {
    for (const h of [800, 1180]) {
      const area = { w: 820, h };
      const out = shrink([timer, { x: 490, y: 88, w: 362, h: 629 }], area);
      expect(closes(out), String(h)).toBe(true);
      expect(out.every((r) => inside(r, area))).toBe(true);
    }
  });
  it("rétrécie par pas : les places restent à 16 px des bords, où Dés et Tirage se bornent ; rien ne se touche", () => {
    const edge = (r: WindowRect, w: number): WindowRect => ({ ...r, x: Math.min(r.x, w - r.w - 16) });
    let wins: WindowRect[] = [{ x: 870, y: 88, w: 394, h: 560 }, { x: 492, y: 88, w: 362, h: 629 }];
    for (let w = 1260; w >= 820; w -= 20) wins = spreadWindows(wins.map((b) => ({ before: b, now: edge(b, w) })), { w, h: 1080 }, 88).map((r) => ({ ...r, x: Math.min(Math.max(16, r.x), w - r.w - 16) }));
    expect(cross(wins[0]!, wins[1]!)).toBe(false);
  });
  it("trois fenêtres et peu de place : chaque « Fermer » reste à découvert", () => {
    const dice: WindowRect = { x: 16, y: 88, w: 394, h: 560 };
    const calc: WindowRect = { x: 16, y: 88, w: 300, h: 420 };
    const pick: WindowRect = { x: 890, y: 88, w: 362, h: 629 };
    for (const [before, area] of [
      [[{ ...timer, x: 1488 }, { ...pick, x: 1110 }, { ...dice, x: 700 }], { w: 820, h: 1080 }],
      [[pick, { ...dice, x: 480 }, { ...calc, x: 160 }], { w: 820, h: 800 }],
      [[timer, { ...pick, x: 470 }, { ...calc, x: 130 }], { w: 820, h: 800 }],
    ] as const) {
      const t0 = performance.now();
      const out = shrink(before, area);
      expect(performance.now() - t0).toBeLessThan(1000);
      expect(closes(out), JSON.stringify(out)).toBe(true);
      expect(out.every((r) => inside(r, area))).toBe(true);
    }
  });
  it("trois fenêtres ; et une case où rien ne tient : chacune garde sa place bornée", () => {
    const area = { w: 900, h: 1500 };
    const out = shrink([timer, draw, { x: 60, y: 88, w: 320, h: 420 }], area);
    for (const [i, a] of out.entries()) for (const b of out.slice(i + 1)) expect(cross(a, b)).toBe(false);
    const tiny = { w: 440, h: 570 };
    expect(shrink([timer, draw], tiny)).toEqual([pushed(timer, tiny), pushed(draw, tiny)]);
  });
});

describe("OU96 : petit écran, les fenêtres ne se cachent plus", () => {
  const cross = (a: WindowRect, b: WindowRect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const colors: WindowRect = { x: 467, y: 80, w: 498, h: 56 };
  const min = { w: 384, h: 520 };

  it("case basse : le tirage passe à gauche du minuteur, plus haut que lui, sans mordre dessus", () => {
    const area = { w: 1280, h: 760 };
    const draw = { w: 404, h: 577 };
    const timer = { x: 848, y: 200, w: 416, h: 560 };
    const { fresh } = placeNext([timer], draw, { x: 860, y: 200 }, { min: draw, area }, { rigid: true });
    expect(cross(fresh, timer)).toBe(false);
    expect(fresh.y + fresh.h).toBeLessThanOrEqual(area.h);
  });
  it("seul, le chronomètre passe sous la rangée des couleurs, moins haut", () => {
    const area = { w: 1280, h: 800 };
    const size = { w: 512, h: 720 };
    const { fresh } = placeNext([], size, { x: 752, y: 80 }, { min, area }, { avoid: [colors] });
    expect(cross(fresh, colors)).toBe(false);
    expect(fresh.y + fresh.h).toBeLessThanOrEqual(area.h);
    expect(fresh.h).toBeGreaterThanOrEqual(min.h);
    expect(fresh.w).toBe(size.w);
  });
  it("seule, une fenêtre à taille fixe reste en haut : les suivantes gardent la place dessous (dés sur iPad)", () => {
    const dice = { w: 396, h: 477 };
    const home = { x: 408, y: 204 };
    const { fresh } = placeNext([], dice, home, { min: dice, area: { w: 820, h: 1180 } }, { rigid: true, avoid: [{ x: 161, y: 196, w: 498, h: 56 }] });
    expect(fresh).toMatchObject(home);
  });
  it("case trop basse pour passer dessous : la place de départ reste", () => {
    const home = { x: 432, y: 20 };
    const { fresh } = placeNext([], { w: 512, h: 520 }, home, { min, area: { w: 960, h: 540 } }, { avoid: [{ x: 231, y: 144, w: 498, h: 56 }] });
    expect(fresh).toMatchObject(home);
  });
  it("la case s'élargit et le tirage grandit sur le minuteur : ils s'écartent", () => {
    const area = { w: 1000, h: 1180 };
    const draw = { x: 16, y: 384, w: 362, h: 597 };
    const timer = { x: 388, y: 204, w: 416, h: 560 };
    const out = spreadWindows([{ before: draw, now: { ...draw, w: 404, h: 577 } }, { before: timer, now: timer }], area, 88);
    expect(cross(out[0]!, out[1]!)).toBe(false);
  });
  it("après une fenêtre descendue sous les couleurs, la suivante passe à sa gauche, remontée au besoin", () => {
    const open = (first: WindowRect, size: { w: number; h: number }, height: number) =>
      placeNext([], size, { x: 1264 - size.w, y: 80 }, { min, area: { w: 1280, h: height } }, { obstacles: [first], avoid: [colors] }).fresh;
    const dice = { x: 868, y: 152, w: 396, h: 477 };
    const chrono = open(dice, { w: 512, h: 720 }, 800);
    expect(cross(chrono, dice)).toBe(false);
    const draw = { x: 860, y: 152, w: 404, h: 577 };
    const timer = open(draw, { w: 416, h: 560 }, 700);
    expect(cross(timer, draw)).toBe(false);
    expect(timer.y + timer.h).toBeLessThanOrEqual(700);
  });
  it("case étroite : deux chronomètres se rétrécissent encore côte à côte, le premier étant descendu", () => {
    const area = { w: 1024, h: 768 };
    const size = { w: 512, h: 720 };
    const first = { x: 496, y: 152, w: 512, h: 600 };
    const { fresh, prev } = placeNext([first], size, { x: 496, y: 80 }, { min, area }, { avoid: [{ x: 263, y: 80, w: 498, h: 56 }] });
    expect(cross(fresh, prev ?? first)).toBe(false);
    expect(fresh.y + fresh.h).toBeLessThanOrEqual(area.h);
  });
  it("une fenêtre du temps s'écourte plutôt que de monter sur la barre d'outils", () => {
    const dice = { x: 868, y: 152, w: 396, h: 477 };
    const { fresh } = placeNext([], { w: 512, h: 720 }, { x: 752, y: 80 }, { min, area: { w: 1280, h: 760 } }, { obstacles: [dice], avoid: [colors] });
    expect(cross(fresh, dice)).toBe(false);
    // Sous la rangée des couleurs (80 à 136), donc sous la barre d'outils, et moins haute.
    expect(fresh.y).toBeGreaterThanOrEqual(colors.y + colors.h);
    expect(fresh.y + fresh.h).toBeLessThanOrEqual(760);
  });
  it("posées l'une sur l'autre par l'enseignant, la case élargie ne les déplace pas", () => {
    const draw = { x: 100, y: 300, w: 362, h: 597 };
    const timer = { x: 388, y: 204, w: 416, h: 560 };
    const out = spreadWindows([{ before: draw, now: { ...draw, w: 404 } }, { before: timer, now: timer }], { w: 1000, h: 1180 }, 88);
    expect(out[1]).toEqual(timer);
  });
});

describe("OU96 : la neuve passe devant, elle laisse lisible le haut de chaque fenêtre ouverte", () => {
  it("un chronomètre ouvert faute de place ne recouvre pas entièrement le minuteur", () => {
    const min = { w: 384, h: 520 };
    const draw = { x: 428, y: 152, w: 404, h: 577 };
    const timer = { x: 848, y: 152, w: 416, h: 560 };
    const size = { w: 512, h: 720 };
    const { fresh } = placeNext([timer], size, { x: 752, y: 80 }, { min, area: { w: 1280, h: 800 } }, { obstacles: [draw], avoid: [{ x: 467, y: 80, w: 498, h: 56 }] });
    const band = readableBand(timer);
    expect(fresh.x < band.x + band.w && band.x < fresh.x + fresh.w && fresh.y < band.y + band.h && band.y < fresh.y + fresh.h).toBe(false);
  });
});

describe("OU96 : aucune fenêtre n'est recouverte en entier", () => {
  it("chronomètre, dés, chronomètre à 1 180 × 820 : le premier garde un bord à toucher, « Fermer » compris", () => {
    const min = { w: 384, h: 520 };
    const first = { x: 652, y: 152, w: 512, h: 652 };
    const dice = { x: 240, y: 152, w: 396, h: 477 };
    const { fresh } = placeNext([first], { w: 512, h: 720 }, { x: 652, y: 88 }, { min, area: { w: 1180, h: 820 } }, { obstacles: [dice], avoid: [{ x: 341, y: 80, w: 498, h: 56 }] });
    expect(fresh.x + fresh.w).toBeLessThanOrEqual(first.x + first.w - 64);
    expect(fresh.x).toBeGreaterThanOrEqual(0);
  });
});
