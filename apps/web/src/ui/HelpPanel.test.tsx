// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HelpPanel, MONEY_SOURCE } from "./HelpPanel";
import { ACTIVITY_GESTURES, FIRST_GESTURES, PHOTO_GESTURES, RECORD_GESTURES, KEEP_GESTURES, TWO_FINGER_GESTURES, BAR_GESTURES, CHANCE_GESTURES, WEB_GESTURES, COVER_GESTURES, FRAME_GESTURES, GRID_GESTURES, INSTRUMENT_GESTURES, MATHS_GESTURES, SHORTCUTS, SIDE_BAR_GESTURES, TIME_GESTURES, WRITE_GESTURES } from "./shortcuts";

afterEach(cleanup);

describe("HelpPanel", () => {
  it("OT91 : la source des images de billets et de pièces est citée au bas de l'Aide", () => {
    render(() => <HelpPanel close={() => undefined} />);
    expect(document.querySelector("[data-help-source]")!.textContent).toBe(MONEY_SOURCE);
    expect(MONEY_SOURCE).toContain("Banque centrale européenne (www.ecb.europa.eu), non modifiées");
    expect(MONEY_SOURCE).toContain("© Union européenne");
    expect(MONEY_SOURCE).toContain("© Bank of England (CC BY-NC-ND 2.0), non modifiées");
    expect(MONEY_SOURCE).toContain("dessins simplifiés propres à RoomBoard");
  });
  it("Aide liste Dupliquer et Ctrl+D", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const root = container.querySelector('[data-panel-aide], [data-panel="aide"]')!;
    expect(root).not.toBeNull();
    expect(root.textContent).toContain("Dupliquer");
    expect(root.textContent).toContain("Ctrl+D");
  });
  it("Aide lit SHORTCUTS : une ligne par raccourci, groupes dans l'ordre de la table", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const rows = [...container.querySelectorAll("[data-shortcut-id]")].map((r) => r.getAttribute("data-shortcut-id"));
    expect(rows).toEqual(SHORTCUTS.map((s) => s.id));
    const groups = [...container.querySelectorAll("[data-group]")].map((g) => g.getAttribute("data-group"));
    // OH45 (#31), OH46, OH14 (#30), OH15 (#22) : les sections de gestes suivent les groupes de la table, dans l'ordre de la planche ;
    // OH13 : « Rideau, projecteur et loupe » à la suite (l'Aide ajoute, ne réordonne pas).
    expect(groups).toEqual(["Gestes de base", ...new Set(SHORTCUTS.map((s) => s.group)), "Garder son travail", "Deux doigts", "Instruments", "Maths", "Le temps", "Le hasard", "Rideau, projecteur et loupe", "Barre des pages", "Pages web et blocs de code", "Note et formes", "Cadres", "Filmer le tableau", "Photo", "Activités"]); // OH17 : « Photo » avant Activités
  });
  it("OH16 : section « Note et formes » : une ligne par geste, doigt puis clavier, Maj+N et Alt+Maj+F écrits", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const sec = document.querySelector("[data-write-gestures]")!;
    expect(sec.querySelector("h3")!.textContent).toBe("Note et formes");
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(WRITE_GESTURES.length);
    expect([...sec.querySelectorAll("[data-gesture-id]")].map((r) => r.getAttribute("data-gesture-id"))).toEqual(["note-tap", "note-drag", "note-key", "note-color", "straighten", "to-shape"]);
    const text = sec.textContent!;
    for (const w of ["Note", "Maj+N", "Entrée", "Échap", "Redresser les formes", "Convertir en forme", "Alt+Maj+F", "Espace"]) expect(text).toContain(w);
    expect(text).not.toMatch(/heuristique|sticky|algorithme/i);
    expect(document.querySelector("[data-shortcut-id='tool-sticky-note']")!.textContent).toContain("Maj+N");
  });
  it("OI69 : section « Pages web et blocs de code » : une ligne par geste, doigt puis clavier", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const rows = document.querySelectorAll("[data-group='Pages web et blocs de code'] [data-gesture-id]");
    expect(rows).toHaveLength(WEB_GESTURES.length);
    const text = document.querySelector("[data-group='Pages web et blocs de code']")!.textContent!;
    for (const w of ["Page web", "Bloc de code", "Utiliser la page", "Afficher la carte", "Ctrl+V", "Ctrl+Entrée", "Maj+F10", "Arrêter", "Relancer", "Activer le programme de ce bloc", "Ouvrir dans le navigateur"]) expect(text).toContain(w);
    expect(text).not.toMatch(/iframe|embed|sandbox|\bHTML\b/i);
  });
  it("OH15 (#22) : section « Le hasard » : une ligne par geste, doigt puis clavier", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const rows = document.querySelectorAll("[data-group='Le hasard'] [data-gesture-id]");
    expect(rows).toHaveLength(CHANCE_GESTURES.length);
    const roll = document.querySelector("[data-gesture-id='chance-roll']")!;
    expect(roll.textContent).toContain("« Jeter les dés »");
    expect(roll.textContent).toContain("Espace ou Entrée");
  });
  it("OH45 (#31) : section « Instruments » : une ligne par geste, doigt puis clavier ; « Règle — J » dans Outils", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const rows = document.querySelectorAll("[data-group='Instruments'] [data-gesture-id]");
    expect(rows).toHaveLength(INSTRUMENT_GESTURES.length);
    const stretch = document.querySelector("[data-gesture-id='stretch']")!;
    expect(stretch.textContent).toContain("Rallonger");
    expect(stretch.textContent).toContain("Glisser un bout de la règle");
    expect(document.querySelector("[data-gesture-id='next-edge']")!.textContent).toContain("Maj+Entrée");
    for (const [id, label, letter] of [["ruler", "Règle", "J"], ["set-square", "Équerre", "Q"], ["protractor", "Rapporteur", "U"], ["compass", "Compas", "C"]]) {
      const li = document.querySelector(`[data-shortcut-id='${id}']`)!;
      expect(li.textContent).toContain(label);
      expect(li.querySelector("kbd")!.textContent).toBe(letter);
    }
  });
  it("OH46 : section « Maths » : Exposant, Indice, Symbole, Calculatrice, Déplacer la calculatrice, doigt puis clavier", () => {
    render(() => <HelpPanel close={() => undefined} />);
    expect(document.querySelectorAll("[data-group='Maths'] [data-gesture-id]")).toHaveLength(MATHS_GESTURES.length);
    const text = (id: string) => document.querySelector(`[data-group='Maths'] [data-gesture-id='${id}']`)!.textContent!;
    for (const [id, label, touch, keys] of [
      ["superscript", "Exposant", "x² dans la rangée Format", "Ctrl+Maj+="],
      ["subscript", "Indice", "x₂", "Ctrl+="],
      ["symbol", "Symbole", "toucher un symbole de la rangée", "Entrée (insère et désarme) ; Échap range la rangée"],
      ["calculator", "Calculatrice", "onglet Maths", "N"],
      ["move-calculator", "Déplacer la calculatrice", "Glisser sa barre", "Tab jusqu'à la barre, flèches, Maj : grand pas"],
    ] as const) for (const part of [label, touch, keys]) expect(text(id), id).toContain(part);
    expect(document.querySelector("[data-shortcut-id='calculator'] kbd")!.textContent).toBe("N");
  });
  it("OH47 Aide : le groupe Maths montre Polygone, Angles, Centre de rotation, Géoplan, Élastique", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const text = (id: string) => document.querySelector(`[data-group='Maths'] [data-gesture-id='${id}']`)!.textContent!;
    for (const [id, label] of [["polygon", "Polygone"], ["angles", "Angles"], ["rotation-center", "Centre de rotation"], ["geoboard", "Géoplan"], ["elastic", "Élastique"]] as const) expect(text(id), id).toContain(label);
    expect(text("polygon")).toContain("F");
    expect(document.querySelector("[data-shortcut-id='tool-polygon'] kbd")!.textContent).toBe("F");
  });
  it("OH48 Aide : le groupe Maths montre les cinq outils des nombres et la réserve ; X dans Outils", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const text = (id: string) => document.querySelector(`[data-group='Maths'] [data-gesture-id='${id}']`)!.textContent!;
    for (const [id, label] of [["times-table", "Table de multiplication"], ["number-line", "Droite graduée"], ["fractions", "Fractions"], ["base-ten", "Blocs de base dix"], ["money", "Monnaie"], ["maths-stock", "Glisser une copie"]] as const) expect(text(id), id).toContain(label);
    expect(document.querySelector("[data-shortcut-id='tool-times-table'] kbd")!.textContent).toBe("X");
  });
  it("OH14 (#30) : section « Minuteur, chronomètre et horloge » : une ligne par geste, doigt puis clavier", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const group = document.querySelector("[data-group='Le temps']")!;
    expect(group.querySelector("h3")!.textContent).toBe("Minuteur, chronomètre et horloge");
    expect(group.querySelectorAll("[data-gesture-id]")).toHaveLength(TIME_GESTURES.length);
    const lap = group.querySelector("[data-gesture-id='time-lap']")!;
    expect(lap.textContent).toContain("Tour");
    expect(lap.querySelector("kbd")!.textContent).toBe("T");
    expect(group.querySelector("[data-gesture-id='time-leave'] kbd")!.textContent).toBe("Échap");
  });
  it("fusions OH14 × OH15 × OH46 × OH13 : les quatre lots dans la même Aide, une ligne par geste, ids distincts dans toute l'Aide", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const ids = [...container.querySelectorAll("[data-gesture-id]")].map((r) => r.getAttribute("data-gesture-id"));
    expect(ids).toHaveLength(FIRST_GESTURES.length + GRID_GESTURES.length + INSTRUMENT_GESTURES.length + MATHS_GESTURES.length + CHANCE_GESTURES.length + TIME_GESTURES.length + COVER_GESTURES.length + BAR_GESTURES.length + SIDE_BAR_GESTURES.length + WEB_GESTURES.length + FRAME_GESTURES.length + WRITE_GESTURES.length + ACTIVITY_GESTURES.length + PHOTO_GESTURES.length + RECORD_GESTURES.length + KEEP_GESTURES.length + TWO_FINGER_GESTURES.length);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("OU3 : l'Aide répond à « sauvegarde », « restaurer », « autre ordinateur » et « clé USB »", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const found = (q: string): (string | null)[] => {
      fireEvent.input(container.querySelector("[data-help-search]")!, { target: { value: q } });
      return [...container.querySelectorAll("[data-gesture-id]")].map((l) => l.getAttribute("data-gesture-id"));
    };
    expect(found("sauvegarde")).toContain("keep-backup");
    expect(found("restaurer")).toEqual(["keep-restore"]);
    for (const q of ["autre ordinateur", "clé usb"]) expect(found(q), q).toEqual(["keep-backup", "keep-restore"]);
  });
  it("bouton Fermer ≥ 44 px (classe de cible tactile) ferme", () => {
    const close = vi.fn();
    const { container } = render(() => <HelpPanel close={close} />);
    fireEvent.click(container.querySelector("button[data-help-close]")!);
    expect(close).toHaveBeenCalled();
  });
  it("bouton Fermer : la règle de rb.css lui donne au moins 44 px, par --rb-btn-s qui vaut 44 px", () => {
    const css = readFileSync(join(__dirname, "rb.css"), "utf8");
    const rule = /\.rb-help-close\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/min-width:\s*var\(--rb-btn-s\)/);
    expect(rule).toMatch(/min-height:\s*var\(--rb-btn-s\)/);
    expect(/--rb-btn-s:\s*(\d+)px/.exec(css)?.[1]).toBe("44");
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    expect(container.querySelector("button[data-help-close]")!.classList.contains("rb-help-close")).toBe(true);
  });
  it("OH13 (#34) : section « Rideau, projecteur et loupe », doigt puis clavier, après « Instruments », « Maths » (OH46), « Le temps » (OH14) et « Le hasard » (OH15)", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const groups = [...document.querySelectorAll<HTMLElement>(".rb-help-group")].map((g) => g.dataset["group"] ?? "");
    expect(groups.indexOf("Maths")).toBe(groups.indexOf("Instruments") + 1);
    expect(groups.indexOf("Le temps")).toBe(groups.indexOf("Maths") + 1);
    expect(groups.indexOf("Le hasard")).toBe(groups.indexOf("Le temps") + 1);
    expect(groups.indexOf("Rideau, projecteur et loupe")).toBe(groups.indexOf("Le hasard") + 1);
    const sec = document.querySelector('[data-group="Rideau, projecteur et loupe"]')!;
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(COVER_GESTURES.length);
    expect(sec.textContent).toContain("Glisser une poignée violette");
    expect(sec.textContent).toContain("Pincer dedans à deux doigts");
  });
  it("OH17 : section « Photo » juste avant Activités, une ligne par geste", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const groups = [...document.querySelectorAll<HTMLElement>(".rb-help-group")].map((g) => g.dataset["group"] ?? "");
    expect(groups.at(-2)).toBe("Photo");
    const sec = document.querySelector('[data-group="Photo"]')!;
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(PHOTO_GESTURES.length);
    expect(sec.textContent).toContain("Sur une nouvelle page");
  });
  it("OI61 : section Barres : une ligne par geste, « Remettre les barres à leur place », clavier écrit", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const sec = document.querySelector("[data-bar-gestures]")!;
    expect(sec.querySelector("h3")!.textContent).toBe("Barres");
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(BAR_GESTURES.length);
    expect(sec.textContent).toContain("Remettre les barres à leur place");
    expect(sec.textContent).toContain("Début");
    expect(sec.textContent).not.toContain("îlot");
  });
  it("OI60 : section « Barre des pages » après « Rideau, projecteur et loupe » : glisser, flèches, double appui, Début", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const groups = [...document.querySelectorAll<HTMLElement>(".rb-help-group")].map((g) => g.dataset["group"] ?? "");
    expect(groups.indexOf("Barre des pages")).toBe(groups.indexOf("Rideau, projecteur et loupe") + 1);
    const sec = document.querySelector('[data-group="Barre des pages"]')!;
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(SIDE_BAR_GESTURES.length);
    expect(sec.textContent).toContain("Glisser la poignée");
    expect(sec.textContent).toContain("Double appui");
    expect(sec.textContent).toContain("Début");
  });
  it("OI68 : section « Cadres » : une ligne par geste, doigt puis clavier, W pour l'outil", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const sec = document.querySelector('[data-group="Cadres"]')!;
    expect(sec.querySelector("h3")!.textContent).toBe("Cadres");
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(FRAME_GESTURES.length);
    expect(sec.querySelector("[data-gesture-id='frame'] kbd")!.textContent).toBe("W");
    expect(sec.textContent).toContain("Mettre dans un cadre");
    expect(sec.textContent).toContain("Retirer du cadre");
  });
  it("OI82 Aide : groupe Activités en fin, une ligne par geste", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const groups = [...container.querySelectorAll("[data-group]")];
    const sec = container.querySelector('[data-group="Activités"]')!;
    expect(groups.at(-1)).toBe(sec);
    expect(sec.querySelector("h3")!.textContent).toBe("Activités");
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(ACTIVITY_GESTURES.length);
    expect(sec.textContent).toContain("Modifier l'activité");
  });
  it("OJ61 : section « Filmer le tableau » juste avant la Photo, une ligne par geste", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const groups = [...document.querySelectorAll<HTMLElement>(".rb-help-group")].map((g) => g.dataset["group"] ?? "");
    expect(groups.at(-3)).toBe("Filmer le tableau");
    const sec = document.querySelector('[data-group="Filmer le tableau"]')!;
    expect(sec.querySelectorAll("[data-gesture-id]")).toHaveLength(RECORD_GESTURES.length);
    expect(sec.textContent).toContain("Avec le micro");
  });
});

describe("OT58 (C14) : une Aide qu'on peut parcourir", () => {
  const open = () => {
    render(() => <HelpPanel close={() => undefined} />);
    const field = document.querySelector<HTMLInputElement>("[data-help-search]")!;
    const type = (v: string) => fireEvent.input(field, { target: { value: v } });
    const sections = () => [...document.querySelectorAll<HTMLDetailsElement>("details.rb-help-group")];
    const shown = () => sections().filter((d) => !d.hidden);
    return { field, type, sections, shown };
  };
  it("chaque section est repliée, son titre dans un summary", () => {
    const { sections } = open();
    expect(sections().length).toBeGreaterThan(10);
    for (const d of sections()) {
      expect(d.open, d.dataset["group"]).toBe(false);
      expect(d.querySelector("summary h3")!.textContent).toBeTruthy();
    }
  });
  it("chercher ouvre les sections qui répondent et ne garde que leurs lignes ; effacer replie tout", () => {
    const { type, sections, shown } = open();
    type("DUPLIQUER");
    expect(shown().length).toBeGreaterThan(0);
    expect(shown().every((d) => d.open)).toBe(true);
    expect(shown().length).toBeLessThan(sections().length);
    const rows = shown().flatMap((d) => [...d.querySelectorAll("li")]);
    expect(rows.length).toBeGreaterThan(0);
    for (const li of rows) expect(li.textContent!.toLowerCase()).toContain("dupliquer");
    type("");
    expect(shown()).toHaveLength(sections().length);
    expect(sections().some((d) => d.open)).toBe(false);
  });
  it("le titre d'une section répond aussi, sans accents ; « stylo » et « crayon » trouvent le Stylo", () => {
    const { type, shown } = open();
    type("activites");
    const act = shown().find((d) => d.dataset["group"] === "Activités")!;
    expect(act.querySelectorAll("li")).toHaveLength(ACTIVITY_GESTURES.length);
    for (const mot of ["stylo", "crayon"]) {
      type(mot);
      expect(document.querySelector("[data-shortcut-id='tool-pen']")).not.toBeNull();
    }
    type("enregistrer en vidéo");
    expect(document.querySelector("[data-group='Filmer le tableau']")).not.toBeNull();
  });
  it("une recherche repart du haut du panneau", () => {
    const { container } = render(() => <div><HelpPanel close={() => undefined} /></div>);
    const scroller = container.firstElementChild as HTMLElement;
    scroller.scrollTop = 300;
    fireEvent.input(container.querySelector("[data-help-search]")!, { target: { value: "page" } });
    expect(scroller.scrollTop).toBe(0);
  });
  it("rien trouvé : une phrase le dit ; Échap vide le champ sans fermer", () => {
    const { field, type, shown } = open();
    type("xylophone");
    expect(shown()).toHaveLength(0);
    expect(document.querySelector("[data-help-none]")!.textContent).toBe("Rien ne correspond dans l'aide.");
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    field.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(field.value).toBe("");
  });
  it("aucune barre horizontale : chaque ligne s'empile et les touches passent à la ligne", () => {
    const css = readFileSync(join(__dirname, "rb.css"), "utf8");
    const rule = (sel: string) => new RegExp(`\\n${sel} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
    expect(rule("\\.rb-help-group li")).toMatch(/grid-template-columns: minmax\(0, 1fr\)/);
    expect(rule("\\.rb-help-group kbd")).not.toMatch(/nowrap/);
    expect(rule("\\.rb-help-group kbd")).toMatch(/overflow-wrap: anywhere/);
    expect(rule("\\.rb-help-group summary")).toMatch(/min-height: var\(--rb-btn-s\)/);
  });
});
