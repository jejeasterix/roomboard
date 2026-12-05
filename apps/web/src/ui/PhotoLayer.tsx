/**
 * OH17 (O18) : couche de la Photo d'une zone, dans `.rb-stages`, posée sur la scène. Au doigt : glisser un cadre sur la zone
 * (glisser dedans le déplace), puis choisir « Sur cette page », « Sur une nouvelle page » ou « Copier ». Au clavier : la
 * touche ouvre la couche cadre sur la vue entière ; flèches et Maj+flèches règlent le cadre, Entrée pose la photo sur cette
 * page, Tab mène aux autres choix, Échap range. Rien n'est écrit avant un choix : l'App fait la photo (`take`).
 * Patron de montage de `CoverLayer` : racine ajoutée à la main dans `mount`, écouteurs natifs, `onCleanup`.
 */
import { createEffect, createSignal, For, onCleanup, onMount, Show, type Accessor, type JSX } from "solid-js";
import { barSpot, dragFrame, frameKey, fullFrame, isPhotoFrame, moveFrame, type PhotoFrame, type View } from "../trace/photo";
import { Icon, IconButton } from "./IconButton";
import { startPointerGesture } from "./pointer-gesture";

export type PhotoDestination = "page" | "new-page" | "copy";
export const PHOTO_CHOICES: readonly { readonly dest: PhotoDestination; readonly label: string; readonly icon: string }[] = Object.freeze([
  { dest: "page", label: "Sur cette page", icon: "image-plus" },
  { dest: "new-page", label: "Sur une nouvelle page", icon: "file-new" },
  { dest: "copy", label: "Copier", icon: "copy" },
]);
export const PHOTO_HINT = "Glissez un cadre sur la zone à garder";
/** Taille de la barre avant sa première mesure (px). */
const BAR_GUESS: View = { w: 560, h: 64 };

export interface PhotoLayerProps {
  /** « key » : ouverte par la touche, cadre sur la vue entière et focus sur lui ; « touch » : sans cadre, on le glisse. */
  readonly how: "touch" | "key";
  readonly stage: Accessor<HTMLElement>;
  /** Conteneur des scènes (`.rb-stages`, position relative) : racine de la couche, ajoutée à la main. */
  readonly mount: HTMLElement;
  /** Fait la photo du cadre (px de la scène) vers `dest` ; l'App range ensuite la couche. */
  take(dest: PhotoDestination, frame: PhotoFrame): Promise<void>;
  close(): void;
}

const px = (v: number): string => `${Math.round(v)}px`;

export function PhotoLayer(props: PhotoLayerProps): JSX.Element {
  const view = (): View => ({ w: props.stage().clientWidth, h: props.stage().clientHeight });
  const [frame, setFrame] = createSignal<PhotoFrame | null>(props.how === "key" ? fullFrame(view()) : null);
  const [barSize, setBarSize] = createSignal<View>(BAR_GUESS);
  let busy = false;
  let root: HTMLDivElement | undefined;
  let frameEl: HTMLDivElement | undefined;
  let bar: HTMLDivElement | undefined;
  const toStage = (e: { readonly clientX: number; readonly clientY: number }): readonly [number, number] => {
    const r = props.stage().getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const take = (dest: PhotoDestination): void => {
    const f = frame();
    if (f === null || busy) return;
    busy = true;
    void props.take(dest, f).finally(() => {
      busy = false;
    });
  };
  const leave = (): void => props.close();
  /** Clavier commun : Échap range ; une touche prise ne va ni au moteur ni à l'App. */
  const stop = (e: KeyboardEvent): void => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Nouveau cadre : glisser sur la couche, hors du cadre et de la barre. Un tap seul ne fait rien.
  const onRootDown = (e: PointerEvent): void => {
    if (e.button > 0 || !(e.target instanceof Element) || e.target.closest("[data-photo-bar]") !== null) return;
    e.preventDefault();
    const a = toStage(e);
    startPointerGesture(e, {
      move: (m) => setFrame(dragFrame(a, toStage(m), view())),
      finish: (u) => {
        const f = frame();
        if (u === null || (f !== null && !isPhotoFrame(f))) setFrame(null);
      },
    });
  };
  // Déplacer le cadre : glisser dedans.
  const onFrameDown = (e: PointerEvent): void => {
    const f0 = frame();
    if (e.button > 0 || f0 === null) return;
    e.preventDefault();
    e.stopPropagation();
    const a = toStage(e);
    startPointerGesture(e, {
      move: (m) => {
        const b = toStage(m);
        setFrame(moveFrame(f0, b[0] - a[0], b[1] - a[1], view()));
      },
      finish: (u) => {
        if (u === null) setFrame(f0);
      },
    });
  };
  const onRootKey = (e: KeyboardEvent): void => {
    if (e.target !== root) return;
    if (e.key === "Escape") {
      stop(e);
      leave();
    } else if (e.key === "Enter" && frame() === null) {
      stop(e);
      setFrame(fullFrame(view()));
      queueMicrotask(() => frameEl?.focus());
    }
  };
  const onFrameKey = (e: KeyboardEvent): void => {
    const f = frame();
    if (f === null || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      stop(e);
      leave();
      return;
    }
    if (e.key === "Enter") {
      stop(e);
      take("page");
      return;
    }
    const next = frameKey(f, e.key, e.shiftKey, view());
    if (next === null) return;
    stop(e);
    setFrame(next);
  };
  const onBarKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    stop(e);
    leave();
  };

  createEffect(() => {
    if (frame() === null || bar === undefined) return;
    const b = bar.getBoundingClientRect();
    if (b.width > 0 && b.height > 0 && (b.width !== barSize().w || b.height !== barSize().h)) setBarSize({ w: b.width, h: b.height });
  });
  const spot = (f: PhotoFrame): { readonly x: number; readonly y: number } => barSpot(f, barSize(), view());
  const offset = (): { readonly left: string; readonly top: string; readonly width: string; readonly height: string } => {
    const s = props.stage().getBoundingClientRect();
    const m = props.mount.getBoundingClientRect();
    return { left: px(s.left - m.left), top: px(s.top - m.top), width: px(s.width), height: px(s.height) };
  };

  const node = (
    <div
      ref={(el) => {
        root = el;
        el.addEventListener("pointerdown", onRootDown);
        el.addEventListener("keydown", onRootKey);
      }}
      class="rb-photo"
      data-photo
      data-framed={frame() === null ? "0" : "1"}
      role="group"
      aria-label="Photo"
      tabindex="0"
      style={offset()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Show when={frame() === null}>
        <p class="rb-photo-hint">{PHOTO_HINT}</p>
      </Show>
      <Show when={frame()}>
        {(f) => (
          <div
            ref={(el) => {
              frameEl = el;
              el.addEventListener("pointerdown", onFrameDown);
              el.addEventListener("keydown", onFrameKey);
            }}
            class="rb-photo-frame"
            data-photo-frame
            role="group"
            aria-label="Cadre de la photo : flèches pour le déplacer, Maj et flèches pour sa taille, Entrée pour le poser sur cette page"
            tabindex="0"
            style={{ left: px(f().x), top: px(f().y), width: px(f().w), height: px(f().h) }}
          />
        )}
      </Show>
      <Show when={frame()}>
        {(f) => (
          <div
            ref={(el) => {
              bar = el;
              el.addEventListener("keydown", onBarKey);
            }}
            class="rb-photo-bar rb-bar"
            data-photo-bar
            role="toolbar"
            aria-label="Où mettre la photo"
            style={{ left: px(spot(f()).x), top: px(spot(f()).y) }}
          >
            <For each={PHOTO_CHOICES}>
              {(c) => (
                <button type="button" class="rb-photo-choice" data-photo-choice={c.dest} onClick={() => take(c.dest)}>
                  <Icon name={c.icon} />
                  <span>{c.label}</span>
                </button>
              )}
            </For>
            <IconButton icon="close" label="Fermer" attrs={{ "data-photo-close": "" }} onPress={leave} />
          </div>
        )}
      </Show>
    </div>
  ) as HTMLDivElement;
  onMount(() => {
    props.mount.appendChild(node);
    (props.how === "key" ? frameEl : root)?.focus();
  });
  onCleanup(() => node.remove());
  return null;
}
