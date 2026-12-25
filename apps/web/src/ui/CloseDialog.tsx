/**
 * OT34 (C10) : « Enregistrer avant de fermer ? » : enregistrer, ne pas enregistrer, annuler. Le choix qui perd du travail est à
 * part, loin du pouce ; Entrée enregistre, Échap annule. Composant pur.
 */
import { For, Show, type JSX } from "solid-js";
import type { UnsavedAnswer } from "../app/workspace";
import { ModalDialog } from "./ModalDialog";
import "./reprise.css";

export const CLOSE_TITLE = "Enregistrer avant de fermer ?";
export const shownName = (name: string): string => name.replace(/\.roomboard$/i, "");

export function CloseDialog(props: { readonly names: readonly string[]; answer(a: UnsavedAnswer): void }): JSX.Element {
  return (
    <ModalDialog
      panel="unsaved"
      title={CLOSE_TITLE}
      initial='[data-unsaved="save"]'
      enter={() => props.answer("save")}
      cancel={() => props.answer("cancel")}
      actions={
        <>
          <button type="button" class="rb-pdf-cancel rb-ask-aside" data-unsaved="discard" onClick={() => props.answer("discard")}>
            Ne pas enregistrer
          </button>
          <button type="button" class="rb-pdf-cancel" data-unsaved="cancel" onClick={() => props.answer("cancel")}>
            Annuler
          </button>
          <button type="button" class="rb-pdf-import" data-unsaved="save" onClick={() => props.answer("save")}>
            Enregistrer
          </button>
        </>
      }
    >
      <Show
        when={props.names.length > 1}
        fallback={<p class="rb-ask-text">« {shownName(props.names[0] ?? "")} » a des changements qui ne sont pas enregistrés.</p>}
      >
        <p class="rb-ask-text">Ces documents ont des changements qui ne sont pas enregistrés.</p>
        <ul class="rb-ask-names">
          <For each={props.names}>{(n) => <li>{shownName(n)}</li>}</For>
        </ul>
      </Show>
    </ModalDialog>
  );
}
