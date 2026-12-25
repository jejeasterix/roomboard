/** OT76 : un dé à plat, à la silhouette de sa sorte : dans la fenêtre, dans le bandeau du résultat et sur les cases de choix. */
import { For, Show, type JSX } from "solid-js";
import { DIE_KINDS, dieFace, markText, type DieKind } from "../chance/dice/kinds";
import { DIE_LOOK, PIPS } from "../chance/dice/look";

const SHAPE: Readonly<Record<DieKind, { readonly points: string; readonly y: number; readonly size: number }>> = {
  d4: { points: "20,3 38,35 2,35", y: 30, size: 17 },
  d6: { points: "", y: 27, size: 20 },
  d8: { points: "20,2 37,20 20,38 3,20", y: 26.5, size: 18 },
  d10: { points: "20,2 38,18 38,24 20,38 2,24 2,18", y: 27, size: 18 },
  d12: { points: "20,2 31,5.5 38,15 38,26 31,35 20,38 9,35 2,26 2,15 9,5.5", y: 26.5, size: 18 },
  d20: { points: "20,2 36,11 36,29 20,38 4,29 4,11", y: 26.5, size: 17 },
};

/** `face` null : dé nu. `sides` : le nombre de faces à la place d'une valeur. */
export function DieFace(props: { readonly kind: DieKind; readonly face: number | null; readonly sides?: boolean }): JSX.Element {
  const s = () => SHAPE[props.kind];
  const look = () => DIE_LOOK[props.kind];
  const mark = () => (props.face === null ? null : dieFace(props.kind, props.face).mark);
  const text = (): string => {
    if (props.sides === true) return String(DIE_KINDS[props.kind].faces.length);
    const m = mark();
    return m === null || m.type === "pips" ? "" : markText(m);
  };
  const lined = (): boolean => {
    const m = mark();
    return m !== null && m.type === "text" && m.underline;
  };
  return (
    <svg class="rb-die" viewBox="0 0 40 40" {...(props.sides === true ? {} : { "data-die": props.face ?? 0, "data-die-kind": props.kind })} aria-hidden="true">
      <Show when={props.kind === "d6"} fallback={<polygon points={s().points} fill={look().body} stroke="#182946" stroke-width="1.5" stroke-linejoin="round" />}>
        <rect x="2" y="2" width="36" height="36" rx="8" fill={look().body} stroke="#182946" stroke-width="1.5" />
      </Show>
      <For each={((m) => (m?.type === "pips" ? PIPS[m.n] ?? [] : []))(mark())}>{([x, y]) => <circle cx={20 + x * 19} cy={20 + y * 19} r="3.8" fill={look().ink} />}</For>
      <Show when={text() !== ""}>
        <text x="20" y={s().y} text-anchor="middle" font-size={String(s().size)} font-weight="700" fill={look().ink} text-decoration={lined() ? "underline" : undefined}>{text()}</text>
      </Show>
    </svg>
  );
}
