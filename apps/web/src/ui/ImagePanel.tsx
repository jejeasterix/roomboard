/**
 * Panneau de retouche d'une image (C5, I25-I27, I31) : géométrie immédiate (Rogner, Retourner, Tourner : une étape
 * chacun, par la séance du moteur) ; luminosité, contraste et couleur transparente en brouillon, aperçu en direct, écrits
 * ensemble par « Valider » (une étape). OG34 : au design des îlots (jetons `--rf-*`, icônes Lucide, cibles de 44 px). Une écriture géométrique de la séance garde le brouillon ; toute autre écriture
 * (Valider, Rétablir, annuler, rétablir, ailleurs) le reprend du document. Démonté : la séance est fermée.
 */
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack, type Accessor, type JSX } from "solid-js";
import type { ImageData, ImageEffects, ImageFilter, ImageParams } from "../core/api";
import { applyColorEffects } from "../core/image-effects";
import { clean, flipShown, paramsOf, turnShown } from "../core/image-params";
import type { ImageEdit } from "../engine/tools/image-edit";
import type { Trait } from "../detourage/pixels";
import { Icon, IconButton, LabelButton } from "./IconButton";
import { panelKeyDown } from "./panel-keys";
import { OPEN_COLOR } from "./open-color";
import { syncValue } from "./ProfileEditor";

/** Défauts du panneau (I12, I13, HC5-7). */
export const DEFAULT_TOLERANCE = 10;
export const DEFAULT_SOFT = 0;

/** Défauts à l'activation de l'ombre [force, décalage] et du contour [épaisseur, couleur : noir de la palette]. */
export const DEFAULT_SHADOW = [50, 30] as const;
export const DEFAULT_OUTLINE = [3, "#1e1e1e"] as const;
/** Couleurs de contour proposées : une nuance par teinte de la palette, plus noir et blanc. */
const OUTLINE_PICKS: readonly string[] = ["#1e1e1e", "#ffffff", ...OPEN_COLOR.slice(2).map((row) => row[3]!)];
/** Noms lus au lecteur d'écran, dans l'ordre de `OUTLINE_PICKS` (jamais le code hexadécimal). */
// La ligne grise n'est pas proposée (OUTLINE_PICKS part de la ligne rouge) : pas de « gris ».
const OUTLINE_NAMES: readonly string[] = ["noir", "blanc", "rouge", "rose", "mauve", "violet", "indigo", "bleu", "cyan", "bleu-vert", "vert", "vert clair", "jaune", "orange", "bronze"];
/** Vignettes de filtre : id, libellé et pastille de repli (bitmap pas prêt). */
const FILTERS: readonly { readonly id: ImageFilter | "none"; readonly label: string; readonly color: string }[] = [
  { id: "none", label: "Aucun", color: "#ced4da" },
  { id: "bw", label: "Noir et blanc", color: "#868e96" },
  { id: "sepia", label: "Sépia", color: "#a67c52" },
  { id: "warm", label: "Chaud", color: "#ffa94d" },
  { id: "cool", label: "Froid", color: "#4dabf7" },
  { id: "vivid", label: "Vif", color: "#be4bdb" },
  { id: "soft", label: "Doux", color: "#eaddd7" },
  { id: "faded", label: "Délavé", color: "#adb5bd" },
];
const THUMB_CSS_PX = 56;

/** Copie des pixels RGBA d'une vignette avec le filtre `filter` (pleine force) ; l'original est intact. */
export function filterThumb(src: Uint8ClampedArray, filter: ImageFilter | "none"): Uint8ClampedArray<ArrayBuffer> {
  const px = new Uint8Array(src.length);
  px.set(src);
  if (filter !== "none") applyColorEffects(px, { filter });
  return new Uint8ClampedArray(px.buffer);
}

export type SeedMode = "seed" | "contiguous" | "global";

export interface PixelDraft {
  readonly brightness: number;
  readonly contrast: number;
  /** Couleur piquée ; null : aucune couleur transparente. */
  readonly color: string | null;
  readonly tolerance: number;
  readonly soft: number;
  readonly contiguous: boolean;
  /** Mode de départ affiché : « Depuis le point touché », « Depuis les bords » ou « Global » (dérivé du document). */
  readonly mode: SeedMode;
  /** Pixel source de départ (mode « Depuis le point touché ») ; null : départ par les bords ou global. */
  readonly seed: { readonly x: number; readonly y: number } | null;
  /** Filtre, saturation, flou, coins, ombre, contour (neutres tolérés : `clean` les retire). */
  readonly effects: ImageEffects;
}

export function draftOf(i: ImageData | null): PixelDraft {
  const t = i?.transparent;
  const seed = t?.x !== undefined && t.y !== undefined ? { x: t.x, y: t.y } : null;
  const contiguous = t?.contiguous ?? true;
  return {
    brightness: i?.brightness ?? 0,
    contrast: i?.contrast ?? 0,
    effects: i?.effects ?? {},
    color: t?.color ?? null,
    tolerance: t?.tolerance ?? DEFAULT_TOLERANCE,
    soft: t?.soft ?? DEFAULT_SOFT,
    contiguous,
    seed,
    mode: seed !== null ? "seed" : contiguous ? "contiguous" : "global",
  };
}

export function pixelParams(d: PixelDraft): ImageParams {
  return clean({
    brightness: d.brightness,
    contrast: d.contrast,
    effects: d.effects,
    ...(d.color === null ? {} : { transparent: { color: d.color, tolerance: d.tolerance, soft: d.soft, contiguous: d.contiguous, ...(d.seed === null ? {} : { x: d.seed.x, y: d.seed.y }) } }),
  });
}

/** OJ83 (D9) : taille du pinceau par défaut, bornes de la réglette (diamètre en px d'écran). */
export const BRUSH_SIZE = { min: 10, max: 120, step: 2, initial: 40 } as const;

/** OJ83 : le détourage vu par le panneau (contrôleur d'onglet lié à l'image et à sa page par `App.tsx`). */
export interface FondPanel {
  retirer(): void;
  peindre(t: Trait): void;
  arreter(): void;
  /** État du contrôleur (`EtatDetourage`) ; "" : rien fait. */
  etat(): string;
  message(): string | null;
  occupe(): boolean;
  onChange(cb: () => void): () => void;
}

export interface ImagePanelProps {
  /** Image du document, relue à chaque état (réactive) ; null : image disparue. */
  readonly image: Accessor<ImageData | null>;
  /** Version du document (réactive). */
  readonly version: Accessor<number>;
  /** Impulsion de l'état du moteur : le mode de la séance est relu à chaque état publié. */
  readonly tick: Accessor<unknown>;
  readonly edit: ImageEdit;
  close(): void;
  /** OJ83 : section « Fond » (retirer le fond, pinceau) ; absent : pas de section. */
  readonly fond?: FondPanel;
  /** Joué une fois au montage : `crop` ouvre le rognage, `background` arme la pipette en mode « Depuis le point touché ». */
  readonly start?: "crop" | "background";
}

export function ImagePanel(props: ImagePanelProps): JSX.Element {
  const [draft, setDraft] = createSignal<PixelDraft>(draftOf(props.image()));
  const mode = createMemo(() => {
    props.tick();
    return props.edit.mode();
  });
  let disposed = false;
  onCleanup(() => {
    disposed = true;
    props.edit.close();
  });
  /**
   * Pipette : en mode « point touché », couleur et départ, et elle reste armée (chaque toucher pose le nouveau départ,
   * H8) jusqu'à Valider, Annuler ou un changement de mode ; sinon couleur seule (le départ est retiré), un toucher.
   */
  const pipette = (): void =>
    void props.edit.pickPoint().then((r) => {
      if (r === null || disposed) return;
      const d = draft();
      const seeded = d.mode === "seed";
      setPixels({ ...d, color: r.color, seed: seeded ? { x: r.x, y: r.y } : null });
      if (seeded) pipette();
    });
  /** Désarme la pipette si elle l'est (pickPoint sur une pipette armée la désarme). */
  const disarm = (): void => {
    if (props.edit.mode() === "pick") void props.edit.pickPoint();
  };
  onMount(() => {
    if (props.start === "crop") props.edit.startCrop();
    else if (props.start === "background") {
      setDraft({ ...draft(), mode: "seed" });
      pipette();
    }
  });
  let seen = untrack(props.version);
  createEffect(
    on(
      props.version,
      (v) => {
        // Le moteur publie un état à chaque pipette armée ou aperçu sans que le document change : sans nouvelle version, le brouillon (mode, départ) reste.
        if (v === seen) return;
        seen = v;
        if (!props.edit.keepsDraft(v)) setDraft(draftOf(props.image()));
      },
      { defer: true },
    ),
  );
  const setPixels = (next: PixelDraft): void => {
    setDraft(next);
    props.edit.preview(pixelParams(next));
  };
  const geometry = (next: (p: ImageParams) => ImageParams): void => {
    const i = props.image();
    if (i !== null) props.edit.geometry(next(paramsOf(i)));
  };
  const num = (e: { currentTarget: HTMLInputElement }): number => Number(e.currentTarget.value);
  const apply = (): void => {
    disarm();
    props.edit.commit(pixelParams(draft()));
  };
  /** Modifie les effets du brouillon ; une clé à `undefined` est retirée. */
  const setFx = (patch: { -readonly [K in keyof ImageEffects]?: ImageEffects[K] | undefined }): void => {
    const next: Record<string, unknown> = { ...draft().effects, ...patch };
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    setPixels({ ...draft(), effects: next as ImageEffects });
  };
  const fx = (): ImageEffects => draft().effects;
  /** Curseur d'un effet : valeur lue du brouillon, écrite par `write`. */
  const fxRange = (key: string, label: string, icon: string | null, min: number, max: number, step: number, value: () => number, write: (v: number) => void): JSX.Element => (
    <label class="rb-imgedit-range">
      <Show when={icon} fallback={<span class="rb-imgedit-gap" aria-hidden="true" />}>{(name) => <Icon name={name()} />}</Show>
      <span class="rb-imgedit-label">{label}</span>
      <input type="range" min={min} max={max} step={step} data-image-input={key} value={value()} onInput={(e) => write(num(e))} />
      <output>{value()}</output>
    </label>
  );
  // Vignettes de filtre : image réduite (une fois prête), repli en pastille ; relancée tant que le bitmap n'est pas prêt.
  const dpr = Math.max(1, Math.round(globalThis.devicePixelRatio || 1));
  const thumbPx = THUMB_CSS_PX * dpr;
  const [tries, setTries] = createSignal(0);
  const base = createMemo(() => {
    tries();
    return props.edit.thumbnail?.(thumbPx) ?? null;
  });
  createEffect(() => {
    if (base() !== null || tries() >= 40) return;
    const t = setTimeout(() => setTries(tries() + 1), 250);
    onCleanup(() => clearTimeout(t));
  });
  const thumb = (f: (typeof FILTERS)[number]): JSX.Element => (
    <Show when={base()} fallback={<span class="rb-imgedit-thumb" data-thumb="color" style={{ background: f.color }} />}>
      {(b) => {
        let canvas: HTMLCanvasElement | undefined;
        // Dessin APRÈS la pose de `width` et `height` (qui vident un canevas) : un `ref` s'exécute avant les attributs.
        createEffect(() => {
          const ctx = canvas?.getContext("2d");
          if (ctx === null || ctx === undefined) return;
          ctx.putImageData(new globalThis.ImageData(filterThumb(b().data, f.id), b().width, b().height), 0, 0);
        });
        return <canvas ref={canvas} class="rb-imgedit-thumb" data-thumb="image" width={b().width} height={b().height} />;
      }}
    </Show>
  );
  const filterKeys = (e: KeyboardEvent): void => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (d === 0) return;
    const all = [...(e.currentTarget as HTMLElement).parentElement!.querySelectorAll<HTMLElement>("[data-image-filter]")];
    const at = all.indexOf(e.currentTarget as HTMLElement);
    e.preventDefault();
    all[(at + d + all.length) % all.length]?.focus();
  };
  /** Curseur d'un réglage : icône (Réglages seulement), libellé, valeur lue ; curseur de la Transparence du panneau d'options. */
  const range = (key: "brightness" | "contrast" | "tolerance" | "soft", label: string, icon: string | null, min: number): JSX.Element =>
    fxRange(key, label, icon, min, 100, 1, () => draft()[key], (v) => setPixels({ ...draft(), [key]: v }));
  // OJ83 (D7, D9, D12) : détourage et pinceau. `fondTick` relit l'état du contrôleur à chaque changement.
  const [fondTick, setFondTick] = createSignal(0);
  onMount(() => {
    const off = props.fond?.onChange(() => setFondTick((n) => n + 1));
    if (off !== undefined) onCleanup(off);
  });
  const fondEtat = createMemo(() => (fondTick(), props.fond?.etat() ?? ""));
  /** Attente de « Retirer le fond » (D9) : un trait du pinceau en calcul n'en est pas une (bascules, focus et touches gardés). */
  const occupe = createMemo(() => (fondTick(), props.fond?.occupe() === true && fondEtat() !== "pinceau"));
  const fondMessage = createMemo(() => (fondTick(), props.fond?.message() ?? null));
  const [brushChoice, setBrushChoice] = createSignal<Trait["mode"] | null>(null);
  const [brushSize, setBrushSize] = createSignal<number>(BRUSH_SIZE.initial);
  /** Pinceau proposé : sur une photo déjà retouchée (son original est gardé, par exemple après un détourage), ou quand
   *  le calcul fini invite à corriger (« rien trouvé », échec) ; jamais pendant un calcul. */
  const pinceauOffert = createMemo(() => props.fond !== undefined && !occupe() && (props.image()?.sourceAsset !== undefined || fondEtat() === "pret" || fondEtat() === "echec"));
  /** Mode du pinceau montré : seulement s'il est vraiment armé dans le moteur (Échap le désarme). */
  const brushOn = (): Trait["mode"] | null => (mode() === "brush" ? brushChoice() : null);
  const arm = (m: Trait["mode"] | null, size = brushSize()): void => {
    setBrushChoice(m);
    props.edit.brush?.(m === null ? null : { mode: m, taillePx: size }, (t) => props.fond?.peindre(t));
  };
  const toggleBrush = (m: Trait["mode"]): boolean => {
    if (!pinceauOffert()) return false;
    arm(brushOn() === m ? null : m);
    return true;
  };
  let stopButton: HTMLButtonElement | undefined;
  let removeButton: HTMLButtonElement | undefined;
  // Focus : « Arrêter » pendant le calcul (Échap, Entrée l'atteignent) ; rendu à « Retirer le fond » s'il était sur « Arrêter ».
  createEffect(
    on(occupe, (busy, was) => {
      if (busy) queueMicrotask(() => stopButton?.focus());
      else if (was === true && (document.activeElement === null || document.activeElement === document.body)) removeButton?.focus();
    }),
  );
  // OG34 : raccourcis du panneau (focus dedans) ; Échap reste celui du moteur (rognage, pipette), sauf pendant un calcul
  // du fond (OJ83 : il l'arrête). G, R, P : seulement quand le pinceau a un sens ; sinon la touche passe (tableau).
  const onKeyDown = panelKeyDown({
    i: () => (mode() === "pick" ? disarm() : pipette()),
    "mod+enter": () => (mode() === "crop" ? void props.edit.finishCrop(true) : apply()),
    escape: () => (occupe() ? (props.fond?.arreter(), true) : false),
    g: () => toggleBrush("garder"),
    r: () => toggleBrush("retirer"),
    p: () => (brushOn() !== null ? (props.edit.brushPress?.() ?? false) : false),
  });
  /** OJ83 (D12) : flèches = curseur du pinceau, hors réglette, liste et vignettes (qui gardent leurs flèches). */
  const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const panelKeys = (e: KeyboardEvent): void => {
    const d = ARROWS[e.key];
    if (d !== undefined && brushOn() !== null && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      const t = e.target;
      const own = t instanceof HTMLInputElement || t instanceof HTMLSelectElement || (t instanceof HTMLElement && t.hasAttribute("data-image-filter"));
      if (!own && props.edit.brushMove?.(d[0], d[1]) === true) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }
    onKeyDown(e);
  };
  const geo = (action: string, label: string, icon: string, next: (p: ImageParams) => ImageParams): JSX.Element => (
    <IconButton icon={icon} label={label} attrs={{ "data-image-action": action, class: "rb-opt-btn" }} onPress={() => geometry(next)} />
  );
  return (
    <div id="image-retouche" class="rb-imgedit" role="group" aria-label="Retouche de l'image" onKeyDown={panelKeys}>
      <div class="rb-imgedit-head">
        <h2>Retouche de l'image</h2>
        <IconButton icon="close" label="Fermer" attrs={{ "data-image-action": "close", class: "rb-opt-btn" }} onPress={() => props.close()} />
      </div>
      <Show when={props.fond}>
        {(f) => (
          <section class="rb-imgedit-sec rb-imgedit-fond" aria-label="Fond" data-fond={fondEtat()}>
            <h3 class="rb-imgedit-h">Fond</h3>
            <Show
              when={occupe()}
              fallback={
                <button ref={removeButton} type="button" class="rb-opt-wide" data-image-action="remove-background" onClick={() => {
                  arm(null);
                  f().retirer();
                }}>
                  <Icon name="wand-sparkles" />
                  <span class="rb-opt-wide-label">Retirer le fond</span>
                </button>
              }
            >
              <button ref={stopButton} type="button" class="rb-opt-wide" data-image-action="remove-background-stop" aria-keyshortcuts="Escape" onClick={() => f().arreter()}>
                <Icon name="square" />
                <span class="rb-opt-wide-label">Arrêter</span>
              </button>
            </Show>
            <Show when={occupe()}>
              <div class="rb-imgedit-attente" aria-hidden="true">
                <span class="rb-imgedit-barre" />
              </div>
            </Show>
            <p class="rb-imgedit-note" classList={{ "rb-sr": fondMessage() === null }} role="status" aria-live="polite">{fondMessage() ?? ""}</p>
            <Show when={pinceauOffert()}>
              <p class="rb-imgedit-sub">Corriger au pinceau</p>
              <div class="rb-imgedit-brush" role="group" aria-label="Corriger au pinceau">
                <LabelButton icon="brush" label="Garder" look="toggle" keys="G" pressed={brushOn() === "garder"} attrs={{ "data-image-action": "brush-keep" }} onPress={() => toggleBrush("garder")} />
                <LabelButton icon="eraser" label="Retirer" look="toggle" keys="R" pressed={brushOn() === "retirer"} attrs={{ "data-image-action": "brush-remove" }} onPress={() => toggleBrush("retirer")} />
              </div>
              {fxRange("brush-size", "Taille du pinceau", null, BRUSH_SIZE.min, BRUSH_SIZE.max, BRUSH_SIZE.step, brushSize, (v) => {
                setBrushSize(v);
                if (brushOn() !== null) arm(brushOn(), v);
              })}
            </Show>
          </section>
        )}
      </Show>
      <section class="rb-imgedit-sec" aria-label="Géométrie">
        <h3 class="rb-imgedit-h">Géométrie</h3>
        <Show
          when={mode() === "crop"}
          fallback={
            <div class="rb-pick-row">
              <IconButton icon="crop" label="Rogner" attrs={{ "data-image-action": "crop", class: "rb-opt-btn" }} onPress={() => props.edit.startCrop()} />
              {geo("flip-h", "Retourner horizontalement", "flip-horizontal", (p) => flipShown(p, "h"))}
              {geo("flip-v", "Retourner verticalement", "flip-vertical", (p) => flipShown(p, "v"))}
              {geo("turn-left", "Tourner à gauche", "rotate-ccw-square", (p) => turnShown(p, -1))}
              {geo("turn-right", "Tourner à droite", "rotate-cw-square", (p) => turnShown(p, 1))}
            </div>
          }
        >
          <div class="rb-opt-stack">
            <LabelButton icon="check" label="Valider le rognage" look="primary" keys="Control+Enter" attrs={{ "data-image-action": "crop-apply" }} onPress={() => props.edit.finishCrop(true)} />
            <LabelButton icon="close" label="Annuler" keys="Escape" attrs={{ "data-image-action": "crop-cancel" }} onPress={() => props.edit.finishCrop(false)} />
          </div>
        </Show>
      </section>
      <section class="rb-imgedit-sec" aria-label="Filtres">
        <h3 class="rb-imgedit-h">Filtres</h3>
        <div class="rb-imgedit-filters">
          <For each={FILTERS}>
            {(f) => (
              <button
                type="button"
                class="rb-imgedit-filter"
                data-image-filter={f.id}
                aria-label={f.label}
                aria-pressed={(fx().filter ?? "none") === f.id}
                onClick={() => setFx({ filter: f.id === "none" ? undefined : f.id, amount: undefined })}
                onKeyDown={filterKeys}
              >
                {thumb(f)}
                <span class="rb-imgedit-filter-name">{f.label}</span>
              </button>
            )}
          </For>
        </div>
        <Show when={fx().filter !== undefined}>{fxRange("amount", "Intensité", null, 5, 100, 5, () => fx().amount ?? 100, (v) => setFx({ amount: v }))}</Show>
      </section>
      <section class="rb-imgedit-sec" aria-label="Réglages">
        <h3 class="rb-imgedit-h">Réglages</h3>
        {range("brightness", "Luminosité", "sun", -100)}
        {range("contrast", "Contraste", "contrast", -100)}
        {fxRange("saturation", "Saturation", "droplet", -100, 100, 1, () => fx().saturation ?? 0, (v) => setFx({ saturation: v }))}
        {fxRange("blur", "Flou", null, 0, 100, 1, () => fx().blur ?? 0, (v) => setFx({ blur: v }))}
      </section>
      <section class="rb-imgedit-sec" aria-label="Forme">
        <h3 class="rb-imgedit-h">Forme</h3>
        {fxRange("corners", "Coins arrondis", "corner-round", 0, 100, 1, () => fx().corners ?? 0, (v) => setFx({ corners: v }))}
        <LabelButton
          icon="layers"
          label="Ombre"
          look="toggle"
          pressed={fx().shadow !== undefined}
          attrs={{ "data-image-action": "shadow" }}
          onPress={() => setFx({ shadow: fx().shadow === undefined ? DEFAULT_SHADOW : undefined })}
        />
        <Show when={fx().shadow}>
          {(sh) => (
            <>
              {fxRange("shadow-strength", "Intensité de l'ombre", null, 1, 100, 1, () => sh()[0], (v) => setFx({ shadow: [v, sh()[1]] }))}
              {fxRange("shadow-offset", "Décalage", null, 0, 100, 1, () => sh()[1], (v) => setFx({ shadow: [sh()[0], v] }))}
            </>
          )}
        </Show>
        <LabelButton
          icon="scan"
          label="Contour"
          look="toggle"
          pressed={fx().outline !== undefined}
          attrs={{ "data-image-action": "outline" }}
          onPress={() => setFx({ outline: fx().outline === undefined ? DEFAULT_OUTLINE : undefined })}
        />
        <Show when={fx().outline}>
          {(ol) => (
            <>
              {fxRange("outline-width", "Épaisseur", null, 1, 20, 1, () => ol()[0], (v) => setFx({ outline: [v, ol()[1]] }))}
              <div class="rb-pick-row rb-imgedit-colors">
                <For each={OUTLINE_PICKS}>
                  {(c, i) => (
                    <button type="button" class="rb-pick" data-image-outline-color={c} aria-label={`Couleur ${OUTLINE_NAMES[i()]}`} aria-pressed={ol()[1] === c} onClick={() => setFx({ outline: [ol()[0], c] })}>
                      <span class="rb-pick-dot" style={{ background: c }} />
                    </button>
                  )}
                </For>
              </div>
            </>
          )}
        </Show>
      </section>
      <section class="rb-imgedit-sec" aria-label="Couleur transparente">
        <h3 class="rb-imgedit-h">Couleur transparente</h3>
        <div class="rb-imgedit-pick">
          <LabelButton icon="pipette" label="Pipette" look="toggle" keys="I" pressed={mode() === "pick"} attrs={{ "data-image-action": "pick" }} onPress={pipette} />
          <span
            class="rb-imgedit-swatch"
            role="img"
            aria-label={draft().color === null ? "Aucune couleur piquée" : `Couleur piquée ${draft().color}`}
            data-image-color={draft().color ?? ""}
            data-empty={draft().color === null ? "" : undefined}
            style={draft().color === null ? {} : { background: draft().color! }}
          />
        </div>
        <label class="rb-imgedit-field">
          <span class="rb-imgedit-label">Départ</span>
          <span class="rb-imgedit-select">
            <select
              data-image-input="mode"
              ref={(el) => syncValue(el, () => draft().mode)}
              onChange={(e) => {
                const v = e.currentTarget.value as SeedMode;
                disarm();
                setPixels({ ...draft(), mode: v, contiguous: v !== "global", seed: v === "seed" ? draft().seed : null });
              }}
            >
              <option value="seed">Depuis le point touché</option>
              <option value="contiguous">Depuis les bords</option>
              <option value="global">Global</option>
            </select>
            <Icon name="chevron-down" />
          </span>
        </label>
        {range("tolerance", "Tolérance", null, 0)}
        {range("soft", "Plume", null, 0)}
      </section>
      <div class="rb-imgedit-foot">
        <LabelButton
          icon="undo"
          label="Annuler les réglages"
          attrs={{ "data-image-action": "cancel" }}
          onPress={() => {
            disarm();
            setDraft(draftOf(props.image()));
            props.edit.preview(null);
          }}
        />
        <LabelButton icon="rotate-ccw" label="Rétablir l'original" attrs={{ "data-image-action": "restore" }} onPress={() => props.edit.restore()} />
        <LabelButton icon="check" label="Valider" look="primary" keys="Control+Enter" attrs={{ "data-image-action": "apply" }} onPress={apply} />
      </div>
    </div>
  );
}
