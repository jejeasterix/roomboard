// OH14 (DA-1, cadrage #8, #11, #32) : cadre de fenêtre d'outil, déplaçable et agrandissable au doigt puis au clavier.
// Rangée du haut : poignée, zone libre glissable, « Fermer » ; coin bas droit pour agrandir. Glisser aux événements de
// pointeur (`startPointerGesture`), jamais le glisser HTML5. Sans rien du temps : le lot D s'y branche aussi.
import { Show, type Accessor, type JSX } from "solid-js";
import { Icon, IconButton } from "./IconButton";
import { nudge } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";
import { clearOfZones, moveWindow, resizeWindow, zonesIn, type WindowLimits, type WindowRect } from "./tool-window";

export interface ToolWindowProps {
  readonly label: string;
  /** Repère écrit dans la tête (OJ7 : « Minuteur 2 ») ; absent : tête sans texte. Masqué au lecteur : `label` le dit déjà. */
  readonly title?: string;
  readonly rect: Accessor<WindowRect>;
  readonly limits: Accessor<WindowLimits>;
  /** Place de départ : Début sur la poignée y ramène la fenêtre. */
  readonly home: Accessor<WindowRect>;
  place(r: WindowRect): void;
  close(): void;
  readonly attrs?: Readonly<Record<string, string>>;
  /** Touches de la racine (keydown et keyup), après celles des contrôles intérieurs. */
  onKey?(e: KeyboardEvent): void;
  /** Tout appui dans la fenêtre, après que la racine a pris le focus. */
  onDown?(): void;
  ref?(el: HTMLDivElement): void;
  readonly children: JSX.Element;
}

/** Un bouton de la fenêtre ne prend pas le focus au pointeur : la racine le garde (patron `keep` de FormatRow.tsx:43). */
export const keepFocus = (e: Event): void => e.preventDefault();

export function ToolWindow(props: ToolWindowProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  /** OJ7-R3 : hors du panneau d'options et de la rangée des couleurs (lâcher au doigt, flèche dans son sens). */
  const clear = (r: WindowRect, dir?: { dx: number; dy: number }): WindowRect => {
    const host = root?.parentElement;
    return host == null ? r : clearOfZones(r, zonesIn(host), props.limits().area, dir);
  };
  const drag = (e: PointerEvent, how: "move" | "size"): void => {
    if (e.button > 0) return;
    const from = props.rect();
    const x0 = e.clientX;
    const y0 = e.clientY;
    startPointerGesture(e, {
      move(m) {
        const dx = m.clientX - x0;
        const dy = m.clientY - y0;
        props.place(how === "move" ? moveWindow(from, { x: from.x + dx, y: from.y + dy }, props.limits()) : resizeWindow(from, dx, dy, props.limits()));
      },
      finish(u, dragged) {
        if (u === null) props.place(from);
        else if (how === "move" && dragged) props.place(clear(props.rect()));
      },
    });
  };
  const onHeadDown = (e: PointerEvent): void => {
    if (e.target instanceof Element && e.target.closest("[data-window-close]") !== null) return;
    drag(e, "move");
  };
  const onGripKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const r = props.rect();
    if (e.key === "Home") {
      e.preventDefault();
      const h = props.home();
      props.place(moveWindow(r, { x: h.x, y: h.y }, props.limits()));
      return;
    }
    const p = nudge({ x: r.x, y: r.y }, e.key, e.shiftKey);
    if (p === null) return;
    e.preventDefault();
    props.place(clear(moveWindow(r, p, props.limits()), { dx: p.x - r.x, dy: p.y - r.y }));
  };
  const onCornerKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const r = props.rect();
    const s = nudge({ x: r.w, y: r.h }, e.key, e.shiftKey);
    if (s === null) return;
    e.preventDefault();
    props.place(resizeWindow(r, s.x - r.w, s.y - r.h, props.limits()));
  };
  return (
    <div
      {...(props.attrs ?? {})}
      ref={(el) => {
        root = el;
        props.ref?.(el);
      }}
      class="rb-tool-window"
      role="dialog"
      aria-modal="false"
      aria-label={props.label}
      tabIndex={-1}
      style={{ left: `${props.rect().x}px`, top: `${props.rect().y}px`, width: `${props.rect().w}px`, height: `${props.rect().h}px` }}
      onPointerDown={() => {
        root?.focus({ preventScroll: true });
        props.onDown?.();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => props.onKey?.(e)}
      onKeyUp={(e) => props.onKey?.(e)}
    >
      <div class="rb-tool-window-head" data-window-head onPointerDown={onHeadDown}>
        <button type="button" class="rb-tool-window-grip" aria-label="Déplacer la fenêtre" data-window-grip onPointerDown={keepFocus} onMouseDown={keepFocus} onKeyDown={onGripKey}>
          <Icon name="grip" />
        </button>
        <span class="rb-tool-window-drag" data-window-drag>
          <Show when={props.title}>
            {(t) => (
              <span class="rb-tool-window-title" data-window-title aria-hidden="true">
                {t()}
              </span>
            )}
          </Show>
        </span>
        <IconButton icon="close" label="Fermer" keepFocus attrs={{ "data-window-close": "" }} onPress={() => props.close()} />
      </div>
      <div class="rb-tool-window-body">{props.children}</div>
      <button
        type="button"
        class="rb-tool-window-corner"
        aria-label="Agrandir la fenêtre"
        data-window-corner
        onPointerDown={(e) => {
          keepFocus(e);
          drag(e, "size");
        }}
        onMouseDown={keepFocus}
        onKeyDown={onCornerKey}
      >
        <Icon name="move-diagonal-2" />
      </button>
    </div>
  );
}
