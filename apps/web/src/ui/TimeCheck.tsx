import type { JSX } from "solid-js";
import { keepFocus } from "./ToolWindow";

/** Case à cocher de la fenêtre du temps : toute la ligne est la cible, et un toucher ne lui donne pas le focus (OH14, #23). */
export function TimeCheck(props: { readonly label: string; readonly checked: boolean; readonly attrs: Readonly<Record<string, string>>; set(on: boolean): void }): JSX.Element {
  return (
    <label class="rb-time-end" onPointerDown={keepFocus} onMouseDown={keepFocus}>
      <input type="checkbox" {...props.attrs} checked={props.checked} onChange={(e) => props.set(e.currentTarget.checked)} />
      <span>{props.label}</span>
    </label>
  );
}
