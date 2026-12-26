/**
 * OT76 : dessin des dés, avec le seul `WebGLRenderer` de l'application, prêté par `model-view-three.ts` (`shared`). Deuxième
 * module qui importe `three` (GC17 du 21/11 renversée le 2026-12-25, OT76 : `three` n'est importé que par les modules
 * `platform/*-three.ts`, toujours chargés par `import()`). Tout ce qui est réglé ici sur le rendu partagé est remis en
 * place après chaque image.
 */
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  VSMShadowMap,
  type Texture,
} from "three";
import type { DieKind, DieSkin } from "../chance/dice/kinds";
import { PIPS } from "../chance/dice/look";
import { atlasGrid, cellHalf, dieMesh } from "../chance/dice/mesh";
import { fitWord, LINE } from "../chance/dice/words";
import { handful, outline, poseAt, tableFor, throwTries, tumble, type TableView } from "../chance/dice/throw";
import type { Dice3d } from "./dice-3d";
import type { ModelView } from "./model-view";

const CELL = 256;
/** OT79 : case d'un mot ou d'une image, plus fine qu'un chiffre. */
const FINE_CELL = 512;
/** Côté du carré plat d'une face du dé à six faces où tiennent un mot ou une image. */
const FLAT = 0.76;
/** Hauteur des chiffres, en unités du dé. */
const DIGIT: Readonly<Record<DieKind, number>> = { d4: 0.52, d6: 0.6, d8: 0.66, d10: 0.54, d12: 0.58, d20: 0.44 };
const PIP = 0.1;

/** Image des faces d'un dé ; `relief` : la même en gris, creux en noir (une image n'est pas creusée). */
function atlas(skin: DieSkin, relief: boolean): HTMLCanvasElement {
  const { faces, shape, look } = skin;
  const { cols, rows } = atlasGrid(faces.length);
  const cell = faces.some((f) => f.mark.type === "word" || f.mark.type === "image") ? FINE_CELL : CELL;
  const canvas = document.createElement("canvas");
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const g = canvas.getContext("2d")!;
  const unit = cell / (2 * cellHalf(shape));
  g.fillStyle = relief ? "#fff" : look.body;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = relief ? "#000" : look.ink;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  faces.forEach(({ mark }, i) => {
    const x = ((i % cols) + 0.5) * cell;
    const y = (Math.floor(i / cols) + 0.5) * cell;
    if (mark.type === "pips") {
      for (const [px, py] of PIPS[mark.n] ?? []) {
        g.beginPath();
        g.arc(x + px * 0.5 * unit, y + py * 0.5 * unit, (mark.n === 1 ? PIP * 1.35 : PIP) * unit, 0, 2 * Math.PI);
        g.fill();
      }
      return;
    }
    if (mark.type === "image") {
      const image = mark.picture.image();
      if (relief || image === null) return;
      const k = (FLAT * unit) / Math.max(mark.picture.w, mark.picture.h);
      const [w, h] = [mark.picture.w * k, mark.picture.h * k];
      g.drawImage(image, x - w / 2, y - h / 2, w, h);
      return;
    }
    if (mark.type === "word") {
      const side = FLAT * unit;
      const { lines, size } = fitWord(mark.text);
      g.font = `700 ${size * side}px Inter, "Segoe UI", sans-serif`;
      // La largeur vraie de la police a le dernier mot.
      const px = size * side * Math.min(1, side / Math.max(...lines.map((l) => g.measureText(l).width)));
      g.font = `700 ${px}px Inter, "Segoe UI", sans-serif`;
      lines.forEach((l, n) => g.fillText(l, x, y + (n - (lines.length - 1) / 2) * px * LINE + px * 0.35));
      return;
    }
    const size = DIGIT[shape] * unit * (mark.text.length > 1 ? 0.88 : 1) * 1.38; // un chiffre fait 0,72 de sa taille
    g.font = `700 ${size}px Inter, "Segoe UI", sans-serif`;
    const m = g.measureText(mark.text);
    const down = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    g.fillText(mark.text, x, y + down);
    if (mark.underline) g.fillRect(x - m.width / 2, y + down + size * 0.08, m.width, size * 0.085);
  });
  return canvas;
}

interface Kit {
  readonly geometry: BufferGeometry;
  readonly material: MeshPhysicalMaterial;
  readonly images: readonly Texture[];
}
function kitOf(skin: DieSkin): Kit {
  const m = dieMesh(skin.shape);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(m.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(m.normals, 3));
  geometry.setAttribute("uv", new BufferAttribute(m.uvs, 2));
  const map = new CanvasTexture(atlas(skin, false));
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new CanvasTexture(atlas(skin, true));
  bumpMap.anisotropy = 4;
  const material = new MeshPhysicalMaterial({ map, bumpMap, bumpScale: 2.5, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.3 });
  return { geometry, material, images: [map, bumpMap] };
}

export function createDice3d(view: ModelView): Dice3d | null {
  if (view.shared === undefined || view.shared() === null) return null;
  const shared = view.shared;
  let set: { scene: Scene; camera: PerspectiveCamera; sun: DirectionalLight; ground: Mesh<PlaneGeometry, ShadowMaterial>; meshes: { key: string; mesh: Mesh }[] } | null = null;
  const kits = new Map<string, Kit>();
  const kit = (k: DieSkin): Kit => {
    let it = kits.get(k.key);
    if (it === undefined) kits.set(k.key, (it = kitOf(k)));
    return it;
  };
  const build = (): NonNullable<typeof set> => {
    const scene = new Scene();
    scene.add(new HemisphereLight(0xffffff, new Color("#8E93A8"), 1.05), new AmbientLight(0xffffff, 0.35));
    const sun = new DirectionalLight(0xffffff, 1.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 6;
    sun.shadow.blurSamples = 12;
    const ground = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ color: 0x0d1b2a, opacity: 0.34 }));
    ground.receiveShadow = true;
    scene.add(sun, sun.target, ground);
    return { scene, camera: new PerspectiveCamera(), sun, ground, meshes: [] };
  };
  const aim = (s: NonNullable<typeof set>, t: TableView): void => {
    const [ex, ey, ez] = t.eye;
    const [near, far] = [ez * 0.4, ez + 2];
    const k = near / ez;
    // Cadre décentré : le plan de la table est exactement l'écran.
    s.camera.position.set(ex, ey, ez);
    s.camera.projectionMatrix.makePerspective((-t.w / 2 - ex) * k, (t.w / 2 - ex) * k, (t.h / 2 - ey) * k, (-t.h / 2 - ey) * k, near, far);
    s.camera.projectionMatrixInverse.copy(s.camera.projectionMatrix).invert();
    const long = Math.max(t.w, t.h);
    s.sun.position.set(-long * 0.38, long * 0.46, long);
    const c = s.sun.shadow.camera;
    [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-long * 0.62, long * 0.62, long * 0.62, -long * 0.62, long * 0.3, long * 1.9];
    c.updateProjectionMatrix();
    s.ground.scale.set(t.w * 1.5, t.h * 1.5, 1);
  };
  return {
    available: () => shared() !== null,
    tableFor,
    throwTries,
    poseAt,
    outline,
    handful,
    tumble,
    draw(dice, table, px) {
      const gl = shared();
      if (gl === null) return null;
      const s = (set ??= build());
      if (s.meshes.length !== dice.length || dice.some((d, i) => s.meshes[i]!.key !== d.skin.key)) {
        for (const m of s.meshes) s.scene.remove(m.mesh);
        s.meshes = dice.map(({ skin }) => {
          const k = kit(skin);
          const mesh = new Mesh(k.geometry, k.material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          s.scene.add(mesh);
          return { key: skin.key, mesh };
        });
      }
      dice.forEach(({ pose }, i) => {
        s.meshes[i]!.mesh.position.set(...pose.pos);
        s.meshes[i]!.mesh.quaternion.set(...pose.quat);
      });
      aim(s, table);
      const { renderer, canvas } = gl;
      const { enabled, type } = renderer.shadowMap;
      try {
        // Redonner sa taille à la toile la refait : seulement si elle a changé.
        if (canvas.width !== px.w || canvas.height !== px.h) {
          renderer.setPixelRatio(1);
          renderer.setSize(px.w, px.h, false);
        }
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = VSMShadowMap;
        renderer.render(s.scene, s.camera);
      } finally {
        renderer.shadowMap.enabled = enabled;
        renderer.shadowMap.type = type;
      }
      return canvas;
    },
    release() {
      for (const k of kits.values()) {
        k.geometry.dispose();
        k.material.dispose();
        for (const i of k.images) i.dispose();
      }
      kits.clear();
      if (set !== null) {
        set.ground.geometry.dispose();
        set.ground.material.dispose();
        set.sun.dispose();
        set = null;
        shared()?.renderer.setSize(1, 1, false);
      }
    },
    onLost: (cb) => view.onLost(cb),
  };
}
