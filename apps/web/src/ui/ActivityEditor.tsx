/** Éditeur d'activité (OI82, T8 ; DA-9, décisions 22 et 23) : feuille plein écran, quatre étapes sur un seul écran.
 *  Choisir (une grande carte par type d'activité), Remplir (titre, consigne, lignes, collage depuis un tableur,
 *  « Plus de réglages » replié), Essayer (aperçu jouable, mis à jour 400 ms après la dernière frappe), Poser (« Poser dans
 *  la page », ou « Enregistrer » en modification). Le même composant sert la création et la modification.
 *  L'aperçu passe par le même pont que le tableau ; la page hôte est en `src`, jamais `srcdoc`. */
import { For, Index, Show, createMemo, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { buildActivity, cleanRows, droppedMessage, imageFits, pasteRows, MSG_IMAGE_TOO_BIG, MSG_NO_ROW } from "../activities/activity-edit";
import { newActivity, playableRows, rowsOf, settingOf, withRows, withSetting, textOf, numberOf, type Activity } from "../activities/activity-file";
import { CATALOG, ROWS_MAX, TITLE_MAX, CONSIGNE_MAX, modelOf, type ActivityModel, type Catalog, type ColumnSpec } from "../activities/catalog";
import { changeTargets, changeType, MSG_TOO_LONG_FOR_TYPE } from "../activities/change-type";
import { recodeImage } from "../activities/image-recode";
import { createBlocBridge, type BlocBridge } from "../web/bloc-bridge";
import { settingValues, type CodeBlock, type Row } from "../web/web-file";
import { Icon } from "./IconButton";
import { inertBehind } from "./modal-inert";
import "./activity.css";

export const ACTIVITY_PREVIEW_DELAY_MS = 400;
export const MSG_LEAVE = "Fermer sans garder les changements ?";
const MSG_IMAGE_UNREADABLE = "Cette image n'a pas pu être lue : essayez-en une autre.";
const MSG_STOPPED = "L'aperçu s'est arrêté.";
const STEPS = ["Choisir", "Remplir", "Essayer", "Poser"] as const;

export interface ActivityEditorProps {
  readonly initial: Activity | null; // null : nouvelle activité, on commence par Choisir
  readonly blocHostUrl: string;
  /** Bloc que l'aperçu joue pour cette activité (code du type + réglages) ; null : rien à jouer. Branché par T11. */
  blockOf(a: Activity): CodeBlock | null;
  readonly catalog?: Catalog;
  place(a: Activity): void | Promise<boolean>; // création : « Poser dans la page »
  save(a: Activity): void | Promise<boolean>; // modification : « Enregistrer »
  close(): void; // feuille fermée (Annuler, Échap, croix) ; l'appelant la retire
  copyAsCode?(a: Activity): void; // « Voir et modifier le code » : absent, le bouton n'existe pas
  pickFile?(): Promise<Blob | null>; // choix d'une image ; absent : le sélecteur de fichiers du navigateur
  recode?(f: Blob): Promise<string>; // absent : `recodeImage`
}

/** Sélecteur de fichiers du navigateur, quand l'appelant n'en donne pas. */
function pickWithInput(): Promise<Blob | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

const rowsNow = (a: Activity): Row[] => {
  const r = rowsOf(a);
  return r.length === 0 ? [{}] : r;
};
const fingerprint = (a: Activity): string => JSON.stringify(cleanRows(a));

export function ActivityEditor(props: ActivityEditorProps): JSX.Element {
  const cat = props.catalog ?? CATALOG;
  const ini = props.initial;
  const start = ini === null ? null : withRows(ini, rowsNow(ini));
  const [act, setAct] = createSignal<Activity | null>(start);
  const [confirming, setConfirming] = createSignal(false);
  const [note, setNote] = createSignal<string | null>(null);
  /** La question prend le focus et le rend au champ quand elle part (sinon il tombe sur la page). */
  const askFocus = (el: HTMLElement): void => {
    // `el` n'est pas encore inséré (document du gabarit) : le focus se lit sur la feuille.
    const from = root?.ownerDocument.activeElement;
    queueMicrotask(() => el.focus());
    onCleanup(() => queueMicrotask(() => {
      // Seulement si le focus n'a pas été pris ailleurs : il est tombé sur la page avec la question.
      const now = root?.ownerDocument.activeElement;
      if ((now === root?.ownerDocument.body || el.contains(now ?? null)) && from instanceof HTMLElement && from.isConnected) from.focus();
    }));
  };
  let writing = false;
  const [stopped, setStopped] = createSignal(false);
  const model = createMemo<ActivityModel | null>(() => {
    const a = act();
    return a === null ? null : modelOf(a.modele, cat);
  });
  let base = start === null ? "" : fingerprint(start);
  const changed = (): boolean => {
    const a = act();
    return a !== null && fingerprint(a) !== base;
  };
  const pristine = (): boolean => {
    const a = act();
    return a === null || (fingerprint(a) === fingerprint(withRows(newActivity(a.modele, cat), []))) ;
  };

  let root: HTMLDivElement | undefined;
  let host: HTMLDivElement | undefined;
  let bridge: BlocBridge | null = null;
  let frame: HTMLIFrameElement | null = null;
  let lastCode = "";
  let timer: ReturnType<typeof setTimeout> | null = null;
  let posted = false;

  const blockNow = (): CodeBlock | null => {
    const a = act();
    if (a === null || playableRows(a, cat).length === 0) return null;
    return props.blockOf(cleanRows(a));
  };
  const stopPreview = (): void => {
    bridge?.dispose();
    frame?.remove();
    bridge = null;
    frame = null;
    lastCode = "";
  };
  const parkPreview = (f: HTMLIFrameElement): void => {
    if (frame !== f) return;
    f.setAttribute("src", "about:blank");
    stopPreview();
    setStopped(true);
  };
  /** Seuls les réglages ont changé : message `réglages` au même cadre ; sinon cadre neuf. */
  const preview = (): void => {
    const b = blockNow();
    if (b === null || host === undefined) {
      stopPreview();
      return;
    }
    setStopped(false);
    const code = `${b.html}\u0000${b.css}\u0000${b.js}`;
    if (bridge !== null && bridge.state === "envoye" && code === lastCode) {
      bridge.sendSettings(settingValues(b));
      return;
    }
    stopPreview();
    const f = document.createElement("iframe");
    // vocabulaire : directive de sécurité, jamais montrée
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("title", "Aperçu de l'activité");
    f.setAttribute("src", props.blocHostUrl);
    f.className = "rb-activity-preview";
    bridge = createBlocBridge(f, { block: b, active: true, win: window, onResult: () => undefined, onStopped: () => parkPreview(f) });
    frame = f;
    lastCode = code;
    host.append(f);
  };
  const later = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (!stopped()) preview();
    }, ACTIVITY_PREVIEW_DELAY_MS);
  };
  /** Toute modification de l'activité : avis effacé, aperçu repoussé de 400 ms. */
  const update = (next: Activity): void => {
    posted = false;
    setNote(null);
    setAct(next);
    later();
  };
  const setRows = (rows: Row[]): void => {
    const a = act();
    if (a !== null) update(withRows(a, rows.length === 0 ? [{}] : rows));
  };

  onMount(() => {
    if (root !== undefined) onCleanup(inertBehind(root));
    if (act() === null) root?.querySelector<HTMLElement>("[data-activity-type]")?.focus();
    else root?.querySelector<HTMLElement>('[data-act="titre"]')?.focus();
    preview();
  });
  onCleanup(() => {
    if (timer !== null) clearTimeout(timer);
    stopPreview();
  });

  const leave = (): void => {
    props.close();
  };
  const cancel = (): void => {
    if (changed()) setConfirming(true);
    else leave();
  };
  const submit = (): void => {
    const a = act();
    if (a === null || posted || writing) return;
    const b = buildActivity(a, cat);
    if (!b.ok) {
      setNote(b.message);
      return;
    }
    posted = true;
    const done = props.initial === null ? props.place(b.activity) : props.save(b.activity);
    // OS13 (U2-1) : écriture refusée : la feuille reste, avec les lignes tapées.
    if (done === undefined) return;
    writing = true;
    void done.catch(() => false).then((ok) => {
      writing = false;
      if (ok) return;
      posted = false;
      setNote("L'activité n'a pas été enregistrée. Votre saisie est gardée ici.");
    });
  };
  const choose = (id: string): void => {
    const cur = act();
    if (cur !== null && cur.modele === id) return;
    const a = newActivity(id as ActivityModel["id"], cat);
    base = fingerprint(a);
    setAct(withRows(a, [{}]));
    setNote(null);
    queueMicrotask(() => {
      preview();
      root?.querySelector<HTMLElement>('[data-act="titre"]')?.focus();
    });
  };
  const toChoose = (): void => {
    setAct(null);
    stopPreview();
    queueMicrotask(() => root?.querySelector<HTMLElement>("[data-activity-type]")?.focus());
  };

  const onRootKey = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (confirming()) setConfirming(false);
      else cancel();
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      submit();
    }
  };
  /** Flèches dans « Choisir » : le focus passe d'une carte à l'autre, sans boucler. */
  const onCardsKey = (e: KeyboardEvent): void => {
    const next = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (next === 0) return;
    e.preventDefault();
    const cards = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[data-activity-type]")];
    const at = cards.indexOf(e.target as HTMLElement);
    cards[Math.min(cards.length - 1, Math.max(0, at + next))]?.focus();
  };

  // --- Remplir -----------------------------------------------------------
  const setCell = (i: number, name: string, value: string): void => {
    const rows = rowsOf(act()!).map((r) => ({ ...r }));
    const row = rows[i];
    if (row === undefined) return;
    if (value === "") delete row[name];
    else row[name] = value;
    setRows(rows);
  };
  const addRow = (): HTMLElement | null => {
    const rows = rowsOf(act()!);
    if (rows.length >= ROWS_MAX) return null;
    setRows([...rows, {}]);
    const trs = root?.querySelectorAll<HTMLElement>("tr[data-act-row]");
    return trs?.[trs.length - 1]?.querySelector<HTMLElement>("input[data-act-cell]") ?? null;
  };
  const onTableKey = (e: KeyboardEvent): void => {
    const t = e.target;
    if (e.key !== "Enter" || e.isComposing || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!(t instanceof HTMLInputElement) || !t.hasAttribute("data-act-cell")) return;
    e.preventDefault();
    const cells = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLInputElement>("input[data-act-cell]")];
    const at = cells.indexOf(t);
    if (at < cells.length - 1) cells[at + 1]?.focus();
    else addRow()?.focus();
  };
  const onPaste = (e: ClipboardEvent): void => {
    const m = model();
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (m === null || text === "") return;
    const got = pasteRows(m, rowsOf(act()!), text);
    if (got === null) return; // pas un texte de tableur : le collage normal de la case continue
    e.preventDefault();
    setRows(got.rows);
    setNote(got.dropped > 0 ? droppedMessage(got.dropped) : null);
  };
  const pickImage = async (i: number, name: string): Promise<void> => {
    let url: string;
    try {
      const file = await (props.pickFile ?? pickWithInput)();
      if (file === null) return;
      url = await (props.recode ?? recodeImage)(file);
    } catch {
      setNote(MSG_IMAGE_UNREADABLE);
      return;
    }
    if (!imageFits(url)) {
      setNote(MSG_IMAGE_TOO_BIG);
      return;
    }
    setCell(i, name, url);
  };
  const setText = (name: "titre" | "consigne", value: string): void => {
    const a = act();
    if (a !== null) update(withSetting(a, { name, kind: "texte", value }));
  };
  const setFlag = (name: "melanger" | "son", on: boolean): void => {
    const a = act();
    if (a !== null) update(withSetting(a, { name, kind: "nombre", value: on ? 1 : 0 }));
  };
  const setVerify = (v: "tout-de-suite" | "au-bouton"): void => {
    const a = act();
    if (a !== null) update(withSetting(a, { name: "verifier", kind: "texte", value: v }));
  };
  const convert = (to: string): void => {
    const a = act();
    if (a === null) return;
    const out = changeType(a, to as ActivityModel["id"], cat);
    // Les boutons ne proposent que les types de la paire : un refus vient d'un texte trop long pour le type cible.
    if (out === null) setNote(MSG_TOO_LONG_FOR_TYPE);
    else update(withRows(out, rowsNow(out)));
  };

  const cellOf = (c: ColumnSpec, i: number, row: () => Row): JSX.Element => {
    if (c.kind === "texte") {
      return (
        <input
          type="text"
          class="rb-activity-cell"
          data-act-cell={c.name}
          maxlength={c.max}
          placeholder={c.label.replace(/^Autre mauvaise /, "Autre ")}
          aria-label={c.label}
          value={(row()[c.name] as string | undefined) ?? ""}
          onInput={(e) => setCell(i, c.name, e.currentTarget.value)}
        />
      );
    }
    if (c.kind === "choix") {
      return (
        <div class="rb-activity-choice" role="group" aria-label={c.label} data-act-choice-group={c.name}>
          <For each={c.choices ?? []}>
            {(v) => (
              <button
                type="button"
                class="rb-activity-button"
                data-act-choice={v}
                aria-pressed={row()[c.name] === v}
                onClick={() => setCell(i, c.name, row()[c.name] === v ? "" : v)}
              >
                {v === "vrai" ? "Vrai" : v === "faux" ? "Faux" : v}
              </button>
            )}
          </For>
        </div>
      );
    }
    const src = (): string | undefined => row()[c.name] as string | undefined;
    return (
      <div class="rb-activity-image">
        <button type="button" class="rb-activity-button" data-act="pick-image" data-col={c.name} aria-label={src() ? `${c.label} : changer` : `${c.label} : ajouter`} onClick={() => void pickImage(i, c.name)}>
          <Show when={src()} fallback={<Icon name="image-plus" />}>
            {(s) => <img class="rb-activity-thumb" src={s()} alt="" />}
          </Show>
        </button>
        <Show when={src()}>
          <button type="button" class="rb-activity-button" data-act="clear-image" data-col={c.name} aria-label={`${c.label} : retirer`} onClick={() => setCell(i, c.name, "")}>
            <Icon name="close" />
          </button>
        </Show>
      </div>
    );
  };

  const verifier = (): string => textOf(act()!, "verifier");
  const toggle = (name: "melanger" | "son", label: string): JSX.Element => (
    <button type="button" class="rb-activity-button" data-act={name} aria-pressed={numberOf(act()!, name) === 1} onClick={() => setFlag(name, numberOf(act()!, name) !== 1)}>
      <Show when={numberOf(act()!, name) === 1}><Icon name="check" /></Show>
      {label}
    </button>
  );
  const step = (): number => (model() === null ? 0 : act() !== null && playableRows(act()!, cat).length > 0 ? 2 : 1);

  return (
    <div class="rb-activity-sheet" data-activity-editor role="dialog" aria-modal="true" aria-label={props.initial === null ? "Créer une activité" : "Modifier l'activité"} ref={root} onKeyDown={onRootKey}>
      <header class="rb-activity-head">
        <h2 class="rb-activity-title">{props.initial === null ? "Créer une activité" : "Modifier l'activité"}</h2>
        <ol class="rb-activity-steps" aria-label="Étapes">
          <For each={STEPS}>{(s, k) => <li class="rb-activity-step" aria-current={k() === step() ? "step" : undefined} data-done={k() < step() ? "" : undefined}>{k() + 1}. {s}</li>}</For>
        </ol>
        <button type="button" class="rb-activity-button rb-activity-close" data-act="close" aria-label="Fermer" onClick={cancel}><Icon name="close" /></button>
      </header>
      <div class="rb-activity-note" data-act="message" aria-live="polite">
        <Show when={confirming()} fallback={<Show when={note()}>{(n) => <p role="alert">{n()}</p>}</Show>}>
          <div class="rb-activity-confirm" role="alert">
            <span>{MSG_LEAVE}</span>
            <button type="button" class="rb-activity-button" data-act="keep-editing" ref={(el) => askFocus(el)} onClick={() => setConfirming(false)}>Continuer à modifier</button>
            <button type="button" class="rb-activity-button rb-activity-primary" data-act="leave" onClick={leave}>Fermer sans garder</button>
          </div>
        </Show>
      </div>
      <Show
        when={model()}
        fallback={
          <div class="rb-activity-cards" role="group" aria-label="Type d'activité" onKeyDown={onCardsKey}>
            <For each={cat.models}>
              {(m) => (
                <button type="button" class="rb-activity-card" data-activity-type={m.id} onClick={() => choose(m.id)}>
                  <Icon name={m.icon} />
                  <span class="rb-activity-card-name">{m.label}</span>
                  <span class="rb-activity-card-sentence">{m.sentence}</span>
                </button>
              )}
            </For>
          </div>
        }
      >
        {(m) => (
          <div class="rb-activity-body">
            <div class="rb-activity-fill">
              <Show when={props.initial === null && pristine()}>
                <button type="button" class="rb-activity-button" data-act="back-to-choose" onClick={toChoose}><Icon name="chevron-left" />Changer de type d'activité</button>
              </Show>
              <h3 class="rb-activity-type"><Icon name={m().icon} />{m().label}</h3>
              <input type="text" class="rb-activity-field" data-act="titre" maxlength={TITLE_MAX} placeholder="Titre de l'activité" aria-label="Titre" value={textOf(act()!, "titre")} onInput={(e) => setText("titre", e.currentTarget.value)} />
              <input type="text" class="rb-activity-field rb-activity-consigne" data-act="consigne" maxlength={CONSIGNE_MAX} placeholder="Consigne pour les élèves" aria-label="Consigne" value={textOf(act()!, "consigne")} onInput={(e) => setText("consigne", e.currentTarget.value)} />
              <table class="rb-activity-table" data-act="table" aria-label="Lignes de l'activité" onKeyDown={onTableKey} onPaste={onPaste}>
                <tbody>
                  <Index each={rowsOf(act()!)}>
                    {(row, i) => (
                      <tr class="rb-activity-row" data-act-row>
                        <For each={m().columns}>{(c) => <td class="rb-activity-td">{cellOf(c, i, row)}</td>}</For>
                        <td class="rb-activity-td rb-activity-tools">
                          <button type="button" class="rb-activity-button" data-act="remove-row" aria-label={`Retirer la ligne ${i + 1}`} onClick={() => setRows(rowsOf(act()!).filter((_, k) => k !== i))}><Icon name="trash-2" /></button>
                        </td>
                      </tr>
                    )}
                  </Index>
                </tbody>
              </table>
              <button type="button" class="rb-activity-button" data-act="add-row" disabled={rowsOf(act()!).length >= ROWS_MAX} onClick={() => addRow()?.focus()}><Icon name="plus" />Ajouter une ligne</button>
              <details class="rb-activity-more" data-act="more">
                <summary class="rb-activity-summary">Plus de réglages</summary>
                <div class="rb-activity-settings">
                  <div class="rb-activity-group" role="group" aria-label="Vérifier la réponse">
                    <span>Vérifier la réponse</span>
                    <button type="button" class="rb-activity-button" data-act="verifier" data-value="tout-de-suite" aria-pressed={verifier() === "tout-de-suite"} onClick={() => setVerify("tout-de-suite")}>Tout de suite</button>
                    <button type="button" class="rb-activity-button" data-act="verifier" data-value="au-bouton" aria-pressed={verifier() === "au-bouton"} onClick={() => setVerify("au-bouton")}>Au bouton</button>
                  </div>
                  {toggle("melanger", "Mélanger")}
                  {toggle("son", "Son")}
                  <For each={changeTargets(act()!, cat)}>
                    {(to) => (
                      <button type="button" class="rb-activity-button" data-act="change-type" data-to={to} onClick={() => convert(to)}>
                        Changer en « {modelOf(to, cat)?.label ?? to} »
                      </button>
                    )}
                  </For>
                  <Show when={props.copyAsCode}>
                    {(copy) => (
                      <button
                        type="button"
                        class="rb-activity-button"
                        data-act="copy-code"
                        onClick={() => {
                          const b = buildActivity(act()!, cat);
                          if (b.ok) copy()(b.activity);
                          else setNote(b.message);
                        }}
                      >
                        Voir et modifier le code
                      </button>
                    )}
                  </Show>
                </div>
              </details>
            </div>
            <div class="rb-activity-try" aria-label="Essayer">
              <div class="rb-activity-preview-host" ref={host} />
              <Show when={blockNow() === null}><p class="rb-activity-empty">{MSG_NO_ROW}</p></Show>
              <Show when={stopped()}>
                <div class="rb-activity-stopped" role="status">
                  <span>{MSG_STOPPED}</span>
                  <button type="button" class="rb-activity-button" data-act="relaunch" onClick={preview}>Relancer l'aperçu</button>
                </div>
              </Show>
            </div>
          </div>
        )}
      </Show>
      <footer class="rb-activity-foot">
        <button type="button" class="rb-activity-button" data-act="cancel" onClick={cancel}>Annuler</button>
        <Show when={model() !== null}>
          <Show
            when={props.initial === null}
            fallback={<button type="button" class="rb-activity-button rb-activity-primary" data-act="save" onClick={submit}>Enregistrer</button>}
          >
            <button type="button" class="rb-activity-button rb-activity-primary" data-act="place" onClick={submit}>Poser dans la page</button>
          </Show>
        </Show>
      </footer>
    </div>
  );
}
