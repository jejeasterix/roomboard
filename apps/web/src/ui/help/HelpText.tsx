import { For, Show, type JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
import { Icon } from "../IconButton";
import { keyGroups, pieces } from "./buttons";
import { HIGH, WIDE, type Mark, type Picture } from "./pieces";

/** Une phrase de l'Aide : chaque bouton nommé y est dessiné, avec son icône de l'application. */
export function HelpText(props: { text: string; id: string }): JSX.Element {
  return (
    <For each={pieces(props.text, props.id)}>
      {(p) => (
        <Show when={p.icon !== undefined} fallback={glued(p.text)}>
          <span class="rb-help-button"><Show when={p.icon}>{(name) => <Icon name={name()} />}</Show><Named text={p.text} /></span>
        </Show>
      )}
    </For>
  );
}
/** Un guillemet, un deux-points ou un point-virgule ne passe pas seul à la ligne. */
const glued = (text: string): string => text.replace(/« | (?=[»:;?!%])/g, (m) => m.replace(" ", "\u00a0"));
/** Le nom d'un bouton ; ses guillemets restent lus et copiés, le dessin du bouton les remplace à l'écran. */
function Named(props: { text: string }): JSX.Element {
  const quoted = () => /^« (.+) »$/.exec(props.text)?.[1];
  return <Show when={quoted()} fallback={props.text}>{(label) => <><span class="rb-sr">« </span>{label()}<span class="rb-sr"> »</span></>}</Show>;
}

/** Les touches d'un raccourci, dessinées ; le texte ne change pas. */
export function Keys(props: { text: string }): JSX.Element {
  return <kbd><For each={keyGroups(props.text)}>{(g) => <span classList={{ "rb-help-combo": g.length > 1 }}><For each={g}>{(p) => <Show when={p.key} fallback={p.text}><kbd class="rb-key">{p.text}</kbd></Show>}</For></span>}</For></kbd>;
}

const Marks = (props: { marks: readonly Mark[] }): JSX.Element => (
  <For each={props.marks}>{([tag, attrs, inside]) => <Dynamic component={tag as string} {...attrs}>{typeof inside === "string" ? inside : <Marks marks={inside ?? []} />}</Dynamic>}</For>
);
/** Le dessin d'un geste ; masqué aux lecteurs d'écran : la phrase d'à côté dit la même chose. */
export function HelpPicture(props: { marks: Picture }): JSX.Element {
  return <svg class="rb-help-pic" viewBox={`0 0 ${WIDE} ${HIGH}`} width={WIDE} height={HIGH} {...{ "aria-hidden": "true", focusable: "false" }}><Marks marks={props.marks} /></svg>;
}
