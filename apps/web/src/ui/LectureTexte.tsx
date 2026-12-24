import { onCleanup, Show, type Accessor, type JSX } from "solid-js";
import type { EtatLecture } from "../app/reconnaitre-texte";
import { ANNULER, LECTURE_EN_COURS } from "../reconnaissance/messages";
import "./lecture-texte.css";

/** OI77 (D9) : îlot d'avancement de la lecture du texte ; ne bloque pas le tableau ; Échap annule aussi. */
export function LectureTexte(props: { etat: Accessor<EtatLecture>; annuler(): void }): JSX.Element {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape" && props.etat().enCours) props.annuler();
  };
  document.addEventListener("keydown", onKey);
  onCleanup(() => document.removeEventListener("keydown", onKey));
  return (
    <Show when={props.etat().enCours}>
      <div class="rb-lecture-texte" role="status">
        <span class="rb-lecture-texte-txt">{LECTURE_EN_COURS}</span>
        <span class="rb-lecture-texte-pct" aria-hidden="true">{props.etat().pourcent} %</span>
        <button type="button" onClick={() => props.annuler()}>{ANNULER}</button>
      </div>
    </Show>
  );
}
