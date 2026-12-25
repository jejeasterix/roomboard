/**
 * OT34 (C1) : « Reprendre votre travail ? » (maquette 3 de la revue). « Reprendre » rouvre tout, un onglet par document ; « Plus
 * tard » (et Échap) garde les copies jusqu'au lancement suivant ; « Supprimer », à part, est confirmé par l'appelant.
 */
import { createSignal, For, onCleanup, Show, type JSX } from "solid-js";
import type { RecoverableDocument } from "../app/recovery-offer";
import { shownName } from "./CloseDialog";
import { ModalDialog } from "./ModalDialog";
import "./reprise.css";

export const RECOVERY_TITLE = "Reprendre votre travail ?";

const some = (n: number, word: string): string => `${n} ${word}${n > 1 ? "s" : ""}`;
/** « il y a 5 minutes », puis la date au-delà d'un jour. */
export function sinceText(saved: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - saved) / 60_000);
  if (minutes < 1) return "il y a moins d'une minute";
  if (minutes < 60) return `il y a ${some(minutes, "minute")}`;
  if (minutes < 24 * 60) return `il y a ${some(Math.floor(minutes / 60), "heure")}`;
  return `le ${new Date(saved).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
}

export interface RecoveryDialogProps {
  readonly docs: readonly RecoverableDocument[];
  readonly now: number;
  /** Se résout quand les documents sont ouverts : la boîte reste, ses boutons grisés. */
  restore(): Promise<void>;
  later(): void;
  remove(): Promise<void>;
}

function Page(props: { readonly thumb: Blob | null }): JSX.Element {
  const url = props.thumb === null ? null : URL.createObjectURL(props.thumb);
  if (url !== null) onCleanup(() => URL.revokeObjectURL(url));
  return (
    <Show when={url} fallback={<span class="rb-recovered-page" aria-hidden="true" />}>
      {(u) => <img class="rb-recovered-page" src={u()} alt="" />}
    </Show>
  );
}

export function RecoveryDialog(props: RecoveryDialogProps): JSX.Element {
  const [busy, setBusy] = createSignal(false);
  const run = (f: () => Promise<void>) => (): void => {
    if (busy()) return;
    setBusy(true);
    void f().finally(() => setBusy(false));
  };
  const later = (): void => {
    if (!busy()) props.later();
  };
  const many = (): boolean => props.docs.length > 1;
  return (
    <ModalDialog
      panel="recovery"
      title={RECOVERY_TITLE}
      initial='[data-recovery="restore"]'
      enter={run(() => props.restore())}
      cancel={later}
      actions={
        <>
          <button type="button" class="rb-pdf-cancel rb-ask-aside" data-recovery="remove" disabled={busy()} onClick={run(() => props.remove())}>
            {many() ? "Supprimer les copies" : "Supprimer la copie"}
          </button>
          <button type="button" class="rb-pdf-cancel" data-recovery="later" disabled={busy()} onClick={later}>
            Plus tard
          </button>
          <button type="button" class="rb-pdf-import" data-recovery="restore" disabled={busy()} onClick={run(() => props.restore())}>
            {many() ? "Tout reprendre" : "Reprendre"}
          </button>
        </>
      }
    >
      <p class="rb-ask-text">
        RoomBoard s'est arrêté avant l'enregistrement. {many() ? "Des copies ont été gardées" : "Une copie a été gardée"} sur cet ordinateur.
      </p>
      <ul class="rb-ask-names">
        <For each={props.docs}>
          {(d) => (
            <li class="rb-recovered" data-recovered={d.id}>
              <Page thumb={d.thumb} />
              <span class="rb-recovered-text">
                <span>{shownName(d.name)}</span>
                <small>
                  {some(d.pages, "page")} · gardé {sinceText(d.saved, props.now)}
                </small>
              </span>
            </li>
          )}
        </For>
      </ul>
    </ModalDialog>
  );
}
