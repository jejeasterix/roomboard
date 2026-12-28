/**
 * « Mes dés » (OT79), dans la fenêtre des dés : la liste (ajouter au jet, modifier, copier, supprimer avec retour en arrière) et
 * l'éditeur : les six faces à plat, un mot ou une image par face. Rien ne s'enregistre avant « Enregistrer » ; quitter un dé
 * commencé, même en fermant la fenêtre, le garde dans la liste, marqué « non enregistré ».
 */
import { createEffect, createSignal, For, on, onCleanup, onMount, Show, type JSX } from "solid-js";
import { DIE_NAME_MAX, emptyDraft, FACES, facesProblem, type DieDraft, type DraftFace, type MyDice, type MyDie, type Unfinished } from "../app/my-dice";
import type { DieId } from "../chance/dice/kinds";
import { MY_LOOK } from "../chance/dice/look";
import { cleanWord, WORD_MAX } from "../chance/dice/words";
import { messageOf } from "../platform/controller";
import type { DroppedFile } from "../platform/files";
import { MarkFace } from "./DieFace";
import { Icon } from "./IconButton";

/** Une ressource de la bibliothèque, comme image possible d'une face. */
export interface LibraryPicture {
  readonly name: string;
  thumbnail(): Promise<Blob | null>;
  image(): Promise<Blob | null>;
}
export interface FaceSources {
  /** Images de l'appareil (boîte d'ouverture) ; annulée : liste vide. */
  pick(): Promise<readonly DroppedFile[]>;
  library?(): Promise<readonly LibraryPicture[]>;
}
export interface MyDicePanelProps {
  readonly dice: MyDice;
  readonly sources: FaceSources;
  canAdd(id: DieId): boolean;
  add(id: DieId): void;
  notify(text: string, undo?: () => void): void;
  leave(): void;
  /** Rempli ici : un cran en arrière (Échap, croix), et « un dé est en cours ». */
  readonly back: { act: () => void; busy: () => boolean };
  resized(): void;
}
interface Editing {
  readonly id: DieId | null;
  readonly start: DieDraft;
  /** La version ouverte : une autre a pu arriver d'un autre poste pendant la saisie. */
  readonly key: string | undefined;
  readonly account: boolean;
}

function Thumb(props: { readonly from: LibraryPicture }): JSX.Element {
  const [url, setUrl] = createSignal<string | null>(null);
  let gone = false;
  void props.from.thumbnail().catch(() => null).then((b) => {
    if (b !== null && !gone) setUrl(URL.createObjectURL(b));
  });
  onCleanup(() => {
    gone = true;
    const u = url();
    if (u !== null) URL.revokeObjectURL(u);
  });
  return <Show when={url()} fallback={<Icon name="image" />}>{(u) => <img src={u()} alt="" />}</Show>;
}

export function MyDicePanel(props: MyDicePanelProps): JSX.Element {
  const [list, setList] = createSignal<readonly MyDie[]>(props.dice.all());
  const [started, setStarted] = createSignal<readonly Unfinished[]>(props.dice.unfinished());
  const [editing, setEditing] = createSignal<Editing | null>(null);
  const [draft, setDraft] = createSignal<DieDraft>(emptyDraft());
  const [at, setAt] = createSignal(0);
  const [note, setNote] = createSignal("");
  const [shelf, setShelf] = createSignal<readonly LibraryPicture[] | null>(null);
  const [saving, setSaving] = createSignal(false);
  let panel!: HTMLDivElement;
  let gone = false;
  onCleanup(props.dice.onChange(() => {
    const e = editing();
    // Connexion ou déconnexion : un dé ouvert ne passe pas d'un rangement à l'autre.
    if (e !== null && e.account !== props.dice.account()) {
      if (dirty()) props.dice.keepUnfinished(unfinished(e), e.account);
      setEditing(null);
      setDraft(emptyDraft());
      setShelf(null);
    }
    setList(props.dice.all());
    setStarted(props.dice.unfinished());
  }));
  props.dice.load().catch(() => setNote("Vos dés n'ont pas pu être lus sur cet appareil."));

  const dirty = (): boolean => editing() !== null && !saving() && draft() !== editing()!.start;
  const edit = (id: DieId | null, start: DieDraft, now: DieDraft = start, key: string | undefined = id === null ? undefined : props.dice.get(id)?.parts[0]?.key): void => {
    setNote("");
    setShelf(null);
    setAt(Math.max(0, now.faces.indexOf(null)));
    setDraft(now);
    setEditing({ id, start, key, account: props.dice.account() });
  };
  const unfinished = (e: Editing): Unfinished => ({ id: e.id, draft: draft(), ...(e.key === undefined ? {} : { key: e.key }) });
  const keep = (): void => {
    if (dirty()) props.dice.keepUnfinished(unfinished(editing()!), editing()!.account);
  };
  const quit = (): void => {
    if (saving()) return; // l'écriture finit, puis la liste s'ouvre
    keep();
    setEditing(null);
    setNote("");
  };
  const resume = (u: Unfinished): void => {
    // Départ vide : le dé repris reste « commencé » tant qu'il n'est pas enregistré.
    edit(u.id, emptyDraft(), u.draft, u.key);
    props.dice.dropUnfinished(u);
  };
  props.back.act = () => (shelf() !== null ? void setShelf(null) : editing() !== null ? quit() : props.leave());
  props.back.busy = dirty;
  onCleanup(() => {
    gone = true;
    keep();
    props.back.act = props.leave;
    props.back.busy = () => false;
  });
  // Focus au début de la vue neuve, jamais dans un champ : le clavier de l'écran ne s'ouvre pas tout seul.
  const settle = (): void => {
    props.resized();
    queueMicrotask(() => panel.querySelector<HTMLElement>("[data-first]:not(:disabled)")?.focus());
  };
  onMount(settle);
  createEffect(on([editing, () => shelf() === null], settle, { defer: true }));
  createEffect(on([list, note], () => props.resized(), { defer: true }));

  const guard = async (run: () => Promise<unknown>): Promise<void> => {
    setNote("");
    try {
      await run();
    } catch (e) {
      setNote(messageOf(e));
    }
  };
  const setFace = (i: number, f: DraftFace | null): void => void setDraft((d) => ({ ...d, faces: d.faces.map((x, j) => (j === i ? f : x)) }));
  const wordAt = (): string => {
    const f = draft().faces[at()];
    return f?.type === "word" ? f.text : "";
  };
  const next = (): void => void setAt((i) => (i + 1) % FACES);
  /** Première image sur la face choisie, les suivantes sur les faces vides d'après. */
  const putImages = async (l: readonly { readonly name: string; blob(): Promise<Blob | null> }[]): Promise<void> => {
    const was = editing();
    let i = at();
    let first = true;
    for (const f of l) {
      const blob = await f.blob();
      const picture = blob === null ? null : await props.dice.picture(blob, f.name);
      if (editing() !== was) return;
      if (picture === null) {
        setNote(`« ${f.name} » n'est pas une image lisible.`);
        continue;
      }
      if (!first) {
        const free = draft().faces.findIndex((x, j) => x === null && j > i);
        if (free < 0) return void setNote("Toutes les faces suivantes sont remplies : les images en trop sont laissées.");
        i = free;
      }
      first = false;
      setFace(i, { type: "image", picture });
      setAt(i);
    }
  };
  const save = (): Promise<void> =>
    guard(async () => {
      if (saving()) return;
      const faces = draft().faces.map((f) => (f?.type === "word" ? (cleanWord(f.text) === "" ? null : { ...f, text: cleanWord(f.text) }) : f));
      const problem = facesProblem(faces);
      if (problem !== null) throw new Error(problem);
      setSaving(true);
      try {
        const { id, key } = editing()!;
        // Changé ailleurs pendant la saisie : les deux versions restent.
        const moved = id !== null && props.dice.get(id) !== undefined && props.dice.get(id)!.parts[0]!.key !== key;
        const name = moved ? `${[...draft().name].slice(0, DIE_NAME_MAX - 16).join("").trimEnd()} (autre version)` : draft().name;
        await props.dice.save({ name, faces }, moved ? null : id).catch((e: unknown) => {
          if (gone) props.dice.keepUnfinished(unfinished(editing()!));
          throw e;
        });
        setEditing(null);
      } finally {
        setSaving(false);
      }
    });
  const remove = (d: MyDie): Promise<void> =>
    guard(async () => {
      const undo = await props.dice.remove(d.id);
      panel.querySelector<HTMLElement>("[data-first]")?.focus();
      props.notify(`Dé « ${d.label} » supprimé.`, () => void undo().catch((e: unknown) => props.notify(messageOf(e))));
    });

  return (
    <div class="rb-dice-view" ref={panel} data-my-dice>
      <Show
        when={editing()}
        fallback={
          <>
            <div class="rb-dice-head">
              <button type="button" data-my-dice-back data-first aria-label="Retour au jet" onClick={() => props.leave()}><Icon name="chevron-left" /></button>
              <h3>Mes dés</h3>
            </div>
            <Show when={list().length > 0} fallback={<p class="rb-dice-hint">Fabriquez un dé avec vos mots ou vos images. Il reste sur cet appareil.</p>}>
              <ul class="rb-dice-list">
                <For each={list()}>
                  {(d) => (
                    <li data-my-die={d.label}>
                      <button type="button" class="rb-dice-add" data-my-die-add aria-label={`Ajouter « ${d.label} » au jet`} disabled={!props.canAdd(d.id)} onClick={() => props.add(d.id)}>
                        <MarkFace mark={d.parts[0]!.faces[0]!.mark} look={MY_LOOK} />
                        <span>{d.label}</span>
                        <Icon name="plus" />
                      </button>
                      <button type="button" data-my-die-edit aria-label={`Modifier « ${d.label} »`} title="Modifier" onClick={() => edit(d.id, d.draft)}><Icon name="pen" /></button>
                      <button type="button" data-my-die-copy aria-label={`Copier « ${d.label} »`} title="Copier" onClick={() => void guard(() => props.dice.copy(d.id))}><Icon name="copy" /></button>
                      <button type="button" data-my-die-remove aria-label={`Supprimer « ${d.label} »`} title="Supprimer" onClick={() => void remove(d)}><Icon name="trash" /></button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <Show when={started().length > 0}>
              <ul class="rb-dice-list" aria-label="Dés non enregistrés">
                <For each={started()}>
                  {(u) => (
                    <li data-my-die-started={u.draft.name}>
                      <button type="button" class="rb-dice-add" data-my-die-resume onClick={() => resume(u)}>
                        <MarkFace mark={u.draft.faces.find((f) => f !== null) ?? null} look={MY_LOOK} />
                        <span>{u.draft.name === "" ? "Dé sans nom" : u.draft.name}<small>non enregistré : reprendre</small></span>
                      </button>
                      <button type="button" data-my-die-drop aria-label="Abandonner ce dé non enregistré" title="Abandonner" onClick={() => {
                        props.dice.dropUnfinished(u);
                        panel.querySelector<HTMLElement>("[data-first]")?.focus();
                      }}><Icon name="trash" /></button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <button type="button" class="rb-dice-give" data-my-dice-new onClick={() => edit(null, emptyDraft())}>Nouveau dé</button>
          </>
        }
      >
        <Show
          when={shelf()}
          fallback={
            <>
              <label class="rb-dice-name">
                <span>Nom du dé</span>
                <input type="text" data-die-name maxLength={DIE_NAME_MAX} placeholder="Mon dé" autocomplete="off" value={draft().name} onInput={(e) => setDraft((d) => ({ ...d, name: e.currentTarget.value }))} />
              </label>
              <div class="rb-dice-net" role="group" aria-label="Les six faces">
                <For each={Array.from({ length: FACES }, (_, i) => i)}>
                  {(i) => {
                    const f = (): DraftFace | null => draft().faces[i] ?? null;
                    const what = (): string => ((x) => (x === null ? "vide" : x.type === "word" ? x.text : `image ${x.picture.name}`))(f());
                    return (
                      <button type="button" data-die-face={i + 1} {...(i === 0 ? { "data-first": "" } : {})} aria-pressed={at() === i} aria-label={`Face ${i + 1} : ${what()}`} onClick={() => setAt(i)}>
                        <MarkFace mark={f()} look={MY_LOOK} />
                        <Show when={f() === null}><span class="rb-dice-void" aria-hidden="true">{i + 1}</span></Show>
                      </button>
                    );
                  }}
                </For>
              </div>
              <label class="rb-dice-name">
                <span>Mot de la face {at() + 1}</span>
                <input
                  type="text"
                  data-die-word
                  maxLength={WORD_MAX}
                  autocomplete="off"
                  enterkeyhint="next"
                  value={wordAt()}
                  onInput={(e) => setFace(at(), e.currentTarget.value === "" ? null : { type: "word", text: e.currentTarget.value })}
                  on:keydown={(e: KeyboardEvent) => {
                    if (e.key !== "Enter" || e.isComposing) return;
                    e.preventDefault();
                    next();
                  }}
                />
              </label>
              <div class="rb-dice-foot">
                <button type="button" data-die-image onClick={() => void guard(async () => putImages((await props.sources.pick()).map((f) => ({ name: f.name, blob: () => f.blob() }))))}><Icon name="image-plus" /> Image</button>
                <Show when={props.sources.library}>
                  {(read) => <button type="button" data-die-library onClick={() => void guard(async () => setShelf(await read()()))}><Icon name="library" /> Bibliothèque</button>}
                </Show>
                <button type="button" data-die-clear aria-disabled={draft().faces[at()] === null} onClick={() => draft().faces[at()] !== null && setFace(at(), null)}>Vider</button>
              </div>
              <div class="rb-dice-foot">
                <button type="button" data-die-cancel onClick={quit}>Annuler</button>
                <button type="button" class="rb-dice-give" data-die-save aria-disabled={saving()} onClick={() => void save()}>Enregistrer</button>
              </div>
            </>
          }
        >
          {(l) => (
            <>
              <div class="rb-dice-head">
                <button type="button" data-first aria-label="Retour au dé" onClick={() => setShelf(null)}><Icon name="chevron-left" /></button>
                <h3>Bibliothèque</h3>
              </div>
              <Show when={l().length > 0} fallback={<p class="rb-dice-hint">Votre bibliothèque est vide.</p>}>
                <div class="rb-dice-shelf">
                  <For each={l()}>
                    {(p) => (
                      <button
                        type="button"
                        data-die-shelf={p.name}
                        onClick={() => void guard(async () => {
                          await putImages([{ name: p.name, blob: () => p.image() }]);
                          setShelf(null);
                        })}
                      >
                        <Thumb from={p} />
                        <span>{p.name}</span>
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </>
          )}
        </Show>
      </Show>
      <Show when={note() !== ""}><p class="rb-dice-why" role="alert" data-my-dice-note>{note()}</p></Show>
    </div>
  );
}
