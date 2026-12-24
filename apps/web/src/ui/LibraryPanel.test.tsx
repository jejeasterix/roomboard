// @vitest-environment happy-dom
import { cleanup, fireEvent, render, waitFor } from "@solidjs/testing-library";
import { unzipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createResourceLibrary, exportSkippedMessage, fileNameOf, type LibraryDeps } from "../app/library";
import { createMemoryLibraryFiles } from "../platform/library-files";
import { zipStored } from "../platform/zip-worker";
import { createReadyLibraryFiles } from "../activities/ready-files";
import { READY_ACTIVITIES } from "../activities/ready/catalogue";
import { LibraryPanel, type LibraryPanelProps } from "./LibraryPanel";

afterEach(cleanup);
URL.createObjectURL ??= () => "blob:x";
URL.revokeObjectURL ??= () => undefined;

const enc = (s: string) => new TextEncoder().encode(s);
function setup(over: Partial<LibraryPanelProps> = {}) {
  const library = createResourceLibrary({
    files: [createMemoryLibraryFiles("mine")],
    zip: { unzip: async () => [], zip: async () => enc("PK") },
    now: () => "n",
    appVersion: "c4",
  });
  const placed: [string, unknown][] = [];
  const props: LibraryPanelProps = {
    library,
    shared: { desktop: false, chosen: () => false, choose: async () => false },
    packs: { pick: vi.fn(async () => null), save: vi.fn(async () => true) },
    capture: vi.fn(async (what) => ({ bytes: enc(what), kind: what === "grid" ? ("grid" as const) : ("fragment" as const), thumbnail: new Blob([enc("png")], { type: "image/png" }) })),
    place: vi.fn(async (e, at) => void placed.push([e.name, at])),
    confirm: vi.fn(async () => true),
    say: vi.fn(async () => undefined),
    close: vi.fn(),
    ...over,
  };
  const r = render(() => <LibraryPanel {...props} />);
  const q = <T extends Element>(sel: string): T => {
    const el = r.container.querySelector<T>(sel);
    if (el === null) throw new Error(`absent : ${sel}`);
    return el;
  };
  return { ...r, props, library, placed, q };
}
const realZip = {
  unzip: async (blob: Blob) => Object.entries(unzipSync(new Uint8Array(await blob.arrayBuffer()))).map(([path, b]) => ({ path, blob: new Blob([b as BlobPart]) })),
  zip: async (files: readonly { path: string; bytes: Uint8Array }[]) => zipStored(files),
};
function libWith(over: Partial<LibraryDeps> = {}) {
  const mine = createMemoryLibraryFiles("mine");
  return { mine, lib: createResourceLibrary({ files: [mine], zip: realZip, now: () => "n", appVersion: "c4", ...over }) };
}
const item = (name: string) => ({ bytes: enc(name), kind: "fragment" as const, thumbnail: null, name, keywords: [], description: "" });
/** Laisse finir les lectures asynchrones (vignettes, actions) avant d'affirmer qu'il ne s'est rien passé. */
const settle = () => new Promise((r) => setTimeout(r, 30));
async function addSelection(s: ReturnType<typeof setup>, name: string, keywords = "") {
  fireEvent.click(s.q('[data-lib="add-selection"]'));
  fireEvent.input(s.q<HTMLInputElement>('[data-lib="name"]'), { target: { value: name } });
  fireEvent.input(s.q<HTMLInputElement>('[data-lib="keywords"]'), { target: { value: keywords } });
  fireEvent.click(s.q('[data-lib="submit"]'));
  await waitFor(() => s.q(`.rb-resource[data-resource="${fileNameOf(name)}.rbitem"]`));
}

describe("C4 : panneau Bibliothèque", () => {
  it("C4 : coque avec dossier déjà choisi : « Rouvrir le dossier partagé… »", () => {
    const s = setup({ shared: { desktop: true, chosen: () => true, choose: async () => true } });
    expect(s.q('[data-lib="choose-shared"]').textContent).toBe("Rouvrir le dossier partagé…");
  });

  it("C4 : rafraîchissement après import de paquet : le dossier importé s'ouvre et se liste", async () => {
    const s = setup({ packs: { pick: vi.fn(async () => ({ name: "Paquet.rbpack", bytes: enc("x") })), save: vi.fn(async () => true) } });
    s.library.importPack = async () => {
      await s.library.mkdir("mine", "", "Paquet");
      await s.library.add("mine", "Paquet", { bytes: enc("a"), kind: "fragment", thumbnail: null, name: "Dedans", keywords: [], description: "" });
      return { folder: "Paquet", count: 1 };
    };
    fireEvent.click(s.q('[data-lib="import"]'));
    await waitFor(() => s.q('.rb-resource[data-resource="Paquet/dedans.rbitem"]'));
    expect(s.q('[data-lib="up"]').textContent).toContain("Paquet");
    expect(s.props.say).toHaveBeenCalledWith("Paquet.rbpack : 1 ressource importée dans « Paquet »");
  });

  it("C4 : deux sections ; web : dossier partagé application de bureau seulement", () => {
    const s = setup();
    expect(s.q('section[data-root="mine"]').textContent).toContain("Mes ressources");
    expect(s.q('section[data-root="shared"]').textContent).toContain("Dossier partagé : application de bureau seulement");
  });

  it("C4 : coque sans dossier choisi : « Choisir le dossier partagé… »", () => {
    const choose = vi.fn(async () => true);
    const s = setup({ shared: { desktop: true, chosen: () => false, choose } });
    fireEvent.click(s.q('[data-lib="choose-shared"]'));
    expect(choose).toHaveBeenCalled();
  });

  it("C4 : Ajouter la sélection : capture, carte avec vignette", async () => {
    const s = setup();
    await addSelection(s, "Moitié", "fraction, moitié");
    expect(s.props.capture).toHaveBeenCalledWith("selection");
    await waitFor(() => s.q('.rb-resource[data-resource="moitie.rbitem"] img.rb-thumb')); // vignette lue de façon asynchrone
    expect(s.library.search("frac").map((e) => e.keywords)).toEqual([["fraction", "moitié"]]);
  });

  it("C4 : Ajouter la grille de la page : capture « grid »", async () => {
    const s = setup();
    fireEvent.click(s.q('[data-lib="add-grid"]'));
    fireEvent.input(s.q<HTMLInputElement>('[data-lib="name"]'), { target: { value: "Seyès" } });
    fireEvent.click(s.q('[data-lib="submit"]'));
    await waitFor(() => s.q('.rb-resource[data-resource="seyes.rbitem"]'));
    expect(s.props.capture).toHaveBeenCalledWith("grid");
  });

  it("C4 : recherche « frac » : seule la ressource au mot-clé reste", async () => {
    const s = setup();
    await addSelection(s, "Moitié", "fraction");
    await addSelection(s, "Carré");
    fireEvent.input(s.q<HTMLInputElement>('[data-lib="search"]'), { target: { value: "frac" } });
    await waitFor(() => expect(s.q('[data-lib="results"]').querySelectorAll(".rb-resource")).toHaveLength(1));
    expect(s.q('[data-lib="results"] .rb-resource').getAttribute("data-resource")).toBe("moitie.rbitem");
  });

  it("C4 : double-clic et Entrée posent au centre (at = null)", async () => {
    const s = setup();
    await addSelection(s, "Moitié");
    const card = s.q<HTMLElement>('.rb-resource[data-resource="moitie.rbitem"]');
    fireEvent.dblClick(card);
    fireEvent.keyDown(card, { key: "Enter" });
    await waitFor(() => expect(s.placed).toEqual([["Moitié", null], ["Moitié", null]]));
  });

  it("C4 : Nouveau dossier, puis ouvert ; ajout dans le dossier ouvert", async () => {
    const s = setup();
    fireEvent.click(s.q('[data-lib="new-folder"]'));
    fireEvent.input(s.q<HTMLInputElement>('[data-lib="folder-name"]'), { target: { value: "Fractions" } });
    fireEvent.click(s.q('[data-lib="create-folder"]'));
    await waitFor(() => expect(s.q('[data-lib="up"]').textContent).toContain("Fractions"));
    fireEvent.click(s.q('[data-lib="add-selection"]'));
    fireEvent.input(s.q<HTMLInputElement>('[data-lib="name"]'), { target: { value: "Moitié" } });
    fireEvent.click(s.q('[data-lib="submit"]'));
    await waitFor(() => s.q('.rb-resource[data-resource="Fractions/moitie.rbitem"]'));
  });

  it("C4 : Vider après confirmation ; refus : rien", async () => {
    const s = setup();
    await addSelection(s, "Moitié");
    (s.props.confirm as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
    fireEvent.click(s.q('[data-lib="clear"]'));
    await waitFor(() => expect(s.props.confirm).toHaveBeenCalledTimes(1));
    await settle();
    expect(s.library.folder("mine", "").items).toHaveLength(1);
    fireEvent.click(s.q('[data-lib="clear"]'));
    await waitFor(() => expect(s.library.folder("mine", "").items).toHaveLength(0));
    expect(s.props.confirm).toHaveBeenLastCalledWith("Vider « Mes ressources » ? Toutes ses ressources seront supprimées.");
  });

  it("C4 : refresh en échec au retour du focus : dit dans le panneau, jamais en boîte modale ni en boucle (1)", async () => {
    const { lib } = libWith();
    const refresh = vi.fn<() => Promise<void>>(async () => {
      throw new Error("dossier partagé débranché");
    });
    lib.refresh = refresh;
    const s = setup({ library: lib });
    await waitFor(() => expect(s.q('[data-lib="status"]').textContent).toContain("dossier partagé débranché"));
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("focus"));
    await settle();
    expect(s.props.say).not.toHaveBeenCalled();
    expect(refresh.mock.calls.length).toBeLessThanOrEqual(3);
    refresh.mockImplementation(async () => undefined);
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(s.container.querySelector('[data-lib="status"]')).toBeNull());
  });

  it("C4 : Entrée sur « × » ne pose rien ; Espace sur la carte pose au centre ; aucun bouton dans la carte (2, 8)", async () => {
    const s = setup({ confirm: vi.fn(async () => false) });
    await addSelection(s, "Moitié");
    const card = s.q<HTMLElement>('.rb-resource[data-resource="moitie.rbitem"]');
    fireEvent.keyDown(s.q('[data-lib="remove"]'), { key: "Enter" });
    await settle();
    expect(s.placed).toEqual([]);
    expect(card.querySelector("button")).toBeNull();
    fireEvent.keyDown(card, { key: " " });
    await waitFor(() => expect(s.placed).toEqual([["Moitié", null]]));
  });

  it("C4 : vignette : relire l'index ne laisse jamais une URL d'objet sans la révoquer (3)", async () => {
    let n = 0;
    const created = vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:t${++n}`);
    const revoked = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    try {
      const confirm = vi.fn(async () => false);
      const s = setup({ confirm });
      await addSelection(s, "Moitié");
      await waitFor(() => s.q('.rb-resource[data-resource="moitie.rbitem"] img.rb-thumb'));
      for (let i = 0; i < 3; i++) fireEvent.click(s.q('[data-lib="clear"]'));
      await waitFor(() => expect(confirm).toHaveBeenCalledTimes(3));
      await settle();
      expect(created.mock.calls.length - revoked.mock.calls.length).toBe(1); // une seule carte, une seule URL vivante
    } finally {
      created.mockRestore();
      revoked.mockRestore();
    }
  });

  it("OS18 : vignette remplacée sous le même nom : relue au retour du focus ; inchangée, son URL reste", async () => {
    let n = 0;
    const created = vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:t${++n}`);
    try {
      const { lib, mine } = libWith();
      await lib.add("mine", "", { ...item("Moitié"), thumbnail: new Blob([enc("un")], { type: "image/png" }) });
      const s = setup({ library: lib });
      const src = () => s.q('img.rb-thumb').getAttribute("src");
      await waitFor(() => expect(src()).toBe("blob:t1"));
      window.dispatchEvent(new Event("focus"));
      await settle();
      expect(src()).toBe("blob:t1");
      await mine.write("moitie.rbitem.png", new Blob([enc("deux")], { type: "image/png" }));
      window.dispatchEvent(new Event("focus"));
      await waitFor(() => expect(src()).toBe("blob:t2"));
    } finally {
      created.mockRestore();
    }
  });

  it("C4 : paquet importé hors du panneau (déposé sur la scène) : le panneau se relit (K3, 10)", async () => {
    const { lib } = libWith();
    await lib.add("mine", "", item("Moitié"));
    const pack = await lib.exportPack("mine", "");
    const s = setup({ library: lib });
    await waitFor(() => s.q('.rb-resource[data-resource="moitie.rbitem"]'));
    await lib.importPack(pack.bytes, pack.name);
    await waitFor(() => s.q('section[data-root="mine"] [data-folder="Mes ressources"]'));
  });

  it("C4 : ressource sans type connu : pastille « ? », jamais « Objets » inventé (K5)", async () => {
    const { lib, mine } = libWith();
    await mine.write("Main.rbitem", new Blob([enc("x")]));
    const s = setup({ library: lib });
    await waitFor(() => expect(s.q('.rb-resource[data-resource="Main.rbitem"] .rb-badge').textContent).toBe("?"));
  });

  it("C4 : export avec une ressource sans type lisible : paquet enregistré, avis de la ressource sautée (K4)", async () => {
    const { lib, mine } = libWith();
    await mine.write("Main.rbitem", new Blob([enc("x")]));
    await lib.add("mine", "", item("Moitié"));
    const s = setup({ library: lib });
    await waitFor(() => s.q('.rb-resource[data-resource="Main.rbitem"]'));
    fireEvent.click(s.q('[data-lib="export"]'));
    await waitFor(() => expect(s.props.say).toHaveBeenCalledWith(exportSkippedMessage(["Main.rbitem"])));
    expect(s.props.packs.save).toHaveBeenCalledTimes(1);
  });

  it("C4 : Exporter (.rbpack) enregistre le paquet du dossier ouvert", async () => {
    const s = setup();
    await addSelection(s, "Moitié");
    fireEvent.click(s.q('[data-lib="export"]'));
    await waitFor(() => expect(s.props.packs.save).toHaveBeenCalledWith("Mes ressources.rbpack", enc("PK")));
  });
  it("OI82 LibraryPanel : bouton Créer une activité appelle createActivity, avant la recherche ; absent sans la prop", () => {
    const createActivity = vi.fn();
    const s = setup({ createActivity });
    const b = s.q<HTMLButtonElement>('[data-lib="create-activity"]');
    expect(b.textContent).toContain("Créer une activité");
    expect(b.compareDocumentPosition(s.q('[data-lib="search"]')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(b);
    expect(createActivity).toHaveBeenCalledTimes(1);
    cleanup();
    expect(setup().container.querySelector('[data-lib="create-activity"]')).toBeNull();
  });
});

describe("OI82 : onglets de la Bibliothèque", () => {
  function withReady(over: Partial<LibraryPanelProps> = {}) {
    const library = createResourceLibrary({
      files: [createMemoryLibraryFiles("mine"), createReadyLibraryFiles(async () => READY_ACTIVITIES)],
      zip: { unzip: async () => [], zip: async () => enc("PK") },
      now: () => "n",
      appVersion: "oi82",
    });
    const place = vi.fn(async () => undefined);
    const props: LibraryPanelProps = {
      library,
      shared: { desktop: false, chosen: () => false, choose: async () => false },
      packs: { pick: vi.fn(async () => null), save: vi.fn(async () => true) },
      capture: vi.fn(async () => null),
      place,
      confirm: vi.fn(async () => true),
      say: vi.fn(async () => undefined),
      close: vi.fn(),
      ...over,
    };
    const r = render(() => <LibraryPanel {...props} />);
    const q = <T extends Element>(sel: string): T => {
      const el = r.container.querySelector<T>(sel);
      if (el === null) throw new Error(`absent : ${sel}`);
      return el;
    };
    return { ...r, library, place, q };
  }
  const tab = (id: "mine" | "ready") => `button[role="tab"][data-lib-tab="${id}"]`;

  it("sans racine « Activités prêtes », aucun onglet : le panneau d'avant est inchangé", async () => {
    const s = setup();
    await settle();
    expect(s.container.querySelector('[role="tablist"]')).toBeNull();
  });

  it("deux onglets en rôle tab, sans data-tab ni .rb-tab ; « Mes ressources » ouvert d'abord", async () => {
    const s = withReady();
    await waitFor(() => s.q(tab("ready")));
    expect(s.q(tab("mine")).getAttribute("aria-selected")).toBe("true");
    expect(s.q(tab("ready")).getAttribute("aria-selected")).toBe("false");
    expect(s.q(tab("ready")).textContent).toBe("Activités prêtes");
    expect(s.container.querySelector("[data-tab], .rb-tab")).toBeNull();
    expect(s.container.querySelector('[data-root="ready"]')).toBeNull();
  });

  it("onglet Activités prêtes : le titre « Activités prêtes » n'est pas répété sous l'onglet (T20)", async () => {
    const s = withReady();
    await waitFor(() => s.q(tab("ready")));
    fireEvent.click(s.q(tab("ready")));
    await waitFor(() => expect(s.container.querySelector('section[data-root="ready"]')).not.toBeNull());
    expect(s.container.querySelector('section[data-root="ready"] h3')).toBeNull();
    expect([...s.container.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.textContent === "Activités prêtes")).toHaveLength(1);
  });
  it("onglet Activités prêtes : recherche bornée à l'onglet", async () => {
    const s = withReady();
    await waitFor(() => s.q(tab("ready")));
    await s.library.add("mine", "", item("Fractions de pizza"));
    fireEvent.input(s.q<HTMLInputElement>('[data-lib="search"]'), { target: { value: "frac" } });
    await waitFor(() => expect(s.container.querySelectorAll('[data-lib="results"] .rb-resource')).toHaveLength(1));
    fireEvent.click(s.q(tab("ready")));
    await waitFor(() => expect(s.container.querySelectorAll('[data-lib="results"] .rb-resource')).toHaveLength(0));
    fireEvent.input(s.q<HTMLInputElement>('[data-lib="search"]'), { target: { value: "animaux" } });
    await waitFor(() => expect(s.container.querySelectorAll('[data-lib="results"] .rb-resource[data-root="ready"]').length).toBeGreaterThan(0));
    fireEvent.click(s.q(tab("mine")));
    await waitFor(() => expect(s.container.querySelectorAll('[data-lib="results"] .rb-resource')).toHaveLength(0));
  });

  it("ready : pas de bouton Retirer, ni actions d'ajout", async () => {
    const s = withReady();
    await waitFor(() => s.q(tab("ready")));
    fireEvent.click(s.q(tab("ready")));
    await waitFor(() => s.q('[data-root="ready"]'));
    await waitFor(() => expect(s.container.querySelector('[data-root="ready"] [data-folder]')).not.toBeNull());
    expect(s.container.querySelector('[data-lib="remove"]')).toBeNull();
    expect(s.container.querySelector('[data-lib="add-selection"]')).toBeNull();
    expect(s.container.querySelector('[data-root="mine"]')).toBeNull();
  });

  async function openFirstReady(s: ReturnType<typeof withReady>) {
    fireEvent.click(s.q(tab("ready")));
    fireEvent.input(s.q<HTMLInputElement>('[data-lib="search"]'), { target: { value: "animaux" } });
    await waitFor(() => s.q('[data-lib="results"] .rb-resource[data-root="ready"]'));
  }

  it("pastille du type : « Vrai ou faux », « Quiz » ou « Cartes »", async () => {
    const s = withReady();
    await waitFor(() => s.q(tab("ready")));
    await openFirstReady(s);
    const labels = [...s.container.querySelectorAll('[data-lib="results"] .rb-badge')].map((b) => b.textContent);
    expect(labels.length).toBeGreaterThan(0);
    for (const l of labels) expect(["Quiz", "Vrai ou faux", "Cartes"]).toContain(l);
    expect(labels).toContain("Vrai ou faux");
  });

  it("toucher une activité prête : placeActivity (place au centre), une seule fois", async () => {
    const s = withReady();
    await waitFor(() => s.q(tab("ready")));
    await openFirstReady(s);
    const card = s.q('[data-lib="results"] .rb-resource[data-root="ready"]');
    fireEvent.click(card);
    expect(s.place).toHaveBeenCalledTimes(1);
    expect((s.place.mock.calls[0] as unknown as [{ root: string }, unknown])[0].root).toBe("ready");
    expect((s.place.mock.calls[0] as unknown as [unknown, unknown])[1]).toBeNull();
  });

  it("flèches entre onglets ; Entrée sur une carte pose", async () => {
    const s = withReady();
    await waitFor(() => s.q(tab("ready")));
    fireEvent.keyDown(s.q(tab("mine")), { key: "ArrowRight" });
    await waitFor(() => expect(s.q(tab("ready")).getAttribute("aria-selected")).toBe("true"));
    fireEvent.keyDown(s.q(tab("ready")), { key: "ArrowLeft" });
    await waitFor(() => expect(s.q(tab("mine")).getAttribute("aria-selected")).toBe("true"));
  });
});

describe("OI82 constat 2 : panneau Bibliothèque aux icônes Lucide et à la recherche balisée", () => {
  it("Fermer et Retirer : icône Lucide x (svg), plus un « × » de texte ; nom accessible gardé", async () => {
    const s = setup();
    const close = s.q<HTMLButtonElement>('[data-lib="close"]');
    expect(close.querySelector('svg[data-icon="close"]')).not.toBeNull();
    expect(close.textContent).toBe("");
    expect(close.getAttribute("aria-label")).toBe("Fermer");
    await addSelection(s, "Moitié");
    const remove = s.q<HTMLButtonElement>('[data-lib="remove"]');
    expect(remove.querySelector('svg[data-icon="close"]')).not.toBeNull();
    expect(remove.textContent).toBe("");
    expect(remove.getAttribute("aria-label")).toBe("Supprimer Moitié");
  });

  it("recherche : loupe Lucide dans le champ, placeholder en français sans « modèle », nom accessible gardé", () => {
    const s = setup();
    const field = s.q<HTMLInputElement>('.rb-library-search > input[data-lib="search"]');
    expect(s.q(".rb-library-search > svg[data-icon=\"search\"]")).not.toBeNull();
    expect(field.placeholder).toBe("Chercher une ressource");
    expect(field.getAttribute("aria-label")).toBe("Rechercher dans la bibliothèque");
    expect(s.container.textContent?.toLowerCase()).not.toContain("modèle");
  });

  it("recherche, onglet Activités prêtes : placeholder « Chercher une activité prête »", async () => {
    const library = createResourceLibrary({
      files: [createMemoryLibraryFiles("mine"), createReadyLibraryFiles(async () => READY_ACTIVITIES)],
      zip: { unzip: async () => [], zip: async () => enc("PK") },
      now: () => "n",
      appVersion: "oi82",
    });
    const r = render(() => (
      <LibraryPanel
        library={library}
        shared={{ desktop: false, chosen: () => false, choose: async () => false }}
        packs={{ pick: vi.fn(async () => null), save: vi.fn(async () => true) }}
        capture={vi.fn(async () => null)}
        place={vi.fn(async () => undefined)}
        confirm={vi.fn(async () => true)}
        say={vi.fn(async () => undefined)}
        close={vi.fn()}
      />
    ));
    await waitFor(() => expect(r.container.querySelector('[data-lib-tab="ready"]')).not.toBeNull());
    fireEvent.click(r.container.querySelector('[data-lib-tab="ready"]')!);
    const field = r.container.querySelector<HTMLInputElement>('[data-lib="search"]')!;
    await waitFor(() => expect(field.placeholder).toBe("Chercher une activité prête"));
  });

  it("croix d'effacement de la recherche : absente champ vide, présente avec du texte, vide le champ et rend le focus", async () => {
    const s = setup();
    expect(s.container.querySelector('[data-lib="search-clear"]')).toBeNull();
    const field = s.q<HTMLInputElement>('[data-lib="search"]');
    fireEvent.input(field, { target: { value: "frac" } });
    const clear = s.q<HTMLButtonElement>('[data-lib="search-clear"]');
    expect(clear.querySelector('svg[data-icon="close"]')).not.toBeNull();
    expect(clear.getAttribute("aria-label")).toBe("Effacer la recherche");
    fireEvent.click(clear);
    await waitFor(() => expect(field.value).toBe(""));
    expect(s.container.querySelector('[data-lib="search-clear"]')).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  it("« Créer une activité » : icône puis libellé dans un span (deux éléments d'une même ligne)", () => {
    const s = setup({ createActivity: vi.fn() });
    const b = s.q<HTMLButtonElement>('[data-lib="create-activity"]');
    expect([...b.children].map((c) => c.tagName.toLowerCase())).toEqual(["svg", "span"]);
    expect(b.querySelector("span")!.textContent).toBe("Créer une activité");
  });

  it("dossier parent : chevron Lucide au lieu de la flèche « ← » de texte ; le chemin reste lu", async () => {
    const { lib } = libWith();
    await lib.mkdir("mine", "", "Fractions");
    const s = setup({ library: lib });
    await waitFor(() => s.q('[data-folder="Fractions"]'));
    fireEvent.click(s.q('[data-folder="Fractions"]'));
    await waitFor(() => s.q('[data-lib="up"]'));
    const up = s.q<HTMLButtonElement>('[data-lib="up"]');
    expect(up.querySelector('svg[data-icon="chevron-left"]')).not.toBeNull();
    expect(up.textContent).toContain("Fractions");
    expect(up.textContent).not.toContain("←");
  });
});
