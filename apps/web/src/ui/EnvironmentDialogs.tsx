/**
 * « Sauvegarder mon environnement » et « Restaurer une sauvegarde » (OU3). Une ligne par famille, cochée d'un appui ; une famille se
 * déplie pour choisir élément par élément. Rien n'est écrit avant le bouton violet ; pendant l'écriture, la boîte montre l'avancement.
 */
import { createEffect, createMemo, createSignal, For, on, onMount, Show, type JSX } from "solid-js";
import { KIND_LABELS, sizeText, type Environment } from "../app/environment";
import type { Backup } from "../environment/backup-file";
import { ENV_KINDS, elementKey, type EnvElement, type EnvKind } from "../environment/place";
import type { Candidate, Choice } from "../environment/restore";
import type { PickedSource } from "../platform/backup-files";
import { Icon } from "./IconButton";
import { ModalDialog } from "./ModalDialog";
import { RadioChoices } from "./RadioChoices";
import "./environment.css";

export const BACKUP_TITLE = "Sauvegarder mon environnement";
export const RESTORE_TITLE = "Restaurer une sauvegarde";
const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const some = (n: number, word: string): string => `${n} ${word}${n > 1 ? "s" : ""}`;

type Checked = "all" | "some" | "none";
const ARIA = { all: "true", some: "mixed", none: "false" } as const;
/** Case à cocher de 48 px, sur toute la ligne. */
function CheckRow(props: { on: Checked; label: string; detail?: string | undefined; disabled?: boolean | undefined; small?: boolean; data?: string; toggle(): void }): JSX.Element {
  return (
    <button type="button" role="checkbox" class="rb-env-check" classList={{ "rb-env-small": props.small === true }} aria-checked={ARIA[props.on]} disabled={props.disabled} data-env-check={props.data} onClick={() => props.toggle()}>
      <span class="rb-env-box" aria-hidden="true"><Show when={props.on !== "none"}><Icon name={props.on === "all" ? "check" : "minus"} /></Show></span>
      <span class="rb-env-text">
        <span>{props.label}</span>
        <Show when={props.detail}>{(d) => <small>{d()}</small>}</Show>
      </span>
    </button>
  );
}

function Progress(props: { text: string; part: number }): JSX.Element {
  return (
    <div class="rb-env-progress" role="status">
      <p>{props.text}</p>
      <progress max="100" value={Math.round(props.part * 100)} aria-label={props.text} />
    </div>
  );
}

/** Une famille : sa case, et ses éléments une fois dépliée. */
function Family<T extends { readonly element: EnvElement }>(props: {
  kind: EnvKind; items: readonly T[]; chosen: ReadonlySet<string>; detail?: string | undefined; fixed(x: T): string | null; note?(x: T): string | undefined;
  choose(keys: readonly string[], on: boolean): void; children?: JSX.Element;
}): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const free = createMemo(() => props.items.filter((x) => props.fixed(x) === null).map((x) => elementKey(x.element)));
  const state = (): Checked => {
    const n = free().filter((k) => props.chosen.has(k)).length;
    return n === 0 ? "none" : n === free().length ? "all" : "some";
  };
  return (
    <li class="rb-env-family" data-env-family={props.kind}>
      <div class="rb-env-line">
        <CheckRow data={props.kind} on={state()} label={KIND_LABELS[props.kind]} detail={props.detail} disabled={free().length === 0} toggle={() => props.choose(free(), state() !== "all")} />
        <Show when={props.items.length > 1}>
          <button type="button" class="rb-env-more" aria-expanded={open()} aria-label={`Choisir dans ${KIND_LABELS[props.kind]}`} onClick={() => setOpen(!open())}>
            <Icon name={open() ? "chevron-up" : "chevron-down"} />
          </button>
        </Show>
      </div>
      {props.children}
      <Show when={open()}>
        <ul class="rb-env-items">
          <For each={props.items}>
            {(x) => {
              const key = elementKey(x.element);
              return (
                <li>
                  <CheckRow small data={key} on={props.chosen.has(key) ? "all" : "none"} label={x.element.name} detail={props.fixed(x) ?? props.note?.(x)} disabled={props.fixed(x) !== null} toggle={() => props.choose([key], !props.chosen.has(key))} />
                </li>
              );
            }}
          </For>
        </ul>
      </Show>
    </li>
  );
}
/** Un bouton qui se grise perd le focus, et Échap avec lui : le focus revient dans la boîte. */
function keepFocus(state: () => unknown): void {
  createEffect(on(state, () => queueMicrotask(() => {
    if (!(document.activeElement instanceof HTMLElement) || document.activeElement === document.body) document.querySelector<HTMLElement>('[data-panel^="env-"] [data-env="cancel"]')?.focus();
  }), { defer: true }));
}
/** Corps de la boîte : Entrée sur une case ou un bouton fait son geste ; ailleurs, elle vaut le bouton violet (`ModalDialog`). */
function Body(props: { children: JSX.Element }): JSX.Element {
  return <div class="rb-env-body" onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof Element && e.target.closest("button") !== null) e.stopPropagation(); }}>{props.children}</div>;
}
function choices(): { chosen: () => ReadonlySet<string>; choose(keys: readonly string[], on: boolean): void } {
  const [chosen, setChosen] = createSignal<ReadonlySet<string>>(new Set());
  return { chosen, choose: (keys, on) => setChosen((old) => new Set(on ? [...old, ...keys] : [...old].filter((k) => !keys.includes(k)))) };
}

export interface EnvironmentDialogProps {
  readonly environment: Environment;
  close(): void;
  /** Avis non modal. */
  say(text: string): void;
  /** Échec, à lire et à fermer. */
  fail(text: string): void;
}

export function BackupDialog(props: EnvironmentDialogProps): JSX.Element {
  const [items, setItems] = createSignal<readonly { readonly element: EnvElement }[] | null>(null);
  const [joined, setJoined] = createSignal<readonly PickedSource[]>([]);
  const [step, setStep] = createSignal<readonly [number, number] | null>(null);
  const { chosen, choose } = choices();
  let stopped = false;
  onMount(async () => {
    try {
      const l = (await props.environment.elements()).map((element) => ({ element }));
      choose(l.filter((x) => x.element.unreadable === undefined).map((x) => elementKey(x.element)), true);
      setItems(l);
    } catch (e) {
      props.fail(`Sauvegarde impossible : ${messageOf(e)}`);
      props.close();
    }
  });
  const cancel = (): void => {
    stopped = true;
    props.close();
  };
  keepFocus(step);
  const ready = (): boolean => step() === null && items() !== null && (chosen().size > 0 || joined().length > 0);
  const add = async (): Promise<void> => {
    try {
      const more = await props.environment.files.pickJoined();
      setJoined((l) => [...l, ...more]);
    } catch (e) {
      props.fail(`Fichier non ajouté : ${messageOf(e)}`);
    }
  };
  const run = async (): Promise<void> => {
    if (!ready()) return;
    setStep([0, 1]);
    const STOP = new Error("arrêt demandé");
    try {
      const r = await props.environment.backup(items()!.map((x) => x.element).filter((e) => chosen().has(elementKey(e))), joined(), (done, total) => {
        if (stopped) throw STOP;
        setStep([done, total]);
      });
      if (stopped) return;
      if (r.name === null) return void setStep(null); // boîte annulée : les choix restent
      props.close();
      props.say(`Sauvegarde faite : ${r.name}, ${sizeText(r.size)}.`);
      if (r.skipped.length > 0) props.fail(`La sauvegarde est faite, sans ${r.skipped.map((e) => `« ${e.name} »`).join(", ")} : RoomBoard n'a pas pu lire ${r.skipped.length > 1 ? "ces éléments" : "cet élément"}.`);
    } catch (e) {
      if (e === STOP) return;
      props.fail(`Sauvegarde non faite : ${messageOf(e)}`);
      setStep(null);
    }
  };
  return (
    <ModalDialog
      panel="env-save"
      title={BACKUP_TITLE}
      initial='[data-env="cancel"]'
      enter={() => void run()}
      cancel={cancel}
      actions={
        <>
          <button type="button" class="rb-pdf-cancel" data-env="cancel" onClick={cancel}>Annuler</button>
          <button type="button" class="rb-pdf-import" data-env="save" disabled={!ready()} onClick={() => void run()}>Sauvegarder</button>
        </>
      }
    >
      <Body>
      <p class="rb-env-lead">Tout tient dans un seul fichier. Copiez-le sur une clé USB, puis restaurez-le sur un autre ordinateur.</p>
      <Show when={step() === null} fallback={<Progress text="Sauvegarde en cours…" part={step()![0] / Math.max(1, step()![1])} />}>
        <Show when={items()} fallback={<p class="rb-env-lead" role="status">Lecture de votre environnement…</p>}>
          {(l) => (
            <ul class="rb-env-list">
              <For each={ENV_KINDS.filter((k) => l().some((x) => x.element.kind === k))}>
                {(kind) => {
                  const mine = l().filter((x) => x.element.kind === kind);
                  return <Family kind={kind} items={mine} chosen={chosen()} detail={kind === "settings" ? undefined : some(mine.length, "élément")} fixed={(x) => (x.element.unreadable !== undefined ? "Illisible : laissé de côté" : null)} choose={choose} />;
                }}
              </For>
              <Show when={l().length === 0}><li class="rb-env-empty">Rien à garder pour l'instant : vous n'avez encore rien personnalisé.</li></Show>
            </ul>
          )}
        </Show>
        <section class="rb-env-files" aria-label="Tableaux et exports">
          <div class="rb-env-line">
            <div class="rb-env-text">
              <span>Tableaux et exports</span>
              <small>{joined().length === 0 ? "Ils restent où vous les avez rangés. Ajoutez ceux à emporter." : `${some(joined().length, "fichier")}, ${sizeText(joined().reduce((n, f) => n + f.source.size, 0))}`}</small>
            </div>
            <button type="button" class="rb-env-add" data-env="join" onClick={() => void add()}>
              <Icon name="plus" /><span>Ajouter</span>
            </button>
          </div>
          <ul class="rb-env-items">
            <For each={joined()}>
              {(f) => (
                <li class="rb-env-file" data-env-joined={f.name}>
                  <span class="rb-env-text"><span>{f.name}</span><small>{sizeText(f.source.size)}</small></span>
                  <button type="button" class="rb-env-more" aria-label={`Retirer ${f.name}`} onClick={() => setJoined((all) => all.filter((x) => x !== f))}><Icon name="close" /></button>
                </li>
              )}
            </For>
          </ul>
        </section>
        <p class="rb-env-note">La place des barres et la gomme à la paume dépendent de l'écran : elles ne sont pas gardées.</p>
      </Show>
      </Body>
    </ModalDialog>
  );
}

/** « 12 à ajouter · 3 déjà là · 1 du même nom ». */
export function familyDetail(kind: EnvKind, l: readonly Candidate[]): string {
  const n = (s: Candidate["state"]): number => l.filter((c) => c.state === s).length;
  if (kind === "settings") return { new: "À ajouter", same: "Déjà les mêmes ici", conflict: "Différents de ceux d'ici : cochez pour les remplacer", bad: "Illisibles" }[l[0]!.state];
  return [
    n("new") > 0 ? `${n("new")} à ajouter` : "", n("same") > 0 ? `${n("same")} déjà là` : "",
    n("conflict") > 0 ? `${n("conflict")} du même nom, au contenu différent` : "", n("bad") > 0 ? some(n("bad"), "illisible") : "",
  ].filter((t) => t !== "").join(" · ");
}
const FIXED: Readonly<Record<Candidate["state"], string | null>> = { new: null, conflict: null, same: "Déjà là", bad: "Illisible" };
const CLASH = [{ value: "both", label: "Garder les deux" }, { value: "replace", label: "Remplacer" }] as const;

export function RestoreDialog(props: EnvironmentDialogProps & { readonly picked: PickedSource }): JSX.Element {
  const [read, setRead] = createSignal<{ readonly backup: Backup; readonly found: readonly Candidate[] } | null>(null);
  const [busy, setBusy] = createSignal<string | null>("Lecture de la sauvegarde…");
  const [part, setPart] = createSignal(0);
  const [clash, setClash] = createSignal<Partial<Record<EnvKind, Choice["clash"]>>>({});
  const { chosen, choose } = choices();
  /** Bilan, montré dans la boîte quand elle reste ouverte (le voile cacherait un avis). */
  const [result, setResult] = createSignal<string | null>(null);
  let writing = false;
  let closed = false;
  const show = async (first: boolean): Promise<void> => {
    const r = await props.environment.examine(props.picked, (p) => { if (closed) throw new Error("fermée"); setPart(p); });
    choose(r.found.map((c) => elementKey(c.element)), false);
    // Les réglages d'ici ne se remplacent que si l'enseignant les coche.
    if (first) choose(r.found.filter((c) => c.state === "new" || (c.state === "conflict" && c.element.kind !== "settings")).map((c) => elementKey(c.element)), true);
    setRead(r);
    setBusy(null);
  };
  onMount(async () => {
    try {
      await show(true);
    } catch (e) {
      if (closed) return;
      props.close();
      props.fail(messageOf(e));
    }
  });
  const cancel = (): void => {
    if (writing) return; // quelques secondes : une restauration va au bout, ou se défait
    closed = true;
    props.close();
  };
  keepFocus(busy);
  const picked = createMemo((): readonly Choice[] =>
    (read()?.found ?? []).filter((c) => chosen().has(elementKey(c.element))).map((c) => ({ element: c.element, clash: clash()[c.element.kind] ?? "both" })));
  const ready = (): boolean => busy() === null && picked().length > 0;
  const run = async (): Promise<void> => {
    let done: string | null = null;
    const r = read();
    if (r === null || !ready()) return;
    writing = true;
    setPart(0);
    setBusy("Restauration en cours…");
    try {
      const settings = picked().some((c) => c.element.kind === "settings");
      const n = await props.environment.restore(r.backup, picked(), setPart);
      const text = `${some(n.added, "élément")} ajouté${n.added > 1 ? "s" : ""}${n.replaced > 0 ? `, ${n.replaced} remplacé${n.replaced > 1 ? "s" : ""}` : ""}.${settings ? " Fermez puis rouvrez RoomBoard pour retrouver tous vos réglages." : ""}`;
      if (r.backup.files.length === 0) {
        props.close();
        return props.say(text);
      }
      done = text;
      await show(false);
      setResult(text); // les tableaux et exports restent à ranger
    } catch (e) {
      if (done !== null) { // tout est ajouté ; seule la relecture du fichier a échoué (clé retirée)
        props.close();
        return props.say(done);
      }
      props.fail(`Restauration non faite : ${messageOf(e)}`);
      setBusy(null);
    } finally {
      writing = false;
    }
  };
  const keep = async (name: string): Promise<void> => {
    try {
      await props.environment.files.save(name, await read()!.backup.file(name));
    } catch (e) {
      props.fail(`${name} n'est pas enregistré : ${messageOf(e)}`);
    }
  };
  const lead = (): string => {
    const b = read()?.backup;
    const when = new Date(b?.created ?? "");
    return b === undefined || Number.isNaN(when.getTime()) ? props.picked.name : `${props.picked.name}, faite le ${when.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;
  };
  return (
    <ModalDialog
      panel="env-restore"
      title={RESTORE_TITLE}
      initial='[data-env="cancel"]'
      enter={() => void run()}
      cancel={cancel}
      actions={
        <>
          <button type="button" class="rb-pdf-cancel" data-env="cancel" aria-disabled={busy() !== null && read() !== null} onClick={cancel}>{result() === null ? "Annuler" : "Terminer"}</button>
          <button type="button" class="rb-pdf-import" data-env="restore" disabled={!ready()} onClick={() => void run()}>Restaurer</button>
        </>
      }
    >
      <Body>
      <p class="rb-env-lead">{lead()}</p>
      <Show when={busy() === null && result()}>{(t) => <p class="rb-env-result" role="status" data-env-result><Icon name="check" /><span>{t()}</span></p>}</Show>
      <Show when={busy() === null ? read() : null} fallback={<Progress text={busy() ?? ""} part={part()} />}>
        {(r) => (
          <>
            <ul class="rb-env-list">
              <For each={ENV_KINDS.filter((k) => r().found.some((c) => c.element.kind === k))}>
                {(kind) => {
                  const mine = r().found.filter((c) => c.element.kind === kind);
                  const clashing = (): boolean => kind !== "settings" && mine.some((c) => c.state === "conflict" && chosen().has(elementKey(c.element)));
                  return (
                    <Family kind={kind} items={mine} chosen={chosen()} detail={familyDetail(kind, mine)} fixed={(c) => FIXED[c.state]} note={(c) => (c.state === "conflict" ? "Même nom, contenu différent" : undefined)} choose={choose}>
                      <Show when={clashing()}>
                        <div class="rb-env-clash">
                          <span>Même nom :</span>
                          <RadioChoices name={`env-clash-${kind}`} label={`${KIND_LABELS[kind]} du même nom`} look="segment" options={CLASH} value={clash()[kind] ?? "both"} choose={(v) => setClash({ ...clash(), [kind]: v })} />
                        </div>
                      </Show>
                    </Family>
                  );
                }}
              </For>
            </ul>
            <Show when={result() === null && r().found.length > 0 && r().found.every((c) => c.state === "same")}><p class="rb-env-lead" data-env-all-here>Tout est déjà sur cet ordinateur.</p></Show>
            <Show when={r().backup.ignored > 0}><p class="rb-env-note">{some(r().backup.ignored, "fichier")} d'une sorte inconnue de RoomBoard : laissé de côté.</p></Show>
            <Show when={r().backup.files.length > 0}>
              <section class="rb-env-files" aria-label="Tableaux et exports">
                <div class="rb-env-text"><span>Tableaux et exports</span><small>Enregistrez chacun où vous voulez.</small></div>
                <ul class="rb-env-items">
                  <For each={r().backup.files}>
                    {(f) => (
                      <li class="rb-env-file" data-env-joined={f.name}>
                        <span class="rb-env-text"><span>{f.name}</span><small>{sizeText(f.size)}</small></span>
                        <button type="button" class="rb-env-add" onClick={() => void keep(f.name)}><Icon name="save" /><span>Enregistrer</span></button>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            </Show>
          </>
        )}
      </Show>
      </Body>
    </ModalDialog>
  );
}
