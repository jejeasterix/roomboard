// OH12 (O1, DA-1, cadrage #9 et #10) : planche « Outils de classe ». Lit le registre ; un outil neuf n'y change rien.
import { For, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { ToolbarHost } from "../app/toolbar-host";
import { CLASS_TOOLS } from "../class-tools";
import { Icon } from "./IconButton";
import { iconFor } from "./icons";
import { itemState, type ToolbarView } from "./item-state";
import { placeMenu } from "./MenuBar";

export const SHEET_COLS = 3;
export interface ClassToolsSheetProps {
  readonly view: Accessor<ToolbarView>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
  anchor(): HTMLElement | null;
  close(refocus: boolean): void;
}

export function gridMove(i: number, key: string, n: number, cols = SHEET_COLS): number | null {
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  const d = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : key === "ArrowDown" ? cols : key === "ArrowUp" ? -cols : null;
  if (d === null) return null;
  const j = i + d;
  return j < 0 || j >= n ? i : j;
}

export function ClassToolsSheet(props: ClassToolsSheetProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  const tiles: HTMLButtonElement[] = [];
  const launch = (i: number): void => {
    const item = CLASS_TOOLS[i]!.item;
    props.close(false);
    if (item.kind === "tool" && item.tool !== undefined) props.host.setTool(item.tool);
    else if (item.action !== undefined) props.host.runAction(item.action);
  };
  const onKey = (i: number, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); props.close(true); return; }
    if (e.key === "Tab") { props.close(false); return; }
    const j = gridMove(i, e.key, tiles.length);
    if (j === null) return;
    e.preventDefault();
    tiles[j]?.focus();
  };
  onMount(() => {
    const doc = root!.ownerDocument;
    const win = doc.defaultView!;
    const r = root!.getBoundingClientRect();
    const a = props.anchor();
    const pos = a !== null
      ? placeMenu(a.getBoundingClientRect(), { width: r.width, height: r.height }, { width: win.innerWidth, height: win.innerHeight })
      : { left: Math.round(Math.max(0, (win.innerWidth - r.width) / 2)), top: -1 };
    root!.style.left = `${pos.left}px`;
    if (pos.top >= 0) root!.style.top = `${pos.top}px`;
    tiles[0]?.focus();
    const outside = (e: Event): void => {
      const t = e.target as Node | null;
      if (t !== null && (root!.contains(t) || props.anchor()?.contains(t) === true)) return;
      props.close(false);
    };
    doc.addEventListener("pointerdown", outside, true);
    onCleanup(() => doc.removeEventListener("pointerdown", outside, true));
  });
  return (
    <div ref={root} class="rb-class-tools" role="dialog" aria-label="Outils de classe" data-class-tools>
      <For each={CLASS_TOOLS}>
        {(c, i) => {
          const st = () => itemState(c.item, props.view());
          const icon = () => iconFor(c.item, st().icon);
          return (
            <button
              ref={(el) => (tiles[i()] = el)}
              type="button"
              class="rb-class-tool"
              data-class-tool={c.item.id}
              aria-pressed={st().pressed === null ? undefined : st().pressed ? "true" : "false"}
              disabled={st().disabled}
              onClick={() => launch(i())}
              onKeyDown={(e) => onKey(i(), e)}
            >
              <span class="rb-class-tool-icon" aria-hidden="true"><Icon name={icon() ?? ""} /></span>
              <span class="rb-class-tool-label">{st().label}</span>
              {c.hint !== undefined ? <span class="rb-class-tool-hint">{c.hint}</span> : null}
            </button>
          );
        }}
      </For>
    </div>
  );
}
