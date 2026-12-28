/**
 * Rendu 3D partagé (C15, X4, X22, X26, X27, DAX3, DAX4) : un seul `WebGLRenderer` pour toute l'application, sur un canvas
 * hors DOM, prêté aux dés (`shared`, OT76) ; un seul modèle dans la scène à la fois ; garde des URL : seules les `blob:` des fichiers du modèle passent,
 * `data:` devient `blob:`, tout le reste est une `blob:` vide comptée « fichier lié absent ». Seuls ce fichier et
 * les autres `platform/*-three.ts` (dés OT76, roue OT88) importent three (GC17, revue le 2026-12-25), chargés par `import()` au premier besoin (X20).
 */
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Euler,
  GreaterDepth,
  Group,
  HemisphereLight,
  LoadingManager,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  Sphere,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { PLYLoader } from "three/addons/loaders/PLYLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { isExploded, readSolidBlob, solidFrame, solidMesh, solidPieces, solidSilhouette, SOLID_BOX, SOLID_EDGE, SOLID_FOV_DEG, type SolidSpec } from "../engine/maths/solids";
import type { ModelCamera } from "../engine/render/model-frames";
import { SHADOW_MARGIN } from "../engine/render/solid-shadow";
import {
  COMPRESSED_MESSAGE,
  baseName,
  glbJsonText,
  gltfCompression,
  normalizePath,
} from "./model3d-import";
import { MAX_DRAW_SIDE, type LoadedModel, type ModelSource, type ModelView, type PixelSize } from "./model-view";
import { fitRelief, PLASTIC, reliefScene, renderRelief, type ReliefScene, type ReliefTarget } from "./relief-three";

export const FIELD_OF_VIEW = 35;
/** OH49 : champ de vue des solides (défini avec leur maths, `SOLID_FOV_DEG`) ; la caméra recule d'autant. */
export const SOLID_FIELD_OF_VIEW = SOLID_FOV_DEG;
/** OT89 : éclairage des solides. Le soleil des dés ne porte que l'ombre ; une lampe du même côté, plus rasante, éclaire les faces :
 *  avec la lumière des dés, une face tombait à 22 % de la plus claire et deux voisines se confondaient (seuils d'OJ8 : 45 % et 8 %). */
const SOLID_LIGHT = { sky: 1.35, ground: "#BABCC6", ambient: 0.78, sun: 0, lamp: 1.3, from: [-0.47, 0.7, 0.53] } as const;

/** OJ8 : éclairement relatif (même unité pour toutes les faces) d'une face de normale `n` (repère du solide) vue sous `v`. Le solide
 *  tourne devant une caméra fixe : mêmes termes que les lumières de la scène, dans le repère de l'écran. */
export function solidFaceLight(n: readonly [number, number, number], v: ModelCamera): number {
  const at = new Vector3(...n).applyEuler(solidTurn(v));
  const lit = Math.max(0, at.dot(new Vector3(...SOLID_LIGHT.from).normalize()));
  const ground = new Color(SOLID_LIGHT.ground).r; // linéaire, comme three
  const sky = ground + (1 - ground) * (0.5 + 0.5 * at.y);
  return SOLID_LIGHT.sky * sky + SOLID_LIGHT.ambient + SOLID_LIGHT.lamp * lit;
}
/** Rotation du solide qui le montre comme une caméra placée en `v`. */
const solidTurn = (v: ModelCamera): Euler => new Euler(v.pitch, -v.yaw, 0);
export const MESH_GREY = "#b8bec6";
/** Attente des textures d'un OBJ + MTL (chargées après `parse`). */
const TEXTURE_WAIT_MS = 15_000;
/** Schéma (`http:`, `file:`…) ou `//hôte` : jamais ouvert (même règle que `resolveReference`, T3). */
const REMOTE = /^(?:[a-z][a-z0-9+.-]+:|\/\/)/i;
const DRACO = "KHR_draco_mesh_compression";

export interface UrlPort {
  create(b: Blob): string;
  revoke(u: string): void;
}
export interface RendererLike {
  setSize(w: number, h: number, style: boolean): void;
  setPixelRatio(r: number): void;
  setClearColor(c: number, a: number): void;
  render(scene: Scene, camera: PerspectiveCamera): void;
  readonly shadowMap: ReliefTarget["renderer"]["shadowMap"];
  dispose(): void;
}
export interface ThreeViewDeps {
  /** Canvas du rendu ; défaut : `document.createElement("canvas")`, jamais posé dans le DOM. */
  readonly createCanvas?: () => HTMLCanvasElement;
  /** Rendu (tests : un faux) ; défaut : `WebGLRenderer` ; une exception = pas de WebGL (X26). */
  readonly createRenderer?: (canvas: HTMLCanvasElement) => RendererLike;
  readonly urls?: UrlPort;
}

const safeDecode = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** Contenu d'une URL `data:` (base64 ou texte) ; null si mal formée. */
export function dataUrlBlob(url: string): Blob | null {
  const m = /^data:([^,]*),(.*)$/is.exec(url);
  if (m === null) return null;
  const meta = m[1] ?? "";
  const base64 = /;base64$/i.test(meta);
  const type = (base64 ? meta.slice(0, -7) : meta).split(";")[0] || "application/octet-stream";
  try {
    if (!base64) return new Blob([decodeURIComponent(m[2] ?? "")], { type });
    const bin = atob(m[2] ?? "");
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return new Blob([out], { type });
  } catch {
    return null;
  }
}

/** X27, DAX4 : URL demandée par three → URL sûre. `blob:` inchangée ; `data:` → `blob:` neuve ; distante → vide et
 *  absente ; connue (chemin normalisé, puis nom de base unique, URI décodée) → sa `blob:` ; inconnue → vide et absente.
 *  « Vide » : `empty`, image comprise (GLTFLoader rend alors une texture nulle, voir `load`). */
export function guardUrl(
  url: string,
  known: ReadonlyMap<string, string>,
  missing: string[],
  toBlobUrl: (b: Blob) => string,
  empty: string,
): string {
  if (url.startsWith("blob:")) return url;
  if (/^data:/i.test(url)) {
    const b = dataUrlBlob(url);
    return b === null ? empty : toBlobUrl(b);
  }
  const decoded = safeDecode(url);
  if (!REMOTE.test(url)) {
    const direct = known.get(normalizePath(decoded)) ?? known.get(normalizePath(url));
    if (direct !== undefined) return direct;
    const b = baseName(decoded).toLowerCase();
    const hits = [...known.keys()].filter((k) => baseName(k).toLowerCase() === b);
    if (b !== "" && hits.length === 1) return known.get(hits[0]!)!;
  }
  if (!missing.includes(decoded)) missing.push(decoded);
  return empty;
}

/** X4 : caméra sur la sphère englobante (centre à l'origine), à la distance qui la fait tenir dans le champ. */
export function orbitPose(
  v: ModelCamera,
  radius: number,
  aspect: number,
  fovDeg = FIELD_OF_VIEW,
): { x: number; y: number; z: number; near: number; far: number } {
  const half = (fovDeg * Math.PI) / 360;
  const fit = aspect >= 1 ? half : Math.atan(Math.tan(half) * aspect);
  const d = radius / Math.sin(fit);
  return {
    x: d * Math.cos(v.pitch) * Math.sin(v.yaw),
    y: d * Math.sin(v.pitch),
    z: d * Math.cos(v.pitch) * Math.cos(v.yaw),
    near: Math.max(d - radius * 1.5, d * 0.01),
    far: d + radius * 1.5,
  };
}

interface Internal {
  readonly pivot: Group;
  /** OH49 M14 : change quand le dépliage change (la forme déplie n'a pas la même sphère). */
  radius: number;
  readonly urls: string[];
  /** OH49 : solide fabriqué par le code (réglages lus dans le GLB) ; absent : relief importé, rendu inchangé (GC2). */
  solid?: SolidParts;
  /** Vue éclatée : index de la pièce choisie, surlignée par ses arêtes (réglage de séance, jamais écrit dans le GLB). */
  piece?: number | null;
}

/** Largeur des traits, en unités de la page pour la boîte posée (`SOLID_BOX`) : elle suit la taille du solide, à l'écran comme dans
 *  l'instantané. OT89, 26/12/2026 : renverse « 2 px de l'image rendue » (OH49 #9, #12), moins d'un demi-pixel une fois sur la page.
 *  Pièce choisie : blanc bordé de marine, le violet de la charte ne se voit pas sur les faces (renverse OJ7). */
const EDGE = { front: 4, back: 3, piece: 6, rim: 10 } as const;
/** Pointillés des arêtes cachées, en unités du solide (cube de côté 1). */
const DASH = { dashSize: 0.07, gapSize: 0.05 } as const;

interface SolidParts {
  readonly spec: SolidSpec;
  /** Contour vu des ronds (génératrices, cercle de la sphère), recalculé à chaque vue ; null pour un polyèdre. */
  readonly contour: LineSegments2 | null;
  /** Traits et leur largeur (`EDGE`). */
  readonly lines: readonly (readonly [LineMaterial, number])[];
}

/** OH49 (#9) : faces (une couleur par sommet, lue en sRVB), arêtes pleines devant, arêtes en pointillés derrière les faces
 *  (test de profondeur inversé) si `hidden`, contour vu des ronds. Les faces sont repoussées en profondeur pour que les
 *  arêtes qui les bordent passent devant. */
function solidRoot(spec: SolidSpec, piece: number | null = null): { root: Group; parts: SolidParts } {
  const m = solidMesh(spec);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(m.positions, 3));
  const lin = new Float32Array(m.faceColors.length);
  const c = new Color();
  for (let i = 0; i + 2 < lin.length; i += 3) {
    c.setRGB(m.faceColors[i]!, m.faceColors[i + 1]!, m.faceColors[i + 2]!, SRGBColorSpace);
    lin[i] = c.r;
    lin[i + 1] = c.g;
    lin[i + 2] = c.b;
  }
  geo.setAttribute("color", new BufferAttribute(lin, 3));
  geo.setIndex(new BufferAttribute(m.indices, 1));
  geo.computeVertexNormals();
  const faces = new Mesh(
    geo,
    new MeshPhysicalMaterial({ ...PLASTIC, vertexColors: true, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  );
  faces.name = "solid-faces";
  faces.castShadow = true; // aucune ombre reçue : les faces gardent chacune leur teinte
  const root = new Group();
  root.add(faces);
  const lines: [LineMaterial, number][] = [];
  const draw = (name: string, geometry: LineSegmentsGeometry, order: number, width: number, extra: ConstructorParameters<typeof LineMaterial>[0] = {}): LineSegments2 => {
    const it = new LineSegments2(geometry, new LineMaterial({ color: new Color(SOLID_EDGE).getHex(), ...extra }));
    it.name = name;
    it.renderOrder = order;
    lines.push([it.material, width]);
    root.add(it);
    return it;
  };
  const edges = new LineSegmentsGeometry().setPositions(m.edges);
  draw("solid-edges", edges, 1, EDGE.front);
  if (spec.hidden) draw("solid-edges-hidden", edges, 2, EDGE.back, { dashed: true, ...DASH, depthFunc: GreaterDepth, depthWrite: false }).computeLineDistances();
  const chosen = piece !== null && isExploded(spec) ? solidPieces(spec)[piece] : undefined;
  if (chosen !== undefined && chosen.mesh.edges.length > 0) {
    const mark = new LineSegmentsGeometry().setPositions(chosen.mesh.edges);
    draw("solid-piece-rim", mark, 3, EDGE.rim);
    draw("solid-piece", mark, 4, EDGE.piece, { color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  }
  let contour: LineSegments2 | null = null;
  if (spec.kind === "cylinder" || spec.kind === "cone" || spec.kind === "sphere") {
    // Posé sur le bord de la surface, qui en cachait la moitié ; éclaté, une autre pièce peut le cacher.
    contour = draw("solid-contour", new LineSegmentsGeometry(), 1, EDGE.front, { depthTest: isExploded(spec) });
    contour.visible = false;
  }
  return { root, parts: { spec, contour, lines } };
}

/** OH49 M14 : solide de `spec`, recentré sur sa sphère englobante ; rayon et racine. Éclaté : cadre de `solidFrame` (le rayon ne
 *  dépend que de l'écartement, la vue ne saute pas quand une pièce bouge). */
function centeredSolid(spec: SolidSpec, piece: number | null = null): { root: Group; parts: SolidParts; radius: number } {
  const { root, parts } = solidRoot(spec, piece);
  if (isExploded(spec)) {
    const f = solidFrame(spec);
    root.position.set(-f.centre[0], -f.centre[1], -f.centre[2]);
    return { root, parts, radius: f.radius };
  }
  const sphere = new Box3().setFromObject(root.getObjectByName("solid-faces") ?? root).getBoundingSphere(new Sphere());
  if (!Number.isFinite(sphere.radius) || sphere.radius <= 0) throw new Error("solide vide");
  root.position.sub(sphere.center);
  return { root, parts, radius: sphere.radius };
}

/** OH49 (#9) : contour vu de `v`, et largeur des traits à la taille de la boîte `px`. */
function aimSolid(parts: SolidParts, v: ModelCamera, px: PixelSize): void {
  for (const [mat, width] of parts.lines) mat.linewidth = Math.max(1, (width * Math.max(px.w, px.h)) / SOLID_BOX.w);
  const contour = parts.contour;
  if (contour === null) return;
  const seg = solidSilhouette(parts.spec, v);
  const old = contour.geometry;
  if (seg.length === 0) {
    contour.visible = false;
    return;
  }
  contour.geometry = new LineSegmentsGeometry().setPositions(seg);
  old.dispose();
  contour.visible = true;
}

interface SolidStage extends ReliefScene {
  readonly camera: PerspectiveCamera;
}
function solidStage(): SolidStage {
  const relief = reliefScene(14, 25, SOLID_LIGHT);
  const lamp = new DirectionalLight(0xffffff, SOLID_LIGHT.lamp);
  lamp.position.set(...SOLID_LIGHT.from);
  relief.scene.add(lamp);
  return { ...relief, camera: new PerspectiveCamera(SOLID_FIELD_OF_VIEW) };
}
/** OT89 : tourne le solide devant la caméra fixe, pose le sol sous son point le plus reculé et cadre la boîte `px` comme avant ;
 *  l'image déborde de `SHADOW_MARGIN` à droite et en bas. Rend la taille de l'image. */
function aimStage(stage: SolidStage, it: Internal, v: ModelCamera, px: PixelSize): PixelSize {
  it.pivot.setRotationFromEuler(solidTurn(v));
  it.pivot.updateMatrixWorld(true);
  const faces = it.pivot.getObjectByName("solid-faces") as Mesh;
  const e = faces.matrixWorld.elements;
  const p = faces.geometry.getAttribute("position");
  let low = 0;
  for (let i = 0; i < p.count; i++) low = Math.min(low, e[2]! * p.getX(i) + e[6]! * p.getY(i) + e[10]! * p.getZ(i) + e[14]!);
  // Une pièce tirée très loin derrière le cadre ne recule pas le sol : il sortirait du champ, et l'ombre avec lui.
  stage.ground.position.z = Math.max(low, -it.radius) - it.radius * 0.005;
  fitRelief(stage, it.radius * 3.4, it.radius * 3.4); // plus large que l'image : le bord de la carte d'ombre laisse des traces
  const { camera } = stage;
  const out = { w: Math.round(px.w * (1 + SHADOW_MARGIN)), h: Math.round(px.h * (1 + SHADOW_MARGIN)) };
  const pose = orbitPose({ yaw: 0, pitch: 0 }, it.radius, px.w / px.h, SOLID_FIELD_OF_VIEW);
  camera.position.z = pose.z;
  camera.aspect = px.w / px.h;
  camera.near = pose.near;
  camera.far = pose.far;
  camera.setViewOffset(px.w, px.h, 0, 0, out.w, out.h); // recalcule la projection
  return out;
}

const grey = (vertexColors: boolean): MeshStandardMaterial =>
  new MeshStandardMaterial({ color: vertexColors ? 0xffffff : MESH_GREY, vertexColors });

function disposeTree(root: Object3D): void {
  root.traverse((o) => {
    const mesh = o as Partial<Mesh>;
    mesh.geometry?.dispose();
    const mats = mesh.material === undefined ? [] : Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats as Material[]) {
      for (const value of Object.values(m)) {
        if (value !== null && typeof value === "object" && "isTexture" in value) (value as { dispose(): void }).dispose();
      }
      m.dispose();
    }
  });
}

/** Attente des chargements lancés par le gestionnaire après `parse` (textures d'un MTL). */
function settled(manager: LoadingManager): { started(): boolean; done: Promise<void> } {
  let begun = false;
  let finish: () => void = () => undefined;
  const done = new Promise<void>((r) => {
    finish = r;
  });
  manager.onStart = () => {
    begun = true;
  };
  manager.onLoad = () => finish();
  return { started: () => begun, done };
}

const record = (x: unknown): Record<string, unknown> | null =>
  x !== null && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/** JSON sans Draco s'il n'est qu'« utilisé » (les primitives gardent leurs attributs non compressés) ; null si rien à
 *  retirer. Sans cela, three exige un `DRACOLoader` dès que l'extension figure dans `extensionsUsed`. */
function withoutOptionalDraco(text: string): string | null {
  let json: Record<string, unknown> | null;
  try {
    json = record(JSON.parse(text));
  } catch {
    return null;
  }
  const used = json?.extensionsUsed;
  if (json === null || !Array.isArray(used) || !used.includes(DRACO)) return null;
  json.extensionsUsed = used.filter((e) => e !== DRACO);
  for (const mesh of list(json.meshes)) {
    for (const p of list(record(mesh)?.primitives)) {
      const ext = record(record(p)?.extensions);
      if (ext !== null) delete ext[DRACO];
    }
  }
  return JSON.stringify(json);
}

/** GLB dont le bloc JSON est remplacé par `json` (bourré d'espaces), les blocs suivants gardés tels quels. */
function withJsonChunk(glb: ArrayBuffer, json: string): ArrayBuffer {
  const bytes = new Uint8Array(glb);
  const v = new DataView(glb);
  const end = Math.min(v.getUint32(8, true), bytes.length);
  const rest = bytes.subarray(20 + v.getUint32(12, true), end);
  const text = new TextEncoder().encode(json);
  const jl = (text.length + 3) & ~3;
  const out = new Uint8Array(20 + jl + rest.length);
  out.set(bytes.subarray(0, 8));
  const o = new DataView(out.buffer);
  o.setUint32(8, out.length, true);
  o.setUint32(12, jl, true);
  o.setUint32(16, 0x4e4f534a, true);
  out.set(text, 20);
  out.fill(0x20, 20 + text.length, 20 + jl);
  out.set(rest, 20 + jl);
  return out.buffer;
}

/** X18 : compression exigée (Draco, meshopt, KTX2) → refus avec le message ; Draco seulement utilisé → retiré. */
function prepareGltf(format: "glb" | "gltf", buf: ArrayBuffer): string | ArrayBuffer {
  const text = format === "gltf" ? new TextDecoder().decode(buf) : glbJsonText(new Uint8Array(buf));
  if (text === null) return buf; // GLB mal formé : three le refuse
  if (gltfCompression(text) !== null) throw new Error(COMPRESSED_MESSAGE);
  const lean = withoutOptionalDraco(text);
  if (format === "gltf") return lean ?? text;
  return lean === null ? buf : withJsonChunk(buf, lean);
}

async function parse(src: ModelSource, manager: LoadingManager): Promise<Object3D> {
  const buf = await src.main.arrayBuffer();
  if (src.format === "glb" || src.format === "gltf") {
    const data = prepareGltf(src.format, buf);
    return (await new GLTFLoader(manager).parseAsync(data, "")).scene; // animations ignorées (X22)
  }
  if (src.format === "obj") {
    const obj = new OBJLoader(manager);
    const mtl = [...src.files.entries()].find(([p]) => p.toLowerCase().endsWith(".mtl"));
    if (mtl !== undefined) {
      const creator = new MTLLoader(manager).parse(await mtl[1].text(), "");
      creator.preload();
      obj.setMaterials(creator);
    }
    const group = obj.parse(new TextDecoder().decode(buf));
    if (mtl === undefined) {
      group.traverse((o) => {
        if (o instanceof Mesh) o.material = grey(false);
      });
    }
    return group;
  }
  const geometry: BufferGeometry = src.format === "stl" ? new STLLoader(manager).parse(buf) : new PLYLoader(manager).parse(buf);
  const colors = geometry.hasAttribute("color");
  let object: Object3D;
  if (src.format === "ply" && geometry.index === null) {
    object = new Points(
      geometry,
      new PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: colors, color: colors ? 0xffffff : MESH_GREY }),
    );
  } else {
    if (src.format === "stl" || !geometry.hasAttribute("normal")) geometry.computeVertexNormals();
    object = new Mesh(geometry, grey(colors));
  }
  object.rotation.x = -Math.PI / 2; // HX1-7 : Z en haut → Y en haut
  const g = new Group();
  g.add(object);
  return g;
}

export function createThreeModelView(deps: ThreeViewDeps = {}): ModelView {
  const urls: UrlPort = deps.urls ?? { create: (b) => URL.createObjectURL(b), revoke: (u) => URL.revokeObjectURL(u) };
  const canvas = (deps.createCanvas ?? (() => document.createElement("canvas")))();
  const make =
    deps.createRenderer ??
    ((c: HTMLCanvasElement) => new WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }));
  let renderer: RendererLike | null = null;
  try {
    renderer = make(canvas);
    renderer.setClearColor(0x000000, 0);
  } catch {
    renderer = null; // X26 : aucune exception ne sort, l'instantané reste
  }
  let alive = renderer !== null;
  const lost = new Set<() => void>();
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    if (!alive) return;
    alive = false;
    for (const cb of [...lost]) cb();
  });
  // three restaure lui-même son état sur le contexte rendu ; la vue redevient disponible (une nouvelle perte est redite).
  canvas.addEventListener("webglcontextrestored", () => {
    alive = renderer !== null;
  });
  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 4 / 3, 0.01, 1000);
  scene.add(new HemisphereLight(0xffffff, 0x444444, 1.2));
  const key = new DirectionalLight(0xffffff, 1.5);
  key.position.set(1, 1, 2);
  camera.add(key); // X22 : lumière liée à la caméra
  scene.add(camera);
  let solids: SolidStage | null = null;
  const models = new WeakMap<LoadedModel, Internal>();
  let shown: Internal | null = null;

  /** Refait la racine du solide depuis `spec` (pièce choisie gardée). */
  const reshape = (it: Internal, spec: SolidSpec): void => {
    const next = centeredSolid(spec, it.piece ?? null);
    for (const old of [...it.pivot.children]) {
      it.pivot.remove(old);
      disposeTree(old);
    }
    it.pivot.add(next.root);
    it.solid = next.parts;
    it.radius = next.radius;
  };

  const draw = (m: LoadedModel, v: ModelCamera, px: PixelSize): HTMLCanvasElement | null => {
    const it = models.get(m);
    if (renderer === null || !alive || it === undefined) return null;
    const stage = it.solid === undefined ? null : (solids ??= solidStage());
    if (shown !== it) {
      shown?.pivot.removeFromParent();
      (stage?.scene ?? scene).add(it.pivot);
      shown = it;
    }
    if (stage !== null && it.solid !== undefined) {
      const k = Math.min(1, MAX_DRAW_SIDE / Math.round(Math.max(px.w, px.h) * (1 + SHADOW_MARGIN))); // X22, débord compris
      const box = k === 1 ? px : { w: Math.max(1, Math.floor(px.w * k)), h: Math.max(1, Math.floor(px.h * k)) };
      aimSolid(it.solid, v, box);
      const out = aimStage(stage, it, v, box);
      renderRelief({ renderer, canvas }, stage, stage.camera, out);
      return canvas;
    }
    renderer.setPixelRatio(1);
    renderer.setSize(px.w, px.h, false);
    const pose = orbitPose(v, it.radius, px.w / px.h);
    camera.aspect = px.w / px.h;
    camera.near = pose.near;
    camera.far = pose.far;
    camera.position.set(pose.x, pose.y, pose.z);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return canvas;
  };

  return {
    available: () => renderer !== null && alive,
    shared: () => (renderer !== null && alive && renderer instanceof WebGLRenderer ? { renderer, canvas } : null),
    async load(src) {
      const own: string[] = [];
      const mk = (b: Blob): string => {
        const u = urls.create(b);
        own.push(u);
        return u;
      };
      const known = new Map<string, string>();
      for (const [p, b] of src.files) known.set(normalizePath(p), mk(b));
      const empty = mk(new Blob([]));
      const missing: string[] = [];
      const manager = new LoadingManager();
      // Image absente : `blob:` vide aussi. GLTFLoader 0.187 rend alors une texture nulle (`loadTextureImage` rattrape
      // l'erreur) et le matériau garde sa couleur de base ; un PNG transparent de remplacement la noircirait.
      manager.setURLModifier((u) => guardUrl(u, known, missing, mk, empty));
      const wait = settled(manager);
      try {
        // OH49 (DA-1) : un GLB porteur de réglages de solide est dessiné depuis ses réglages ; tout autre fichier : lecteur.
        // OH49 (relecture) : en-tête et bloc JSON seulement ; le fichier entier n'est lu que par le lecteur glTF.
        const spec = src.format === "glb" ? await readSolidBlob(src.main) : null;
        if (spec !== null) {
          const { root, parts, radius } = centeredSolid(spec);
          const pivot = new Group();
          pivot.add(root);
          const m: LoadedModel = { missing, shadow: true };
          models.set(m, { pivot, radius, urls: own, solid: parts });
          return m;
        }
        const root = await parse(src, manager);
        if (wait.started()) {
          let timer: ReturnType<typeof setTimeout> | undefined;
          await Promise.race([
            wait.done,
            new Promise<void>((r) => {
              timer = setTimeout(r, TEXTURE_WAIT_MS);
            }),
          ]);
          clearTimeout(timer);
        }
        const sphere = new Box3().setFromObject(root).getBoundingSphere(new Sphere());
        if (!Number.isFinite(sphere.radius) || sphere.radius <= 0) throw new Error("modèle 3D vide");
        root.position.sub(sphere.center);
        const pivot = new Group();
        pivot.add(root);
        const m: LoadedModel = { missing };
        models.set(m, { pivot, radius: sphere.radius, urls: own });
        return m;
      } catch (e) {
        for (const u of own) urls.revoke(u);
        throw e instanceof Error ? e : new Error(String(e));
      }
    },
    draw,
    snapshot(m, v, px) {
      const c = draw(m, v, px);
      if (c === null) return Promise.resolve(null);
      return new Promise<Blob | null>((resolve) => c.toBlob((b) => resolve(b), "image/png"));
    },
    setUnfold(m, t) {
      const it = models.get(m);
      if (it !== undefined && it.solid !== undefined) reshape(it, { ...it.solid.spec, unfold: t });
    },
    reshape(m, spec) {
      const it = models.get(m);
      if (it !== undefined && it.solid !== undefined) reshape(it, spec);
    },
    highlightPiece(m, i) {
      const it = models.get(m);
      if (it === undefined || it.solid === undefined || (it.piece ?? null) === i) return;
      it.piece = i;
      reshape(it, it.solid.spec);
    },
    release(m) {
      const it = models.get(m);
      if (it === undefined) return;
      models.delete(m);
      if (shown === it) {
        it.pivot.removeFromParent();
        shown = null;
      }
      disposeTree(it.pivot);
      for (const u of it.urls) urls.revoke(u);
    },
    onLost(cb) {
      lost.add(cb);
      return () => {
        lost.delete(cb);
      };
    },
  };
}
