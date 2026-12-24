// Faux contexte 2D des tests (sorti de `canvas2d.test.ts`, comme `fake-gl.ts`) : journal des appels, `measureText` à
// 10 unités par caractère ; `texts` note chaque fillText avec la police, la couleur et la ligne de base du moment.
// Par défaut `fillStyle` garde toute chaîne ; `browserColors` imite le navigateur, qui ignore une couleur qu'il ne sait
// pas lire (la valeur d'avant reste). Reconnues : `#rgb`, `#rrggbb`, `#rrggbbaa` et `NAMED` (pas `rgba()`).
const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const NAMED = new Set(["black", "white", "red", "green", "blue", "yellow", "orange", "purple", "gray", "grey", "transparent"]);
const readable = (c: string): boolean => HEX.test(c) || NAMED.has(c.toLowerCase());

export interface FakeCtxOptions {
  readonly browserColors?: boolean;
}
export interface DrawnText {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly font: string;
  readonly fill: string;
  readonly baseline: string;
}

/** OH68 (D22) : dégradé du faux contexte, `kind` et arguments de création, arrêts dans l'ordre d'ajout. */
export class FakeGradient {
  readonly stops: [number, string][] = [];
  constructor(readonly kind: "linear" | "radial", readonly args: number[]) {}
  addColorStop(o: number, c: string): void { this.stops.push([o, c]); }
}

export class FakeCtx {
  readonly canvas = { width: 0, height: 0 };
  readonly log: string[] = [];
  private readonly browserColors: boolean;
  private fillValue: string | FakeGradient = "";
  constructor(opts: FakeCtxOptions = {}) {
    this.browserColors = opts.browserColors === true;
  }
  get fillStyle(): string | FakeGradient {
    return this.fillValue;
  }
  set fillStyle(c: string | FakeGradient) {
    if (typeof c !== "string" || !this.browserColors || readable(c)) this.fillValue = c;
  }
  private fillLabel(): string {
    return typeof this.fillValue === "string" ? this.fillValue : `gradient-${this.fillValue.kind}`;
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): FakeGradient {
    this.log.push(`gradient linear ${[x0, y0, x1, y1].join(",")}`);
    return new FakeGradient("linear", [x0, y0, x1, y1]);
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): FakeGradient {
    this.log.push(`gradient radial ${[x0, y0, r0, x1, y1, r1].join(",")}`);
    return new FakeGradient("radial", [x0, y0, r0, x1, y1, r1]);
  }
  strokeStyle: string | FakeGradient = "";
  lineWidth = 1;
  lineCap = "butt";
  lineJoin = "miter";
  globalAlpha = 1;
  lineDashOffset = 0;
  readonly path: [string, number, number][] = [];
  save(): void { this.log.push("save"); }
  restore(): void { this.log.push("restore"); }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.log.push(`setTransform ${[a, b, c, d, e, f].map((v) => +v.toFixed(4)).join(",")}`);
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.log.push(`transform ${[a, b, c, d, e, f].join(",")}`);
  }
  clearRect(): void { this.log.push("clearRect"); }
  readonly rects: number[][] = [];
  fillRect(x = 0, y = 0, w = 0, h = 0): void { this.rects.push([x, y, w, h]); this.log.push(`fillRect ${this.fillLabel()}`); }
  beginPath(): void { this.log.push("beginPath"); }
  moveTo(x = 0, y = 0): void { this.log.push("moveTo"); this.path.push(["M", x, y]); }
  lineTo(x = 0, y = 0): void { this.log.push("lineTo"); this.path.push(["L", x, y]); }
  bezierCurveTo(..._pts: number[]): void { this.log.push("bezierCurveTo"); }
  arcTo(): void { this.log.push("arcTo"); }
  closePath(): void { this.log.push("closePath"); }
  rect(): void { this.log.push("rect"); }
  clip(rule?: string): void { this.log.push(rule === undefined ? "clip" : `clip ${rule}`); }
  fill(): void { this.log.push(`fill ${this.fillLabel()}`); }
  stroke(): void { this.log.push(`stroke ${typeof this.strokeStyle === "string" ? this.strokeStyle : `gradient-${this.strokeStyle.kind}`} ${this.lineWidth}`); }
  font = "";
  textBaseline = "alphabetic";
  ellipse(): void { this.log.push("ellipse"); }
  arc(_x: number, _y: number, _r: number): void { this.log.push("arc"); }
  readonly texts: DrawnText[] = [];
  fillText(text: string, x: number, y: number): void {
    this.log.push(`fillText ${text} ${x},${y}`);
    this.texts.push({ text, x, y, font: this.font, fill: this.fillLabel(), baseline: this.textBaseline });
  }
  measures = 0;
  measureText(text: string): { width: number } { this.measures++; return { width: text.length * 10 }; }
  setLineDash(d: number[]): void { this.log.push(`setLineDash ${d.join(",")}`); }
  /** `src` : rectangle source d'un drawImage à 9 arguments (C5, rognage) ; absent pour 5 arguments. */
  readonly images: { img: unknown; x: number; y: number; w: number; h: number; src?: readonly number[] }[] = [];
  drawImage(img: unknown, ...a: number[]): void {
    if (a.length === 8) {
      const [sx = 0, sy = 0, sw = 0, sh = 0, x = 0, y = 0, w = 0, h = 0] = a;
      this.log.push(`drawImage ${sx},${sy},${sw},${sh} -> ${x},${y},${w},${h}`);
      this.images.push({ img, x, y, w, h, src: [sx, sy, sw, sh] });
      return;
    }
    const [x = 0, y = 0, w = 0, h = 0] = a;
    this.log.push(`drawImage ${x},${y},${w},${h}`);
    this.images.push({ img, x, y, w, h });
  }
  scale(x: number, y: number): void { this.log.push(`scale ${x},${y}`); }
  rotate(r: number): void { this.log.push(`rotate ${r}`); }
}

export const asCtx = (f: FakeCtx): CanvasRenderingContext2D => f as unknown as CanvasRenderingContext2D;
