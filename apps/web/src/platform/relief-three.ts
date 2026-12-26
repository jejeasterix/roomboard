/**
 * Matière, lumière et ombre des objets en relief (OT76, sorties de `dice-three.ts` le 2026-12-26, OT88) : du plastique satiné
 * éclairé d'en haut à gauche, posé sur l'écran (plan z = 0). Tout se dessine avec le seul `WebGLRenderer` de l'application, prêté
 * par `model-view-three.ts` ; ce qui est réglé dessus est remis en place après chaque image.
 */
import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  VSMShadowMap,
  type Camera,
} from "three";
import type { ModelView, PixelSize } from "./model-view";

export type SharedView = NonNullable<ReturnType<NonNullable<ModelView["shared"]>>>;
/** Ce que `renderRelief` emploie du rendu partagé. */
export interface ReliefTarget {
  readonly renderer: Pick<SharedView["renderer"], "setPixelRatio" | "setSize" | "render"> & { readonly shadowMap: Pick<SharedView["renderer"]["shadowMap"], "enabled" | "type"> };
  readonly canvas: HTMLCanvasElement;
}

export const PLASTIC = { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.3 } as const;
export const shadowInk = (): ShadowMaterial => new ShadowMaterial({ color: 0x0d1b2a, opacity: 0.34 });

export interface ReliefScene {
  readonly scene: Scene;
  readonly sun: DirectionalLight;
  readonly ground: Mesh<PlaneGeometry, ShadowMaterial>;
  dispose(): void;
}
/** Force des lumières ; le soleil garde partout la même direction (`SUN`). */
export interface ReliefLight {
  readonly sky: number;
  readonly ground: string;
  readonly ambient: number;
  readonly sun: number;
}
const DICE_LIGHT: ReliefLight = { sky: 1.05, ground: "#8E93A8", ambient: 0.35, sun: 1.9 };
/** Direction du soleil : en haut à gauche, devant l'écran. */
const SUN = [-0.38, 0.46, 1] as const;
/** `blur` : rayon du flou de l'ombre, en points de sa carte ; `samples` : sa finesse. */
export function reliefScene(blur: number, samples: number, light = DICE_LIGHT): ReliefScene {
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, new Color(light.ground), light.sky), new AmbientLight(0xffffff, light.ambient));
  const sun = new DirectionalLight(0xffffff, light.sun);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = blur;
  sun.shadow.blurSamples = samples;
  const ground = new Mesh(new PlaneGeometry(1, 1), shadowInk());
  ground.name = "relief-ground";
  ground.receiveShadow = true;
  scene.add(sun, sun.target, ground);
  return {
    scene,
    sun,
    ground,
    dispose() {
      ground.geometry.dispose();
      ground.material.dispose();
      sun.dispose();
    },
  };
}
/** Soleil et sol à la taille de la vue, en unités de la scène. */
export function fitRelief({ sun, ground }: ReliefScene, w: number, h: number): void {
  const long = Math.max(w, h);
  sun.position.set(...SUN).multiplyScalar(long);
  const c = sun.shadow.camera;
  [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-long * 0.62, long * 0.62, long * 0.62, -long * 0.62, long * 0.3, long * 1.9];
  c.updateProjectionMatrix();
  ground.scale.set(w * 1.5, h * 1.5, 1);
}
/** Dessine la scène sur la toile partagée, à la taille `px`. */
export function renderRelief({ renderer, canvas }: ReliefTarget, { scene }: ReliefScene, camera: Camera, px: PixelSize): void {
  const { enabled, type } = renderer.shadowMap;
  try {
    // Redonner sa taille à la toile la refait : seulement si elle a changé.
    if (canvas.width !== px.w || canvas.height !== px.h) {
      renderer.setPixelRatio(1);
      renderer.setSize(px.w, px.h, false);
    }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = VSMShadowMap;
    renderer.render(scene, camera);
  } finally {
    renderer.shadowMap.enabled = enabled;
    renderer.shadowMap.type = type;
  }
}
