/**
 * OT37 (C18, 25/12) : la rangée ne s'ouvre plus à chaque saisie (H8 renversée) : « √ » de la rangée du texte, ou Ctrl+., la montre.
 * OH46 (M2, #15 à #19, DA-4) : rangée de 16 symboles de maths pendant toute saisie riche (texte, case, texte de forme),
 * au-dessus de la zone de saisie (ou dessous, ou raccourcie : `placeSymbolsRow`, jamais sur le texte) dans la partie
 * visible de la fenêtre (`visualViewport` : clavier du système exclu ; px du conteneur décalés de `oy`), défilable au doigt. La racine est ajoutée au conteneur
 * des scènes à la main (patron `ObjectBar.tsx`). Le focus ne quitte jamais la zone : sa perte validerait le texte
 * (`text-editor.ts`, `blur`). Toucher : appui empêché (`keep`, comme `FormatRow`), le clic insère. Clavier, par le
 * crochet de touches de la zone (lu avant son Échap) : Ctrl+. arme ou désarme, ← → Début Fin, Entrée insère, Échap
 * désarme ; la touche active est désignée par `aria-activedescendant` sur la zone, jamais par le focus.
 */
import { For, createEffect, createMemo, createSignal, onCleanup, untrack, type Accessor, type JSX } from "solid-js";
import type { TextEditor } from "../app/text-editor";
import type { Engine } from "../engine/engine";
import { shift, visibleRects, type Rect } from "./island-place";
import { IDLE_KEYS, isSymbolsKey, MATH_SYMBOLS, MATH_SYMBOLS_LABEL, placeSymbolsRow, symbolsKey, visibleArea, type SymbolsKeys } from "./math-symbols";

export { MATH_SYMBOLS_LABEL };

/** Même règle que `FormatRow` : l'appui ne prend pas le focus de la zone. */
const keep = (e: Event): void => e.preventDefault();
const ROW_ID = "rb-math-symbols";
const symbolId = (k: number): string => `rb-math-symbol-${k}`;

export interface MathSymbolsRowProps {
  readonly editor: Accessor<TextEditor>;
  readonly engine: Accessor<Pick<Engine, "onCamera">>;
  readonly mount: HTMLElement;
  /** OT37 (C18) : l'enseignant veut les symboles ; `show` : Ctrl+. les montre. */
  readonly shown: Accessor<boolean>;
  show(): void;
  /** Obstacles de l'interface, px de la fenêtre (`getBoundingClientRect`). */
  readonly obstacles: Accessor<readonly Rect[]>;
}

export function MathSymbolsRow(props: MathSymbolsRowProps): JSX.Element {
  // L'accesseur relu à chaque version du document rend le même éditeur : le mémo évite de rejouer l'effet (et de désarmer la rangée).
  const editor = createMemo(() => props.editor());
  const [session, setSession] = createSignal(false);
  const open = createMemo(() => session() && props.shown());
  const [keys, setKeys] = createSignal<SymbolsKeys>(IDLE_KEYS);
  const [at, setAt] = createSignal<{ readonly left: number; readonly top: number; readonly max: number } | null>(null);
  const docOf = (): Document => props.mount.ownerDocument;
  const winOf = (): Window => docOf().defaultView ?? window;
  let root: HTMLDivElement | undefined;

  const place = (): void => {
    if (root === undefined || !untrack(open)) return;
    const zone = untrack(editor).element;
    const host = props.mount.getBoundingClientRect();
    const { oy, area } = visibleArea({ top: host.top, width: props.mount.clientWidth, height: props.mount.clientHeight }, winOf().visualViewport ?? null);
    const z = zone.getBoundingClientRect();
    const frame: Rect = { x: z.left - host.left, y: z.top - host.top - oy, w: z.width, h: z.height };
    const obstacles = [...props.obstacles(), ...visibleRects(docOf(), "[data-object-bar]:not([hidden])")].map((r) => shift(r, -host.left, -host.top - oy));
    // Largeur naturelle : le contenu entier (`scrollWidth`), même quand la rangée a été raccourcie.
    const p = placeSymbolsRow(frame, { w: Math.max(root.scrollWidth, root.offsetWidth), h: root.offsetHeight }, area, obstacles);
    setAt({ left: p.left, top: p.top + oy, max: p.w });
  };
  let frameId = 0;
  const placeSoon = (): void => {
    if (frameId !== 0) return;
    frameId = winOf().requestAnimationFrame(() => {
      frameId = 0;
      place();
    });
  };
  onCleanup(() => winOf().cancelAnimationFrame(frameId));

  // Par éditeur : crochet de touches, séances, tailles de la zone et de la rangée.
  createEffect(() => {
    const ed = editor();
    const zone = ed.element;
    zone.setAttribute("aria-controls", ROW_ID);
    const sync = (isOpen: boolean): void => {
      setKeys(IDLE_KEYS);
      setSession(isOpen);
    };
    ed.setKeyHook((e) => {
      if (!untrack(open)) {
        if (!isSymbolsKey(e)) return false;
        props.show();
      }
      const r = symbolsKey(untrack(keys), e);
      if (!r.taken) return false;
      setKeys(r.state);
      if (r.insert !== null) ed.insertText(r.insert);
      return true;
    });
    const off = ed.onSession(sync);
    untrack(() => sync(ed.isOpen()));
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver === "function") {
      ro = new ResizeObserver(() => place());
      ro.observe(zone);
      if (root !== undefined) ro.observe(root);
    }
    onCleanup(() => {
      off();
      ed.setKeyHook(null);
      ro?.disconnect();
      zone.removeAttribute("aria-activedescendant");
      zone.removeAttribute("aria-controls");
    });
  });
  // Montrée (saisie ouverte, ou « √ » pendant la saisie) : placée ; cachée : plus aucune touche armée.
  createEffect(() => {
    if (!open()) return void setKeys(IDLE_KEYS);
    place();
    placeSoon();
  });
  // Caméra : une place par image ; partie visible et fenêtre : à chaque changement.
  createEffect(() => {
    const off = props.engine().onCamera(() => placeSoon());
    onCleanup(off);
  });
  const win = winOf();
  const vv = win.visualViewport ?? null;
  vv?.addEventListener("resize", place);
  vv?.addEventListener("scroll", place);
  win.addEventListener("resize", place);
  onCleanup(() => {
    vv?.removeEventListener("resize", place);
    vv?.removeEventListener("scroll", place);
    win.removeEventListener("resize", place);
  });
  // Touche active : désignée sur la zone (le focus y reste), amenée dans la partie défilée de la rangée.
  createEffect(() => {
    const zone = editor().element;
    const k = keys();
    if (!open() || !k.armed || k.active < 0) {
      zone.removeAttribute("aria-activedescendant");
      return;
    }
    zone.setAttribute("aria-activedescendant", symbolId(k.active));
    root?.querySelector<HTMLElement>(`#${symbolId(k.active)}`)?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  });

  const el = (
    <div
      ref={root}
      id={ROW_ID}
      class="rb-math-symbols"
      role="toolbar"
      aria-label={MATH_SYMBOLS_LABEL}
      data-math-symbols
      data-armed={keys().armed ? "1" : undefined}
      hidden={!open()}
      style={at() === null ? { visibility: "hidden" } : { left: `${at()!.left}px`, top: `${at()!.top}px`, "max-inline-size": `${at()!.max}px` }}
      onPointerDown={keep}
      onMouseDown={keep}
    >
      <For each={MATH_SYMBOLS}>
        {(s, k) => (
          <button
            type="button"
            id={symbolId(k())}
            data-math-symbol={s.char}
            aria-label={s.label}
            data-active={keys().armed && keys().active === k() ? "" : undefined}
            onPointerDown={keep}
            onMouseDown={keep}
            onClick={() => editor().insertText(s.char)}
          >
            {s.char}
          </button>
        )}
      </For>
    </div>
  ) as HTMLDivElement;
  props.mount.append(el);
  onCleanup(() => el.remove());
  return null;
}
