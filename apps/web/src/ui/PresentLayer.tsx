// OH12 (O4, cadrage #30 à #32) : couche de balayage, bande basse de 64 px et petite barre du mode Présenter.
import { createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import { KEEPS_OWN_KEYS, swipeDir, type Presenter } from "../app/present";
import type { ToolbarHost } from "../app/toolbar-host";
import { IconButton } from "./IconButton";
import type { ToolbarView } from "./item-state";
import { startPointerGesture } from "./pointer-gesture";

export const BAND_PX = 64;
export const BAR_HIDE_MS = 4000;
export interface PresentLayerProps {
  readonly presenter: Pick<Presenter, "swipe" | "exit">;
  readonly view: Accessor<ToolbarView>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
}

export function PresentLayer(props: PresentLayerProps): JSX.Element {
  let bar: HTMLDivElement | undefined;
  const [shown, setShown] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const arm = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      if (bar === undefined || !bar.contains(document.activeElement)) setShown(false);
    }, BAR_HIDE_MS);
  };
  const show = (): void => { setShown(true); arm(); };
  // T9 (S4) : au toucher, le clic de compatibilité suit le relâché et vise ce qui est alors sous le doigt ; le tap sur la
  // bande qui fait apparaître la barre ne doit pas presser le bouton apparu dessous. Le premier clic qui suit est donc
  // retenu s'il tombe dans la barre ; un nouveau pointerdown ou une touche lève la retenue.
  let revealTap = false;
  const reveal = (): void => {
    if (!shown()) revealTap = true;
    show();
  };
  const laserOn = (): boolean => props.view().tool === "laser";
  const penOn = (): boolean => props.view().tool === "pen";
  const swiping = (): boolean => !laserOn() && !penOn();

  const onSwipeDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY, t0 = performance.now();
    startPointerGesture(e, {
      move() {},
      finish(u, dragged) {
        if (u === null || !dragged) return;
        const dir = swipeDir(u.clientX - x0, u.clientY - y0, performance.now() - t0);
        if (dir !== null) props.presenter.swipe(dir);
      },
    });
  };
  onMount(() => {
    const doc = bar!.ownerDocument;
    const win = doc.defaultView!;
    // #32 : un geste hors de la barre et de la bande (un trait) la cache.
    const onDown = (e: PointerEvent): void => {
      revealTap = false;
      const t = e.target as Node | null;
      if (t !== null && bar!.contains(t)) return arm();
      if (t instanceof Element && t.closest("[data-present-band]") !== null) return;
      setShown(false);
    };
    const onClick = (e: MouseEvent): void => {
      if (!revealTap) return;
      revealTap = false;
      const t = e.target as Node | null;
      if (t !== null && bar!.contains(t)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onKey = (e: KeyboardEvent): void => {
      revealTap = false;
      if (e.key !== "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
      // OH45 (#33), OH15 (#21), OH14 (#13) : Tab passe d'un instrument posé à l'autre, ou d'un bouton d'une fenêtre du
      // hasard ou de la fenêtre du temps au suivant ; la petite barre ne s'ouvre pas.
      if ((doc.activeElement as Element | null)?.closest?.(KEEPS_OWN_KEYS) != null) return;
      if (bar!.contains(doc.activeElement)) return arm();
      e.preventDefault();
      show();
      bar!.querySelector<HTMLElement>("button")?.focus();
    };
    doc.addEventListener("pointerdown", onDown, true);
    doc.addEventListener("click", onClick, true);
    win.addEventListener("keydown", onKey, true);
    onCleanup(() => {
      doc.removeEventListener("pointerdown", onDown, true);
      doc.removeEventListener("click", onClick, true);
      win.removeEventListener("keydown", onKey, true);
      if (timer !== null) clearTimeout(timer);
    });
  });

  return (
    <div class="rb-present" data-present>
      <div class="rb-present-swipe" data-present-swipe data-on={swiping() ? "1" : "0"} onPointerDown={onSwipeDown} />
      <div
        class="rb-present-band"
        data-present-band
        onPointerDown={reveal}
        onPointerMove={(e) => { if (e.pointerType !== "touch") show(); }}
      />
      <div ref={bar} class="rb-present-bar rb-bar" role="toolbar" aria-label="Présentation" data-present-bar data-shown={shown() ? "1" : "0"}>
        <IconButton icon="prev" label="Page précédente" attrs={{ "data-present-item": "prev" }} onPress={() => props.presenter.swipe("prev")} />
        <IconButton icon="wand-sparkles" label="Pointeur laser" pressed={laserOn()} attrs={{ "data-present-item": "laser" }}
          onPress={() => props.host.setTool(laserOn() ? "hand" : "laser")} />
        <IconButton icon="pen-fade" label="Stylo éphémère" pressed={penOn()} attrs={{ "data-present-item": "ephemeral-pen" }}
          onPress={() => (penOn() ? props.host.setTool("hand") : props.host.runAction("ephemeral-pen"))} />
        <IconButton icon="next" label="Page suivante" attrs={{ "data-present-item": "next" }} onPress={() => props.presenter.swipe("next")} />
        <span class="rb-sep" role="separator" aria-hidden="true" />
        <IconButton icon="close" label="Quitter la présentation" attrs={{ "data-present-item": "exit" }} onPress={() => props.presenter.exit()} />
      </div>
    </div>
  );
}
