/** OH49 (#4) : vignette d'une sorte de solide, au trait navy, arêtes cachées en pointillés (`solidOutline`, H2-7). */
import { For, type JSX } from "solid-js";
import { solidOutline, type SolidKind } from "../engine/maths/solids";

export function SolidThumb(props: { readonly kind: SolidKind }): JSX.Element {
  const o = (): ReturnType<typeof solidOutline> => solidOutline(props.kind);
  const stroke = { fill: "none", stroke: "currentColor", "stroke-width": 1.5, "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" } as const;
  return (
    <svg viewBox="0 0 1 1" width="32" height="32" aria-hidden="true">
      <For each={o().lines}>{(s) => <line x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} {...stroke} />}</For>
      <For each={o().dashed}>{(s) => <line x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} {...stroke} stroke-dasharray="3 3" />}</For>
    </svg>
  );
}
