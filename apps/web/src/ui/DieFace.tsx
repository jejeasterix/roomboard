/** OT76 : un dé à plat, à la silhouette de sa sorte : dans la fenêtre, dans le bandeau du résultat et sur les cases de choix.
 *  OT79 : le dé à cent faces montre une seule valeur, devant ses deux corps ; un dé de l'enseignant montre son mot ou son image. */
import { createMemo, For, Show, type JSX } from "solid-js";
import { faceOf, HUNDRED, valueOf, type Die, type DieKind, type DieResult, type FaceMark } from "../chance/dice/kinds";
import { PIPS, type DieLook } from "../chance/dice/look";
import { fitWord, LINE } from "../chance/dice/words";

type Silhouette = DieKind | typeof HUNDRED;
const SHAPE: Readonly<Record<string, { readonly points: string; readonly y: number; readonly size: number }>> = {
  d4: { points: "20,3 38,35 2,35", y: 30, size: 17 },
  d6: { points: "", y: 27, size: 20 },
  d8: { points: "20,2 37,20 20,38 3,20", y: 26.5, size: 18 },
  d10: { points: "20,2 38,18 38,24 20,38 2,24 2,18", y: 27, size: 18 },
  d12: { points: "20,2 31,5.5 38,15 38,26 31,35 20,38 9,35 2,26 2,15 9,5.5", y: 26.5, size: 18 },
  d20: { points: "20,2 36,11 36,29 20,38 4,29 4,11", y: 26.5, size: 17 },
  d100: { points: "16,1 32,15 32,21 16,33 0,21 0,15", y: 25, size: 17 },
};
const EDGE = "#182946";
/** Second corps du dé à cent faces, derrière le premier. */
const BEHIND = "24,7 40,21 40,27 24,39 8,27 8,21";
const WORD_SIDE = 32;

/** Mot ou image d'une face, dans un carré de `WORD_SIDE` au milieu. */
function Drawn(props: { readonly mark: FaceMark; readonly ink: string }): JSX.Element {
  const m = props.mark;
  if (m.type === "image") return <image href={m.picture.url} x={20 - WORD_SIDE / 2} y={20 - WORD_SIDE / 2} width={WORD_SIDE} height={WORD_SIDE} />;
  if (m.type !== "word") return null;
  const f = fitWord(m.text);
  const px = f.size * WORD_SIDE;
  return (
    <For each={f.lines}>
      {(l, i) => <text x="20" y={20 + (i() - (f.lines.length - 1) / 2) * px * LINE + px * 0.35} text-anchor="middle" font-size={String(px)} font-weight="700" fill={props.ink}>{l}</text>}
    </For>
  );
}

/** Face seule, sans dé jeté : l'éditeur et la liste des dés. */
export function MarkFace(props: { readonly mark: FaceMark | null; readonly look: DieLook }): JSX.Element {
  return (
    <svg class="rb-die" viewBox="0 0 40 40" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="8" fill={props.look.body} stroke={EDGE} stroke-width="1.5" />
      <Show when={props.mark} keyed>{(m) => <Drawn mark={m} ink={props.look.ink} />}</Show>
    </svg>
  );
}

/** `faces` null : dé nu. `sides` : le nombre de faces à la place d'une valeur. */
export function DieFace(props: { readonly die: Die; readonly faces: readonly number[] | null; readonly sides?: boolean }): JSX.Element {
  const shape = (): Silhouette => (props.die.id === HUNDRED ? HUNDRED : props.die.parts[0]!.shape);
  const s = () => SHAPE[shape()]!;
  const look = () => props.die.parts[0]!.look;
  const result = createMemo((): DieResult | null => (props.faces === null ? null : { die: props.die, faces: props.faces }));
  const mark = (): FaceMark | null => {
    const r = result();
    return r !== null ? faceOf(r).mark : null;
  };
  const text = (): string => {
    if (props.sides === true) return props.die.id === HUNDRED ? "100" : props.die.numeric ? String(props.die.parts[0]!.faces.length) : "";
    const r = result();
    const v = r === null || mark()?.type === "pips" ? null : valueOf(r);
    return v === null ? "" : String(v);
  };
  const lined = (): boolean => {
    const m = mark();
    return shape() !== HUNDRED && m?.type === "text" && m.underline;
  };
  /** Un dé de l'enseignant se reconnaît, nu, à sa première face. */
  const drawn = (): FaceMark | null => (props.die.numeric ? null : props.sides === true ? props.die.parts[0]!.faces[0]!.mark : mark());
  return (
    <svg
      class="rb-die"
      viewBox="0 0 40 40"
      {...(props.sides === true ? {} : { "data-die": result() === null ? 0 : (valueOf(result()!) ?? props.faces![0]), "data-die-kind": props.die.id })}
      aria-hidden="true"
    >
      <Show when={shape() === HUNDRED}><polygon points={BEHIND} fill={props.die.parts[1]!.look.body} stroke={EDGE} stroke-width="1.5" stroke-linejoin="round" /></Show>
      <Show when={shape() === "d6"} fallback={<polygon points={s().points} fill={look().body} stroke={EDGE} stroke-width="1.5" stroke-linejoin="round" />}>
        <rect x="2" y="2" width="36" height="36" rx="8" fill={look().body} stroke={EDGE} stroke-width="1.5" />
      </Show>
      <For each={((m) => (m?.type === "pips" ? PIPS[m.n] ?? [] : []))(mark())}>{([x, y]) => <circle cx={20 + x * 19} cy={20 + y * 19} r="3.8" fill={look().ink} />}</For>
      <Show when={drawn()} keyed>{(m) => <Drawn mark={m} ink={look().ink} />}</Show>
      <Show when={text() !== ""}>
        <text x={shape() === HUNDRED ? 16 : 20} y={shape() === HUNDRED ? 23.5 : s().y} text-anchor="middle" font-size={String(text().length > 2 ? 14 : s().size)} font-weight="700" fill={look().ink} text-decoration={lined() ? "underline" : undefined}>{text()}</text>
      </Show>
    </svg>
  );
}
