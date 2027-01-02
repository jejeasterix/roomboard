/**
 * La boîte « Google Drive » (OU4) : se connecter, donner son accord, voir ce qui part, ouvrir ses tableaux, se déconnecter.
 * Rien ne part avant « Se connecter avec Google » puis l'accord.
 */
import { createSignal, For, onCleanup, onMount, Show, type JSX } from "solid-js";
import type { Cloud, CloudView } from "../cloud/controller";
import type { CloudFile } from "../cloud/port";
import type { JoinMode } from "../cloud/session";
import { messageOf } from "../platform/messages";
import { shownName } from "./CloseDialog";
import { ModalDialog } from "./ModalDialog";
import { RadioChoices } from "./RadioChoices";
import "./cloud.css";

export const CLOUD_TITLE = "Google Drive";
export type CloudExport = "roomboard" | "pdf" | "iwb" | "ubz" | "backup";
export const FOLLOWS_TEXT = "Vos réglages, profils et dés personnalisés vous suivent d'un poste à l'autre. Vos tableaux, ressources, fonds et sauvegardes restent à vous : enregistrez-les où vous voulez.";
export const CONSENT_TEXT = (email: string): string =>
  `Vos réglages, profils et dés personnalisés partiront dans un dossier «\u00a0RoomBoard\u00a0» de votre Google Drive (${email}). Des noms d'élèves écrits sur un dé ou dans un profil iraient chez Google.`;
export const CHOOSE_TEXT = (email: string): string =>
  `Votre Google Drive (${email}) a déjà votre environnement RoomBoard : il va s'afficher. Cet ordinateur a aussi des profils ou des dés.`;
export const LEAVE_TEXT = "Vos réglages, profils et dés personnalisés quittent cet ordinateur ; ceux d'avant reviennent. Les tableaux ouverts restent ouverts ; vos ressources et vos fonds ne changent pas. La liste « Derniers fichiers » redevient celle d'avant la connexion ; vos fichiers ne sont pas touchés.";
export const BROWSER_REMINDER = "Sur un ordinateur partagé, déconnectez-vous aussi de Google dans le navigateur.";
export const SITES_REMINDER = "Un site ouvert dans une page web peut garder d'autres traces de vous : déconnectez-vous de ce site avant.";
export const NOT_REVOKED = "Votre environnement est retiré de ce poste. L'accès à Google n'a pas pu être retiré entièrement : faites-le sur myaccount.google.com/permissions.";

/** La ligne d'état, la même dans la boîte et sur la pastille. */
export function statusText(v: CloudView): string {
  const count = `${v.waiting.length} élément${v.waiting.length > 1 ? "s" : ""}`;
  if (v.sync === "busy") return "Envoi en cours…";
  if (v.sync === "waiting") return `En attente : ${count}`;
  if (v.sync === "failed") return "Échec de l'envoi";
  return "À jour";
}
export function useCloud(cloud: Cloud): () => CloudView {
  const [view, setView] = createSignal(cloud.view(), { equals: false });
  onCleanup(cloud.subscribe(() => setView(cloud.view())));
  return view;
}

export interface CloudDialogProps {
  readonly cloud: Cloud;
  close(): void;
  /** Travail qui n'est dans aucun fichier : sa copie de reprise reste sur le poste. */
  unsaved(): Promise<readonly string[]>;
  /** À lire et à fermer. */
  fail(text: string): Promise<void>;
  /** Enregistre l'onglet montré dans le Drive ; l'avis est dit par l'appelant. */
  export(format: CloudExport): void;
  /** Ouvre un tableau du Drive, ou enregistre l'export sur cet ordinateur. */
  take(file: CloudFile): Promise<void>;
}

const EXPORTS: readonly (readonly [CloudExport, string])[] = [["roomboard", "Le tableau"], ["pdf", "En PDF"], ["iwb", "En .iwb"], ["ubz", "En .ubz"], ["backup", "La sauvegarde complète"]];

export function CloudDialog(props: CloudDialogProps): JSX.Element {
  const view = useCloud(props.cloud);
  const [mode, setMode] = createSignal<JoinMode | null>(null);
  const [files, setFiles] = createSignal<readonly CloudFile[] | null>(null);
  /** Non nul : la question de la déconnexion, avec ce qui n'est pas parti et ce qui n'est dans aucun fichier. */
  const [leaving, setLeaving] = createSignal<{ readonly unsent: readonly string[]; readonly unsaved: readonly string[] } | null>(null);
  const [busy, setBusy] = createSignal(false);
  const refresh = async (): Promise<void> => {
    if (view().phase !== "on") return;
    setFiles(await props.cloud.documents().catch(() => null));
  };
  // La liste n'attend pas la fin de la synchronisation, qui peut être longue.
  onMount(() => {
    void refresh();
    void props.cloud.syncNow().then(refresh);
  });

  const close = (): void => {
    if (view().connecting) void props.cloud.cancel();
    if (leaving() !== null) return void setLeaving(null);
    props.close();
  };
  const connect = async (): Promise<void> => {
    await props.cloud.connect();
    await refresh();
  };
  const accept = async (): Promise<void> => {
    const m = view().ask === "choose" ? mode() : "add";
    if (m === null || busy()) return;
    setBusy(true);
    await props.cloud.consent(m);
    await refresh();
    setBusy(false);
  };
  const askLeave = async (): Promise<void> => {
    setBusy(true);
    const unsent = await props.cloud.prepareLeave();
    setLeaving({ unsent, unsaved: (await props.unsaved()).map(shownName) });
    setBusy(false);
  };
  const leave = async (): Promise<void> => {
    if (busy()) return;
    setBusy(true);
    try {
      const { revoked } = await props.cloud.leave();
      if (!revoked) await props.fail(NOT_REVOKED);
      setBusy(false);
      if (!props.cloud.view().connecting) props.close();
    } catch (e) {
      setBusy(false);
      await props.fail(`Déconnexion non terminée : ${messageOf(e)}`);
      props.close();
    }
  };
  const unsent = (): readonly string[] => leaving()?.unsent ?? [];
  const unsaved = (): readonly string[] => leaving()?.unsaved ?? [];
  const step = (): "off" | "consent" | "on" | "leave" => (leaving() !== null ? "leave" : view().phase);
  const enter = (): void => void (step() === "off" ? connect() : step() === "consent" ? accept() : undefined);

  const stay = (look: string): JSX.Element => <button type="button" class={look} data-cloud="stay" disabled={busy()} onClick={() => setLeaving(null)}>Rester connecté</button>;
  const quit = (look: string): JSX.Element => <button type="button" class={look} data-cloud="confirm-leave" disabled={busy()} onClick={() => void leave()}>Se déconnecter</button>;
  const actions = (): JSX.Element => (
    <>
      <Show when={step() === "off"}>
        <button type="button" class="rb-pdf-cancel" data-cloud="close" onClick={close}>Fermer</button>
        <button type="button" class="rb-pdf-import" data-cloud="connect" disabled={view().connecting} onClick={() => void connect()}>Se connecter avec Google</button>
      </Show>
      <Show when={step() === "consent"}>
        <button type="button" class="rb-pdf-cancel" data-cloud="refuse" disabled={busy()} onClick={() => void leave()}>Annuler la connexion</button>
        <Show when={view().ask} fallback={<button type="button" class="rb-pdf-import" data-cloud="retry" disabled={busy()} onClick={() => void props.cloud.look()}>Réessayer</button>}>
          <button type="button" class="rb-pdf-import" data-cloud="accept" disabled={(view().ask === "choose" && mode() === null) || busy()} onClick={() => void accept()}>J'accepte, synchroniser</button>
        </Show>
      </Show>
      <Show when={step() === "on"}>
        <button type="button" class="rb-pdf-cancel" data-cloud="leave" disabled={busy()} onClick={() => void askLeave()}>Se déconnecter</button>
        <button type="button" class="rb-pdf-import" data-cloud="close" onClick={close}>Fermer</button>
      </Show>
      <Show when={step() === "leave"}>
        {/* Ce qui serait perdu met « Rester connecté » en avant, à la place habituelle du bouton principal. */}
        <Show when={unsent().length > 0 || unsaved().length > 0} fallback={<>{stay("rb-pdf-cancel")}{quit("rb-pdf-import")}</>}>
          {quit("rb-pdf-cancel")}{stay("rb-pdf-import")}
        </Show>
      </Show>
    </>
  );

  return (
    <ModalDialog panel="cloud" title={CLOUD_TITLE} initial='[data-cloud="close"], [data-cloud="refuse"], [data-cloud="stay"]' enter={enter} cancel={close} actions={actions()}>
      <div class="rb-cloud" onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof Element && e.target.closest("button") !== null) e.stopPropagation(); }}>
        <Show when={step() === "off"}>
          <p class="rb-cloud-lead">{FOLLOWS_TEXT}</p>
          <p class="rb-cloud-note">La connexion est facultative : sans elle, RoomBoard reste hors ligne.</p>
          <Show when={view().connecting}><p class="rb-cloud-result" role="status">Terminez la connexion dans votre navigateur.</p></Show>
          <Show when={view().reason}><p class="rb-cloud-alert" role="alert">{view().reason}</p></Show>
        </Show>
        <Show when={step() === "consent"}>
          <Show when={view().ask === "send"}><p class="rb-cloud-lead">{CONSENT_TEXT(view().email ?? "")}</p></Show>
          <Show when={view().ask === "choose"}>
            <p class="rb-cloud-lead">{CHOOSE_TEXT(view().email ?? "")}</p>
            <RadioChoices<JoinMode>
              name="poste"
              look="card"
              label="Les profils et les dés de cet ordinateur"
              options={[{ value: "add", label: "Les ajouter à mon Drive" }, { value: "aside", label: "Les laisser de côté" }]}
              value={mode()}
              choose={setMode}
            />
            <p class="rb-cloud-note">Laissés de côté, ils reviennent quand vous vous déconnectez.</p>
          </Show>
          <Show when={view().reason}><p class="rb-cloud-alert" role="alert">{view().reason}</p></Show>
        </Show>
        <Show when={step() === "on"}>
          <div class="rb-cloud-state" data-sync={view().sync}>
            <span class="rb-cloud-dot" aria-hidden="true" />
            <div>
              <p role="status">{statusText(view())}</p>
              <small>{view().email}</small>
              <Show when={view().reason}><small>{view().reason}</small></Show>
            </div>
            <button type="button" class="rb-cloud-button" data-cloud="sync" onClick={() => void props.cloud.syncNow().then(refresh)}>Synchroniser</button>
          </div>
          <Show when={view().reason !== null && view().sync === "failed"}>
            <button type="button" class="rb-cloud-button" data-cloud="reconnect" onClick={() => void connect()}>Se reconnecter</button>
          </Show>
          <For each={view().notes}>{(n) => <p class="rb-cloud-note">{n}</p>}</For>
          <h3 class="rb-cloud-head">Enregistrer sur Google Drive</h3>
          <div class="rb-cloud-row">
            <For each={EXPORTS}>
              {([format, label]) => <button type="button" class="rb-cloud-button" data-export={format} onClick={() => { props.close(); props.export(format); }}>{label}</button>}
            </For>
          </div>
          <h3 class="rb-cloud-head">Tableaux et exports du Drive</h3>
          <Show when={files()} fallback={<p class="rb-cloud-note">Liste indisponible pour l'instant.</p>}>
            {(list) => (
              <ul class="rb-cloud-files">
                <For each={list()} fallback={<li class="rb-cloud-note">Aucun pour l'instant.</li>}>
                  {(f) => (
                    <li>
                      <span>{f.name}</span>
                      <button type="button" class="rb-cloud-button" data-file={f.name} onClick={() => void props.take(f).catch((e: unknown) => props.fail(messageOf(e)))}>
                        {/\.(roomboard|iwb|ubz)$/i.test(f.name) ? "Ouvrir" : "Télécharger"}
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            )}
          </Show>
        </Show>
        <Show when={step() === "leave"}>
          <p class="rb-cloud-lead">{LEAVE_TEXT}</p>
          <Show when={unsent().length > 0}>
            <p class="rb-cloud-alert" role="alert">Pas encore envoyé, et perdu si vous continuez : {unsent().join(", ")}.</p>
          </Show>
          <Show when={unsaved().length > 0}>
            <p class="rb-cloud-alert" role="alert">Pas enregistré dans un fichier : {unsaved().join(", ")}. Ce travail reste sur cet ordinateur, où un collègue peut le voir. Enregistrez-le avant de partir ; pour une reprise, relancez d'abord RoomBoard.</p>
          </Show>
          <p class="rb-cloud-note">{BROWSER_REMINDER}</p>
          <p class="rb-cloud-note">{SITES_REMINDER}</p>
        </Show>
      </div>
    </ModalDialog>
  );
}

/** Pastille discrète, seulement connecté : l'état en un coup d'œil, et qui est connecté. */
export function CloudBadge(props: { cloud: Cloud; open(): void }): JSX.Element {
  const view = useCloud(props.cloud);
  const label = (): string => `Google Drive : ${statusText(view())} (${view().email ?? ""})`;
  return (
    <Show when={view().phase === "on"}>
      <button type="button" class="rb-cloud-badge" data-sync={view().sync} aria-label={label()} title={label()} onClick={() => props.open()}>
        <span class="rb-cloud-dot" aria-hidden="true" />
        <span>Drive</span>
      </button>
    </Show>
  );
}
