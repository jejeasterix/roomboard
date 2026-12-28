/**
 * OT88 : la roue du tirage au sort en relief, dans le style des dés. Rendue une fois par lancer, en trois images : l'ombre, le
 * disque, puis le moyeu et le repère avec leur ombre sur le disque. La page ne fait tourner que l'image du disque. Les noms sont
 * écrits après le rendu, à la finesse de l'écran, avec un filet clair en bas à droite : ils paraissent creusés.
 */
import { CircleGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, OrthographicCamera, PlaneGeometry, Shape, Vector2, type BufferGeometry, type Material } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { leftHalf, partLabel, partMiddle, partTone } from "../chance/wheel";
import { MAX_DRAW_SIDE, type ModelView } from "./model-view";
import { fitRelief, PLASTIC, reliefScene, renderRelief, shadowInk, type ReliefScene } from "./relief-three";
import { WHEEL_R as R, WHEEL_SIDE as SIDE, type Wheel3d, type WheelLayers } from "./wheel-3d";

/** Teintes de la charte, dans l'ordre de `partTone` : corps, encre des noms, filet clair du creux. */
const TONES = [
  { body: "#6044EB", ink: "#FFFFFF", lip: "rgb(13 27 42 / 45%)" },
  { body: "#EDE8FD", ink: "#182946", lip: "rgb(255 255 255 / 90%)" },
  { body: "#1E3355", ink: "#FFFFFF", lip: "rgb(0 0 0 / 55%)" },
] as const;
const FONT = 'Inter, "Segoe UI", "Noto Sans", system-ui, sans-serif';
const HUB = 13;
const THICK = 15;
/** Pointe du repère, et bout des noms : le repère ne cache jamais la première lettre du nom tiré. */
const TIP = 91;
const OUT = R - 9;
/** Hauteur de lettre au plus, et part de la largeur d'une part que la lettre peut prendre. */
const BIGGEST = 17;
const FILL = 0.9;

/** Normales adoucies aux arêtes arrondies ; une face plate garde la sienne : aucun dégradé parasite dessus. */
function soften(g: BufferGeometry): BufferGeometry {
  const o = toCreasedNormals(g, 0.5);
  if (o !== g) g.dispose();
  const [p, n] = [o.getAttribute("position"), o.getAttribute("normal")];
  for (let i = 0; i + 2 < p.count; i += 3) {
    if (Math.abs(p.getZ(i) - p.getZ(i + 1)) > 1e-4 || Math.abs(p.getZ(i) - p.getZ(i + 2)) > 1e-4) continue;
    const z = Math.sign(n.getZ(i));
    for (let k = i; k < i + 3; k++) n.setXYZ(k, 0, 0, z);
  }
  return o;
}
/** Plaque épaisse ; l'arête arrondie rentre dans la forme, elle ne l'agrandit jamais. */
function slab(shape: Shape, thick: number, edge: number): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth: thick - 2 * edge, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 6, curveSegments: 48 });
  g.translate(0, 0, edge);
  return soften(g);
}
/** La première part, de midi à `turn` radians dans le sens horaire ; un seul nom : le disque entier. */
function slice(turn: number): Shape {
  const s = new Shape();
  if (turn > 2 * Math.PI - 1e-6) return s.absarc(0, 0, R, 0, 2 * Math.PI, false), s;
  const steps = Math.max(2, Math.ceil(turn / 0.03));
  const at = (i: number, r: number): [number, number] => [r * Math.sin((turn * i) / steps), r * Math.cos((turn * i) / steps)];
  s.moveTo(...at(steps, HUB - 3));
  for (let i = steps - 1; i >= 0; i--) s.lineTo(...at(i, HUB - 3));
  for (let i = 0; i <= steps; i++) s.lineTo(...at(i, R));
  s.closePath();
  return s;
}
function hub(): BufferGeometry {
  const [top, edge] = [21, 3.5];
  const round = Array.from({ length: 9 }, (_, i) => (i / 8) * (Math.PI / 2)).map((a) => new Vector2(HUB - edge + edge * Math.cos(a), top - edge + edge * Math.sin(a)));
  const g = new LatheGeometry([new Vector2(HUB, 0), ...round, new Vector2(0, top)], 96);
  g.rotateX(Math.PI / 2);
  return soften(g);
}
/** Repère au-dessus du bord, `rim` plus large tout autour. */
function pointer(rim: number): Shape {
  const s = new Shape();
  s.moveTo(-11 - rim, 106 + rim * 0.6);
  s.lineTo(11 + rim, 106 + rim * 0.6);
  s.lineTo(0, TIP - rim * 1.3);
  s.closePath();
  return s;
}

interface Kit extends ReliefScene {
  readonly camera: OrthographicCamera;
  readonly disc: Group;
  readonly fixed: Group;
  /** Reçoit, à la hauteur du disque, l'ombre du moyeu et du repère. */
  readonly top: Mesh;
  /** Plan invisible sous `top`, plus large que le disque : sans lui, le flou de l'ombre se casse au bord. */
  readonly deck: Mesh;
  readonly tones: readonly MeshPhysicalMaterial[];
  readonly inks: readonly Material[];
  parts: number;
}
function buildKit(): Kit {
  const relief = reliefScene(16, 25);
  fitRelief(relief, SIDE, SIDE);
  const plastic = (color: string): MeshPhysicalMaterial => new MeshPhysicalMaterial({ color, ...PLASTIC });
  const [tones, white, night] = [TONES.map((t) => plastic(t.body)), plastic("#FFFFFF"), plastic("#0D1B2A")];
  const solid = (g: BufferGeometry, m: Material, z: number): Mesh => {
    const it = new Mesh(g, m);
    it.position.z = z;
    it.castShadow = true;
    it.receiveShadow = true;
    return it;
  };
  const fixed = new Group();
  fixed.add(solid(hub(), white, 0), solid(slab(pointer(2.2), 4, 1), white, THICK + 1), solid(slab(pointer(0), 7, 2), night, THICK + 4));
  const top = new Mesh(new CircleGeometry(R - 0.5, 96), shadowInk());
  top.position.z = THICK + 0.05;
  top.receiveShadow = true;
  const deck = new Mesh(new PlaneGeometry(SIDE * 1.5, SIDE * 1.5), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  deck.position.z = THICK - 0.1;
  deck.castShadow = true;
  const disc = new Group();
  relief.scene.add(disc, fixed, top, deck);
  const half = SIDE / 2;
  const camera = new OrthographicCamera(-half, half, half, -half, 1, 1000);
  camera.position.z = 500;
  return { ...relief, camera, disc, fixed, top, deck, tones, inks: [...tones, white, night], parts: 0 };
}

export function createWheel3d(view: ModelView): Wheel3d | null {
  if (view.shared === undefined || view.shared() === null) return null;
  const shared = view.shared;
  let kit: Kit | null = null;
  const emptyDisc = (k: Kit): void => {
    (k.disc.children[0] as Mesh | undefined)?.geometry.dispose(); // une seule forme pour toutes les parts
    k.disc.clear();
  };
  const cut = (k: Kit, parts: number): void => {
    if (k.parts === parts) return;
    emptyDisc(k);
    k.parts = parts;
    const shape = slab(slice((2 * Math.PI) / parts), THICK, parts > 20 ? 0.7 : 1.3);
    for (let i = 0; i < parts; i++) {
      const it = new Mesh(shape, k.tones[partTone(i, parts)]!);
      it.rotation.z = (-2 * Math.PI * i) / parts;
      it.castShadow = true;
      k.disc.add(it);
    }
  };
  const write = (g: CanvasRenderingContext2D, labels: readonly string[], angle: number, side: number): void => {
    const unit = side / SIDE;
    const texts = labels.map(partLabel);
    g.font = `700 100px ${FONT}`;
    const long = Math.max(0.01, ...texts.map((t) => g.measureText(t).width / 100));
    const step = Math.min(1, (2 * Math.PI) / texts.length);
    // Même taille pour tous : la lettre la plus proche du moyeu tient encore dans sa part.
    const size = Math.min(BIGGEST, (FILL * step * OUT) / (0.8 + FILL * step * long), (OUT - HUB - 4) / long);
    g.font = `700 ${size * unit}px ${FONT}`;
    g.textBaseline = "middle";
    const lip = Math.max(0.6, size * unit * 0.045);
    texts.forEach((t, k) => {
      const tone = TONES[partTone(k, texts.length)]!;
      const left = leftHalf(k, texts.length, angle);
      g.textAlign = left ? "left" : "right";
      for (const [color, off] of [[tone.lip, lip], [tone.ink, 0]] as const) {
        g.save();
        g.translate(side / 2 + off, side / 2 + off);
        g.rotate(((partMiddle(k, texts.length) + angle - 90) * Math.PI) / 180);
        g.translate(OUT * unit, 0);
        if (left) g.rotate(Math.PI);
        g.fillStyle = color;
        g.fillText(t, 0, size * unit * 0.05);
        g.restore();
      }
    });
  };
  return {
    draw(labels, angle, side, into: WheelLayers) {
      const gl = shared();
      if (gl === null || labels.length === 0) return false;
      const k = (kit ??= buildKit());
      cut(k, labels.length);
      k.disc.rotation.z = (-angle * Math.PI) / 180;
      // Rendu plus grand que l'image, puis réduit : bords plus doux.
      const big = Math.min(MAX_DRAW_SIDE, side * 2);
      const pass = (to: HTMLCanvasElement, show: { readonly ground?: boolean; readonly disc?: boolean; readonly fixed?: boolean; readonly ink: boolean }): CanvasRenderingContext2D | null => {
        k.ground.visible = show.ground === true;
        k.disc.visible = show.disc === true;
        k.fixed.visible = show.fixed === true;
        k.top.visible = k.deck.visible = show.ink && show.fixed === true;
        for (const m of k.inks) m.colorWrite = m.depthWrite = show.ink;
        renderRelief(gl, k, k.camera, { w: big, h: big });
        to.width = to.height = side;
        const g = to.getContext("2d");
        if (g === null) return null;
        g.imageSmoothingQuality = "high";
        g.drawImage(gl.canvas, 0, 0, side, side);
        return g;
      };
      pass(into.under, { ground: true, disc: true, fixed: true, ink: false });
      const face = pass(into.disc, { disc: true, ink: true });
      pass(into.over, { fixed: true, ink: true });
      if (face !== null) write(face, labels, angle, side);
      gl.renderer.setSize(1, 1, false); // la toile partagée ne garde pas la mémoire d'une grande roue
      return true;
    },
    release() {
      if (kit === null) return;
      emptyDisc(kit);
      for (const o of [...kit.fixed.children, kit.top, kit.deck]) (o as Mesh).geometry.dispose();
      for (const m of [...kit.inks, kit.top.material as Material, kit.deck.material as Material]) m.dispose();
      kit.dispose();
      kit = null;
    },
  };
}
