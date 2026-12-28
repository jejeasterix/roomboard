/** Teintes des métaux des pièces, au vrai dessin (OT91) ou simplifié (OT93). */
import { METAL_FILL, type Metal } from "../maths/currencies";

/** Teintes d'un métal : fond, haut des reliefs, terres, trait. */
interface Shades {
  readonly base: string;
  readonly high: string;
  readonly land: string;
  readonly ink: string;
}
export const METALS: Readonly<Record<Metal, Shades>> = {
  copper: { base: METAL_FILL.copper, high: "#fbe3d5", land: "#b0684a", ink: "#4f1f0e" },
  gold: { base: METAL_FILL.gold, high: "#fdf4cf", land: "#b8952f", ink: "#453204" },
  silver: { base: METAL_FILL.silver, high: "#ffffff", land: "#9ba0a4", ink: "#262b30" },
};
