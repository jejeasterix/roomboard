/**
 * Panneau « Bibliothèque » (C4) : « Mes ressources » et « Ressources partagées » en dossiers (D10), recherche sur nom,
 * mots-clés et description (D11), cartes avec vignette ou pastille (D12, H2-4), ajout de la sélection ou de la grille
 * de la page (D1, D2), glisser vers la scène par Pointer Events, double-clic ou Entrée = centre de la vue (D13), export
 * et import de paquets (D17 à D19). Index relu à l'ouverture et au retour du focus (H2-6).
 */
import { createResource, createSignal, For, onCleanup, onMount, Show, type JSX } from "solid-js";
import { exportSkippedMessage, importedMessage, ROOT_LABELS, type CapturedResource, type ResourceEntry, type ResourceKind, type ResourceLibrary, type SharedFolder } from "../app/library";
import { modelOf } from "../activities/catalog";
import { messageOf } from "../platform/controller";
import type { Point } from "../platform/files";
import type { LibraryRoot } from "../platform/library-files";
import type { TypedFiles } from "../platform/typed-files";
import { Icon } from "./IconButton";
import { startResourceDrag } from "./resource-drag";

export type { SharedFolder } from "../app/library";
export interface LibraryPanelProps {
  readonly library: ResourceLibrary;
  readonly shared: SharedFolder;
  readonly packs: TypedFiles;
  capture(what: "selection" | "grid"): Promise<CapturedResource | null>;
  place(entry: ResourceEntry, at: Point | null): Promise<void>;
  confirm(message: string): Promise<boolean>;
  say(message: string): Promise<void>;
  close(): void;
  /** OI82 : « Créer une activité » ; absent, le bouton n'existe pas. */
  createActivity?: () => void;
}

const keywordsOf = (s: string): string[] => s.split(",").map((k) => k.trim()).filter((k) => k !== "");

/** K5 (H2-4) : pastille du type lu ; type inconnu : « ? », jamais un type inventé. */
const KIND_BADGES: Readonly<Record<ResourceKind, string>> = { grid: "Grille", fragment: "Éléments" };

function Card(props: { entry: ResourceEntry; library: ResourceLibrary; place: LibraryPanelProps["place"]; reread: number; remove(entry: ResourceEntry): void; showFolder?: boolean; readOnly?: boolean }): JSX.Element {
  // un glisser terminé n'est pas un toucher : le clic qui le suit ne pose pas une seconde fois
  let dragged = false;
  // Vignette lue à la pose de la carte, puis relue à chaque `refresh` (une image remplacée sous le même nom ne change pas
  // l'entrée, OS18) ; mêmes octets : même URL. L'URL d'objet est révoquée quand elle est remplacée et quand la carte
  // disparaît, jamais laissée vivante.
  let live: string | null = null;
  let seen: string | null = null;
  let gone = false;
  const revoke = (): void => {
    if (live !== null) URL.revokeObjectURL(live);
    live = null;
  };
  const [url] = createResource(
    () => ({ entry: props.entry, reread: props.reread }),
    async ({ entry }) => {
      const b = await props.library.thumbnail(entry).catch(() => null);
      if (b === null) return live;
      const bytes = new Uint8Array(await b.arrayBuffer()).join();
      if (bytes === seen) return live;
      revoke();
      if (!gone) live = URL.createObjectURL(b);
      seen = bytes;
      return live;
    },
  );
  onCleanup(() => {
    gone = true;
    revoke();
  });
  return (
    <div class="rb-resource-item">
      <div
        class="rb-resource"
        tabindex="0"
        role="button"
        data-resource={props.entry.path}
        data-root={props.entry.root}
        title={props.entry.description || props.entry.name}
        onPointerDown={(e) => {
          dragged = false;
          startResourceDrag(
            e,
            (at) => {
              dragged = true;
              void props.place(props.entry, at);
            },
            { label: props.entry.name, thumbnail: url() ?? null },
          );
        }}
        onClick={() => {
          // activité prête : un toucher la pose (tactile d'abord) ; les autres ressources gardent le double-clic
          if (props.readOnly && !dragged) void props.place(props.entry, null);
          dragged = false;
        }}
        onDblClick={() => {
          if (!props.readOnly) void props.place(props.entry, null);
        }}
        onKeyDown={(e) => {
          // la carte seule : une touche venue d'un élément intérieur n'est pas la sienne
          if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          void props.place(props.entry, null);
        }}
      >
        <Show when={url()} fallback={<span class="rb-badge">{props.entry.model !== undefined ? (modelOf(props.entry.model)?.label ?? "?") : props.entry.kind === null ? "?" : KIND_BADGES[props.entry.kind]}</span>}>
          {(u) => <img class="rb-thumb" src={u()} alt="" />}
        </Show>
        <span class="rb-resource-name">{props.entry.name}</span>
        <Show when={props.showFolder && props.entry.folder !== ""}>
          <span class="rb-resource-folder">{props.entry.folder}</span>
        </Show>
      </div>
      <Show when={!props.readOnly}>
        <button type="button" data-lib="remove" aria-label={`Supprimer ${props.entry.name}`} onClick={() => props.remove(props.entry)}>
          <Icon name="close" />
        </button>
      </Show>
    </div>
  );
}

export function LibraryPanel(props: LibraryPanelProps): JSX.Element {
  const [version, setVersion] = createSignal(0);
  const bump = (): void => void setVersion((v) => v + 1);
  const [reread, setReread] = createSignal(0);
  const [query, setQuery] = createSignal("");
  const [open, setOpen] = createSignal<{ root: LibraryRoot; path: string }>({ root: "mine", path: "" });
  const [tab, setTab] = createSignal<"mine" | "ready">("mine");
  const [form, setForm] = createSignal<null | "selection" | "grid">(null);
  const [draft, setDraft] = createSignal({ name: "", keywords: "", description: "" });
  const [folderForm, setFolderForm] = createSignal(false);
  const [folderName, setFolderName] = createSignal("");
  let searchEl: HTMLInputElement | undefined;

  const act = async (f: () => Promise<void>): Promise<void> => {
    try {
      await f();
    } catch (e) {
      await props.say(`Bibliothèque : ${messageOf(e)}`);
    }
    bump();
  };
  // H2-6 : index relu à l'ouverture et au retour du focus. Un échec est dit dans le panneau, jamais par une boîte :
  // fermer une boîte rend le focus à la fenêtre et relancerait la relecture, donc la boîte, en boucle (dossier débranché).
  const [status, setStatus] = createSignal<string | null>(null);
  let refreshing = false;
  const refresh = (): void => {
    if (refreshing) return;
    refreshing = true;
    void props.library
      .refresh()
      .then(
        () => setStatus(null),
        (e: unknown) => setStatus(`Bibliothèque : ${messageOf(e)}`),
      )
      .finally(() => {
        refreshing = false;
        setReread((n) => n + 1);
        bump();
      });
  };
  onMount(() => {
    refresh();
    window.addEventListener("focus", refresh);
    // K3 : un paquet importé hors du panneau (déposé sur la scène) se voit sans attendre le focus
    onCleanup(props.library.onChange(bump));
  });
  onCleanup(() => window.removeEventListener("focus", refresh));

  const hasRoot = (root: LibraryRoot): boolean => (version(), props.library.roots().includes(root));
  const folderOf = (root: LibraryRoot) => {
    version();
    const o = open();
    return props.library.folder(root, o.root === root ? o.path : "");
  };
  const results = () => (version(), props.library.search(query(), tab() === "ready" ? ["ready"] : ["mine", "shared"]));
  const hasReady = (): boolean => hasRoot("ready");
  const chooseTab = (t: "mine" | "ready"): void => {
    setTab(t);
    setOpen({ root: t, path: "" });
    setForm(null);
    setFolderForm(false);
  };

  const submit = (): void =>
    void act(async () => {
      const what = form();
      if (what === null) return;
      const captured = await props.capture(what);
      if (captured === null) return;
      const d = draft();
      const o = open();
      await props.library.add(o.root, o.path, {
        ...captured,
        name: d.name.trim() || (what === "grid" ? "Grille" : "Sélection"),
        keywords: keywordsOf(d.keywords),
        description: d.description.trim(),
      });
      setForm(null);
      setDraft({ name: "", keywords: "", description: "" });
    });
  const remove = (entry: ResourceEntry): void =>
    void act(async () => {
      if (await props.confirm(`Supprimer « ${entry.name} » ?`)) await props.library.remove(entry.root, entry.path);
    });
  const removeFolder = (root: LibraryRoot, path: string): void =>
    void act(async () => {
      if (!(await props.confirm(`Supprimer le dossier « ${path} » et son contenu ?`))) return;
      await props.library.remove(root, path);
      setOpen({ root, path: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "" });
    });
  const clear = (): void =>
    void act(async () => {
      if (!(await props.confirm(`Vider « ${ROOT_LABELS.mine} » ? Toutes ses ressources seront supprimées.`))) return;
      await props.library.remove("mine", "");
      setOpen({ root: "mine", path: "" });
    });
  const exportPack = (): void =>
    void act(async () => {
      const o = open();
      const pack = await props.library.exportPack(o.root, o.path);
      if ((await props.packs.save(pack.name, pack.bytes)) && pack.skipped.length > 0) await props.say(exportSkippedMessage(pack.skipped));
    });
  const importPack = (): void =>
    void act(async () => {
      const f = await props.packs.pick();
      if (f === null) return;
      const r = await props.library.importPack(f.bytes, f.name);
      setOpen({ root: "mine", path: r.folder });
      await props.say(importedMessage(f.name, r));
    });
  const createFolder = (): void =>
    void act(async () => {
      const o = open();
      const path = await props.library.mkdir(o.root, o.path, folderName());
      setFolderForm(false);
      setFolderName("");
      setOpen({ root: o.root, path });
    });

  const chooseShared = (): void =>
    void act(async () => {
      if (await props.shared.choose()) await props.library.refresh();
    });

  const section = (root: LibraryRoot): JSX.Element => (
    <section data-root={root} class="rb-library-root">
      <Show when={root !== "ready"}>
        <h3>{ROOT_LABELS[root]}</h3>
      </Show>
      <Show when={root === "shared" && props.shared.desktop}>
        <button type="button" data-lib="choose-shared" onClick={chooseShared}>
          {(version(), props.shared.chosen()) ? "Rouvrir le dossier partagé…" : "Choisir le dossier partagé…"}
        </button>
      </Show>
      <Show when={root === "shared" && !props.shared.desktop && !hasRoot(root)}>
        <p class="rb-library-note">Dossier partagé : application de bureau seulement</p>
      </Show>
      <Show when={hasRoot(root)}>
        <Show when={open().root === root && open().path !== ""}>
          <div class="rb-library-path">
            <button type="button" data-lib="up" onClick={() => setOpen({ root, path: open().path.includes("/") ? open().path.slice(0, open().path.lastIndexOf("/")) : "" })}>
              <Icon name="chevron-left" />
              <span>{open().path}</span>
            </button>
            <Show when={root !== "ready"}>
              <button type="button" aria-label={`Supprimer le dossier ${open().path}`} onClick={() => removeFolder(root, open().path)}>
                Supprimer
              </button>
            </Show>
          </div>
        </Show>
        <div class="rb-library-folders">
          <For each={folderOf(root).folders}>
            {(f) => (
              <button type="button" data-folder={f} onClick={() => setOpen({ root, path: f })}>
                {f.slice(f.lastIndexOf("/") + 1)}
              </button>
            )}
          </For>
        </div>
        <div class="rb-library-cards">
          <For each={folderOf(root).items}>{(e) => <Card entry={e} library={props.library} place={props.place} remove={remove} reread={reread()} readOnly={root === "ready"} />}</For>
        </div>
      </Show>
    </section>
  );

  return (
    <div id="bibliotheque" class="rb-library" role="dialog" aria-label="Bibliothèque">
      <header class="rb-library-head">
        <h2>Bibliothèque</h2>
        <button type="button" data-lib="close" aria-label="Fermer" onClick={() => props.close()}>
          <Icon name="close" />
        </button>
      </header>
      <Show when={status()}>
        {(m) => (
          <p class="rb-library-note" data-lib="status" role="status">
            {m()}
          </p>
        )}
      </Show>
      <Show when={props.createActivity}>
        {(create) => (
          <button type="button" class="rb-library-create-activity" data-lib="create-activity" onClick={() => create()()}>
            <Icon name="square-plus" />
            <span>Créer une activité</span>
          </button>
        )}
      </Show>
      <Show when={hasReady()}>
        <div role="tablist" class="rb-library-tabs" aria-label="Contenu de la Bibliothèque">
          <For each={[["mine", "Mes ressources"], ["ready", "Activités prêtes"]] as const}>
            {([id, label]) => (
              <button
                type="button"
                role="tab"
                class="rb-library-tab"
                data-lib-tab={id}
                id={`rb-lib-tab-${id}`}
                aria-controls="rb-lib-pane"
                aria-selected={tab() === id}
                tabindex={tab() === id ? 0 : -1}
                onClick={() => chooseTab(id)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                  e.preventDefault();
                  const next = id === "mine" ? "ready" : "mine";
                  chooseTab(next);
                  queueMicrotask(() => e.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-lib-tab="${next}"]`)?.focus());
                }}
              >
                {label}
              </button>
            )}
          </For>
        </div>
      </Show>
      <div id="rb-lib-pane" role={hasReady() ? "tabpanel" : undefined} aria-labelledby={hasReady() ? `rb-lib-tab-${tab()}` : undefined} style={{ display: "contents" }}>
      <div class="rb-library-search">
        <Icon name="search" />
        <input
          ref={searchEl}
          type="search"
          data-lib="search"
          aria-label="Rechercher dans la bibliothèque"
          placeholder={tab() === "ready" ? "Chercher une activité prête" : "Chercher une ressource"}
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <Show when={query() !== ""}>
          <button
            type="button"
            data-lib="search-clear"
            aria-label="Effacer la recherche"
            onClick={() => {
              setQuery("");
              searchEl?.focus();
            }}
          >
            <Icon name="close" />
          </button>
        </Show>
      </div>
      <Show when={tab() === "mine"}>
      <div class="rb-library-actions">
        <button type="button" data-lib="add-selection" onClick={() => setForm("selection")}>Ajouter la sélection</button>
        <button type="button" data-lib="add-grid" onClick={() => setForm("grid")}>Ajouter la grille de la page</button>
        <button type="button" data-lib="new-folder" onClick={() => setFolderForm(true)}>Nouveau dossier</button>
        <button type="button" data-lib="export" onClick={exportPack}>Exporter (.rbpack)</button>
        <button type="button" data-lib="import" onClick={importPack}>Importer un paquet…</button>
        <button type="button" data-lib="clear" onClick={clear}>Vider</button>
      </div>
      </Show>
      <Show when={tab() === "mine" && form() !== null}>
        <div class="rb-library-form">
          <label>Nom <input data-lib="name" value={draft().name} onInput={(e) => setDraft({ ...draft(), name: e.currentTarget.value })} /></label>
          <label>Mots-clés (séparés par des virgules) <input data-lib="keywords" value={draft().keywords} onInput={(e) => setDraft({ ...draft(), keywords: e.currentTarget.value })} /></label>
          <label>Description <input data-lib="description" value={draft().description} onInput={(e) => setDraft({ ...draft(), description: e.currentTarget.value })} /></label>
          <button type="button" data-lib="submit" onClick={submit}>Ajouter</button>
          <button type="button" data-lib="cancel" onClick={() => setForm(null)}>Annuler</button>
        </div>
      </Show>
      <Show when={tab() === "mine" && folderForm()}>
        <div class="rb-library-form">
          <label>Nom du dossier <input data-lib="folder-name" value={folderName()} onInput={(e) => setFolderName(e.currentTarget.value)} /></label>
          <button type="button" data-lib="create-folder" onClick={createFolder}>Créer</button>
          <button type="button" onClick={() => setFolderForm(false)}>Annuler</button>
        </div>
      </Show>
      <Show when={query().trim() !== ""} fallback={tab() === "ready" ? section("ready") : <>{section("mine")}{section("shared")}</>}>
        <div data-lib="results" class="rb-library-cards">
          <For each={results()}>{(e) => <Card entry={e} library={props.library} place={props.place} remove={remove} reread={reread()} showFolder readOnly={e.root === "ready"} />}</For>
        </div>
      </Show>
      </div>
    </div>
  );
}
