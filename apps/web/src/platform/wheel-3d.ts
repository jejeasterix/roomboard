/** OT88 : ce que la roue du tirage demande à la 3D. Types seuls : `wheel-three.ts`, qui importe `three`, est chargé par `import()`. */

/** Trois images carrées superposées : seule celle du disque tourne ; l'ombre, le moyeu et le repère sont fixes. */
export interface WheelLayers {
  readonly under: HTMLCanvasElement;
  readonly disc: HTMLCanvasElement;
  readonly over: HTMLCanvasElement;
}
export interface Wheel3d {
  /** Peint la roue tournée de `angle` (degrés, sens horaire), lumière et noms justes à cet angle ; faux sans 3D. */
  draw(labels: readonly string[], angle: number, side: number, into: WheelLayers): boolean;
  /** Rend la mémoire ; le prochain `draw` refait tout. */
  release(): void;
}
export type Wheel3dLoader = () => Promise<Wheel3d | null>;
/** Côté de la roue en unités de dessin, partagé avec la roue plate ; rayon du disque ; rayon qui contient tout, repère compris. */
export const WHEEL_SIDE = 220;
export const WHEEL_R = 96;
export const WHEEL_REACH = 108;
