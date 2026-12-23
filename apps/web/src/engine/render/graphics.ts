/**
 * OR91 (A9) : relevé graphique de la page montrée. Dit si la carte graphique dessine (nom du moteur), la taille des deux
 * canvas et ce que le navigateur a vraiment accordé à la couche vive : lu sur les contextes ouverts, jamais supposé.
 */
export interface GraphicsReadout {
  /** Nom du moteur graphique (WebGL) ; null si le navigateur ne le donne pas. */
  readonly engine: string | null;
  readonly scene: readonly [number, number];
  readonly live: readonly [number, number];
  readonly sceneAlpha: boolean | null;
  readonly desynchronized: boolean | null;
}

type Attributes = { readonly alpha?: boolean; readonly desynchronized?: boolean };
type Reader = { getContextAttributes?(): Attributes | null } | null;

/** Attributs du contexte déjà ouvert : `getContext` rend le même contexte pour le même genre, null pour un autre. */
function attributes(canvas: HTMLCanvasElement): Attributes | null {
  const ctx = (canvas.getContext("2d") as Reader) ?? (canvas.getContext("webgl2") as Reader);
  return ctx?.getContextAttributes?.() ?? null;
}

let engine: string | null | undefined;

/** Lu une fois par page : la sonde ouvre un contexte WebGL, rendu aussitôt. */
function engineName(doc: Document): string | null {
  if (engine !== undefined) return engine;
  engine = null;
  try {
    const gl = doc.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name: unknown = gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null;
    if (typeof name === "string" && name !== "") engine = name;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    // WebGL refusé : nom inconnu
  }
  return engine;
}

export function readGraphics(scene: HTMLCanvasElement, live: HTMLCanvasElement): GraphicsReadout {
  return {
    engine: engineName(scene.ownerDocument),
    scene: [scene.width, scene.height],
    live: [live.width, live.height],
    sceneAlpha: attributes(scene)?.alpha ?? null,
    desynchronized: attributes(live)?.desynchronized ?? null,
  };
}

const yesNo = (v: boolean | null): string => (v === null ? "inconnu" : v ? "oui" : "non");

/** Relevé en clair (« Réglages » et banc), à recopier ou à photographier pendant un essai sur écran interactif. */
export function graphicsText(g: GraphicsReadout): string {
  return `Dessin : ${g.engine ?? "moteur inconnu"} · surface ${g.scene[0]} × ${g.scene[1]} px · affichage direct : ${yesNo(g.desynchronized)}`;
}
