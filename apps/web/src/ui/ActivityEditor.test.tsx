// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newActivity, withRows, type Activity } from "../activities/activity-file";
import { CARTES, QUIZ, VRAI_FAUX, type Catalog } from "../activities/catalog";
import { MSG_IMAGE_TOO_BIG, MSG_NO_ROW } from "../activities/activity-edit";
import { MSG_TOO_LONG_FOR_TYPE } from "../activities/change-type";
import type { BlocBridgeOptions } from "../web/bloc-bridge";
import type { CodeBlock } from "../web/web-file";

const made: { opts: BlocBridgeOptions; frame: HTMLIFrameElement; dispose: ReturnType<typeof vi.fn>; sendSettings: ReturnType<typeof vi.fn> }[] = [];
vi.mock("../web/bloc-bridge", () => ({
  createBlocBridge: (frame: HTMLIFrameElement, opts: BlocBridgeOptions) => {
    const dispose = vi.fn();
    const sendSettings = vi.fn();
    made.push({ opts, frame, dispose, sendSettings });
    return { state: "envoye", sendSettings, giveHand: () => undefined, setFull: () => undefined, dispose };
  },
}));
const { ActivityEditor, ACTIVITY_PREVIEW_DELAY_MS, MSG_LEAVE } = await import("./ActivityEditor");

const HOST = "https://app.test/bloc-hote.html";
const LOT0: Catalog = Object.freeze({ models: Object.freeze([QUIZ, VRAI_FAUX, CARTES]), upgrades: Object.freeze({}) });
const ROW = { question: "2 + 2 ?", bonne: "4", mauvaise1: "5" };
const quiz = (rows: Record<string, string>[] = [ROW]): Activity => withRows(newActivity("quiz", LOT0), rows);
const blockOf = (a: Activity): CodeBlock => ({ v: 1, type: "code", html: `<p>${a.modele}</p>`, css: "", js: "1", settings: a.settings });

beforeEach(() => {
  made.length = 0;
  const hd = (window as unknown as { happyDOM?: { settings: { disableIframePageLoading: boolean } } }).happyDOM;
  if (hd !== undefined) hd.settings.disableIframePageLoading = true;
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

function mount(o: { initial?: Activity | null; copyAsCode?: boolean; recode?: (f: Blob) => Promise<string>; pickFile?: () => Promise<Blob | null> } = {}) {
  const place = vi.fn(), save = vi.fn(), close = vi.fn(), copy = vi.fn();
  const r = render(() => (
    <ActivityEditor
      initial={o.initial === undefined ? null : o.initial}
      blocHostUrl={HOST}
      blockOf={blockOf}
      catalog={LOT0}
      place={place}
      save={save}
      close={close}
      copyAsCode={o.copyAsCode ? copy : undefined}
      recode={o.recode}
      pickFile={o.pickFile}
    />
  ));
  const q = <T extends Element = HTMLElement>(s: string): T => r.container.querySelector<T>(s)!;
  const qa = (s: string): HTMLElement[] => [...r.container.querySelectorAll<HTMLElement>(s)];
  const cell = (row: number, name: string): HTMLInputElement => qa("tr[data-act-row]")[row]!.querySelector<HTMLInputElement>(`[data-act-cell="${name}"]`)!;
  const type = (el: HTMLInputElement, v: string): void => { el.value = v; fireEvent.input(el); };
  const key = (el: Element, k: string, init: KeyboardEventInit = {}): void => { fireEvent.keyDown(el, { key: k, ...init }); };
  return { ...r, place, save, close, copy, q, qa, cell, type, key };
}

describe("ActivityEditor : Choisir", () => {
  it("une grande carte par type du catalogue, dans une feuille de dialogue", () => {
    const m = mount();
    expect(m.q("[data-activity-editor]").getAttribute("role")).toBe("dialog");
    expect(m.qa("[data-activity-type]").map((e) => e.dataset.activityType)).toEqual(["quiz", "vrai-faux", "cartes"]);
    expect(m.q('[data-activity-type="quiz"]').textContent).toContain(QUIZ.sentence);
    expect(m.qa("tr[data-act-row]")).toHaveLength(0);
  });
  it("flèches : le focus passe d'une carte à l'autre, sans sortir de la liste", () => {
    const m = mount();
    const [a, b, c] = m.qa("[data-activity-type]") as [HTMLElement, HTMLElement, HTMLElement];
    a.focus();
    m.key(a, "ArrowRight");
    expect(document.activeElement).toBe(b);
    m.key(b, "ArrowDown");
    expect(document.activeElement).toBe(c);
    m.key(c, "ArrowRight");
    expect(document.activeElement).toBe(c);
    m.key(c, "ArrowLeft");
    expect(document.activeElement).toBe(b);
  });
  it("un toucher sur un type ouvre Remplir avec la consigne du type", () => {
    const m = mount();
    fireEvent.click(m.q('[data-activity-type="cartes"]'));
    expect(m.qa("[data-activity-type]")).toHaveLength(0);
    expect(m.q<HTMLInputElement>('[data-act="consigne"]').value).toBe(CARTES.consigne);
    expect(m.qa("tr[data-act-row]").length).toBeGreaterThan(0);
  });
});

describe("ActivityEditor : Remplir", () => {
  it("« Ajouter une ligne » ajoute une ligne jusqu'à 12, puis se désactive", () => {
    const m = mount({ initial: quiz() });
    for (let i = 0; i < 20; i++) fireEvent.click(m.q('[data-act="add-row"]'));
    expect(m.qa("tr[data-act-row]")).toHaveLength(12);
    expect(m.q<HTMLButtonElement>('[data-act="add-row"]').disabled).toBe(true);
  });
  it("Entrée sur la dernière case ajoute une ligne et y met le curseur", () => {
    const m = mount({ initial: quiz() });
    const last = m.qa("tr[data-act-row]")[0]!.querySelectorAll("[data-act-cell]");
    const lastCell = last[last.length - 1] as HTMLElement;
    lastCell.focus();
    m.key(lastCell, "Enter");
    expect(m.qa("tr[data-act-row]")).toHaveLength(2);
    expect(document.activeElement).toBe(m.qa("tr[data-act-row]")[1]!.querySelector("[data-act-cell]"));
  });
  it("Entrée sur une case du milieu passe à la suivante sans rien ajouter", () => {
    const m = mount({ initial: quiz() });
    const cells = m.qa("tr[data-act-row]")[0]!.querySelectorAll<HTMLElement>("[data-act-cell]");
    cells[0]!.focus();
    m.key(cells[0]!, "Enter");
    expect(document.activeElement).toBe(cells[1]);
    expect(m.qa("tr[data-act-row]")).toHaveLength(1);
  });
  it("collage depuis un tableur : 12 lignes prises et l'avis des 3 autres", () => {
    const m = mount({ initial: quiz([]) });
    const text = Array.from({ length: 15 }, (_, i) => `Q${i}\tB${i}\tM${i}`).join("\n") + "\n";
    const ev = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(ev, "clipboardData", { value: { getData: () => text } });
    m.cell(0, "question").dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(m.qa("tr[data-act-row]")).toHaveLength(12);
    expect(m.cell(11, "question").value).toBe("Q11");
    expect(m.q('[data-act="message"]').textContent).toContain("3 lignes de plus n'ont pas été prises : 12 au plus");
  });
  it("collage d'un simple mot : le collage normal de la case n'est pas empêché", () => {
    const m = mount({ initial: quiz() });
    const ev = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(ev, "clipboardData", { value: { getData: () => "un mot" } });
    m.cell(0, "question").dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
  it("« Plus de réglages » est replié et porte vérifier, mélanger, son", () => {
    const m = mount({ initial: quiz() });
    const more = m.q<HTMLDetailsElement>('details[data-act="more"]');
    expect(more.open).toBe(false);
    expect(m.qa('[data-act="verifier"]')).toHaveLength(2);
    fireEvent.click(m.qa('[data-act="verifier"]')[1]!);
    fireEvent.click(m.q('[data-act="melanger"]'));
    fireEvent.click(m.q('[data-act="son"]'));
    fireEvent.click(m.q('[data-act="save"]'));
    const a = m.save.mock.calls[0]![0] as Activity;
    const v = (n: string) => a.settings.find((s) => s.name === n)!.value;
    expect([v("verifier"), v("melanger"), v("son")]).toEqual(["au-bouton", 0, 0]);
  });
  it("image trop lourde : MSG_IMAGE_TOO_BIG et la case reste vide", async () => {
    const recode = vi.fn(async () => "data:image/png;base64," + "A".repeat(100_000));
    const pickFile = vi.fn(async () => new Blob(["x"]));
    const m = mount({ initial: quiz(), recode, pickFile });
    fireEvent.click(m.qa('[data-act="pick-image"]')[0]!);
    await vi.waitFor(() => expect(m.q('[data-act="message"]').textContent).toContain(MSG_IMAGE_TOO_BIG));
    fireEvent.click(m.q('[data-act="save"]'));
    expect(JSON.stringify(m.save.mock.calls[0]![0])).not.toContain("AAAAAAAAAA");
  });
  it("changer de type : Quiz propose les cartes et garde la ligne", () => {
    const m = mount({ initial: quiz() });
    fireEvent.click(m.q('[data-act="change-type"][data-to="cartes"]'));
    expect(m.q<HTMLInputElement>('[data-act="consigne"]').value).toBe(CARTES.consigne);
    expect(m.cell(0, "recto").value).toBe("2 + 2 ?");
    expect(m.qa('[data-act="change-type"][data-to="quiz"]')).toHaveLength(1);
  });
  it("changer de type : un texte trop long pour le type cible, rien ne change et une phrase le dit", () => {
    const m = mount({ initial: quiz([{ question: "q".repeat(150), bonne: "b", mauvaise1: "m" }]) });
    fireEvent.click(m.q('[data-act="change-type"][data-to="cartes"]'));
    expect(m.q('[data-act="message"]').textContent).toContain("Certains textes sont trop longs pour ce type d'activité.");
    expect(MSG_TOO_LONG_FOR_TYPE).toBe("Certains textes sont trop longs pour ce type d'activité.");
    expect(m.q<HTMLInputElement>('[data-act="consigne"]').value).toBe(QUIZ.consigne);
    expect(m.cell(0, "question").value).toBe("q".repeat(150));
  });
});

describe("ActivityEditor : Essayer", () => {
  it("aperçu : page hôte en src, jamais srcdoc, seul allow-scripts", () => {
    mount({ initial: quiz() });
    expect(made).toHaveLength(1);
    const f = made[0]!.frame;
    expect(f.classList.contains("rb-activity-preview")).toBe(true);
    expect(f.getAttribute("src")).toBe(HOST);
    expect(f.hasAttribute("srcdoc")).toBe(false);
    expect(f.getAttribute("sandbox")).toBe("allow-scripts");
    expect(made[0]!.opts.active).toBe(true);
    expect(made[0]!.opts.block.html).toBe("<p>quiz</p>");
  });
  it("sans ligne jouable : pas d'aperçu, une phrase d'aide", () => {
    const m = mount({ initial: quiz([]) });
    expect(made).toHaveLength(0);
    expect(m.container.querySelector("iframe")).toBeNull();
    expect(m.q(".rb-activity-empty").textContent).toBe(MSG_NO_ROW);
  });
  it("les réglages seuls partent à l'aperçu 400 ms après la dernière frappe, sans le recréer", () => {
    vi.useFakeTimers();
    const m = mount({ initial: quiz() });
    expect(ACTIVITY_PREVIEW_DELAY_MS).toBe(400);
    m.type(m.cell(0, "question"), "3 + 3 ?");
    vi.advanceTimersByTime(399);
    expect(made[0]!.sendSettings).not.toHaveBeenCalled();
    m.type(m.cell(0, "question"), "3 + 4 ?");
    vi.advanceTimersByTime(399);
    expect(made[0]!.sendSettings).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(made[0]!.sendSettings).toHaveBeenCalledTimes(1);
    expect(made).toHaveLength(1);
  });
  it("le cadre est retiré à la fermeture de la feuille", () => {
    const m = mount({ initial: quiz() });
    m.unmount();
    expect(made[0]!.dispose).toHaveBeenCalled();
  });
});

describe("ActivityEditor : Poser", () => {
  it("Poser appelle place une fois, avec l'activité", () => {
    const m = mount();
    fireEvent.click(m.q('[data-activity-type="quiz"]'));
    m.type(m.cell(0, "question"), "Capitale ?");
    m.type(m.cell(0, "bonne"), "Paris");
    m.type(m.cell(0, "mauvaise1"), "Rome");
    expect(m.qa('[data-act="save"]')).toHaveLength(0);
    fireEvent.click(m.q('[data-act="place"]'));
    expect(m.place).toHaveBeenCalledTimes(1);
    expect((m.place.mock.calls[0]![0] as Activity).modele).toBe("quiz");
    expect(m.save).not.toHaveBeenCalled();
  });
  it("Ctrl+Entrée pose, une seule fois", () => {
    const m = mount({ initial: null });
    fireEvent.click(m.q('[data-activity-type="quiz"]'));
    m.type(m.cell(0, "question"), "q");
    m.type(m.cell(0, "bonne"), "b");
    m.type(m.cell(0, "mauvaise1"), "m");
    m.key(m.cell(0, "question"), "Enter", { ctrlKey: true });
    expect(m.place).toHaveBeenCalledTimes(1);
    expect(m.qa("tr[data-act-row]")).toHaveLength(1); // Ctrl+Entrée n'ajoute pas de ligne
  });
  it("aucune ligne jouable : MSG_NO_ROW, rien n'est posé", () => {
    const m = mount();
    fireEvent.click(m.q('[data-activity-type="quiz"]'));
    fireEvent.click(m.q('[data-act="place"]'));
    expect(m.place).not.toHaveBeenCalled();
    expect(m.q('[data-act="message"]').textContent).toContain(MSG_NO_ROW);
  });
  it("modification : Enregistrer appelle save, jamais place, et commence à Remplir", () => {
    const m = mount({ initial: quiz() });
    expect(m.qa("[data-activity-type]")).toHaveLength(0);
    expect(m.qa('[data-act="place"]')).toHaveLength(0);
    fireEvent.click(m.q('[data-act="save"]'));
    expect(m.save).toHaveBeenCalledTimes(1);
    expect(m.place).not.toHaveBeenCalled();
  });
  it("Échap avec changements : MSG_LEAVE, puis Échap la referme sans fermer la feuille", () => {
    const m = mount({ initial: quiz() });
    m.type(m.cell(0, "question"), "autre");
    m.key(m.q("[data-activity-editor]"), "Escape");
    expect(m.close).not.toHaveBeenCalled();
    expect(m.q('[data-act="message"]').textContent).toContain(MSG_LEAVE);
    expect(MSG_LEAVE).toBe("Fermer sans garder les changements ?");
    m.key(m.q("[data-activity-editor]"), "Escape");
    expect(m.q('[data-act="message"]')?.textContent ?? "").not.toContain(MSG_LEAVE);
    expect(m.close).not.toHaveBeenCalled();
  });
  it("la question qui part ne reprend pas le focus à un champ pris entre-temps", async () => {
    const m = mount({ initial: quiz() });
    const first = m.cell(0, "question") as HTMLElement;
    const other = m.cell(0, "bonne") as HTMLElement;
    m.type(first, "autre");
    first.focus();
    m.key(m.q("[data-activity-editor]"), "Escape");
    await new Promise((r) => setTimeout(r));
    other.focus();
    m.key(m.q("[data-activity-editor]"), "Escape");
    await new Promise((r) => setTimeout(r));
    expect(document.activeElement).toBe(other);
  });
  it("Échap avec changements puis confirmation : la feuille se ferme", () => {
    const m = mount({ initial: quiz() });
    m.type(m.cell(0, "question"), "autre");
    fireEvent.click(m.q('[data-act="cancel"]'));
    fireEvent.click(m.q('[data-act="leave"]'));
    expect(m.close).toHaveBeenCalledTimes(1);
  });
  it("Échap sans changement : ferme tout de suite", () => {
    const m = mount({ initial: quiz() });
    m.key(m.q("[data-activity-editor]"), "Escape");
    expect(m.close).toHaveBeenCalledTimes(1);
  });
  it("copy-code absent sans copyAsCode, présent et appelé avec", () => {
    expect(mount({ initial: quiz() }).qa('[data-act="copy-code"]')).toHaveLength(0);
    cleanup();
    const m = mount({ initial: quiz(), copyAsCode: true });
    fireEvent.click(m.q('[data-act="copy-code"]'));
    expect(m.copy).toHaveBeenCalledTimes(1);
  });
});

describe("ActivityEditor : cibles tactiles", () => {
  it("la feuille de style fixe 48 px au moins pour chaque bouton et chaque case", () => {
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "activity.css"), "utf8");
    expect(css).toMatch(/--rb-act-target:\s*48px/);
    for (const sel of [".rb-activity-button", ".rb-activity-cell", ".rb-activity-card"]) {
      const rule = new RegExp(`${sel.replace(".", "\\.")}[^{]*\\{[^}]*min-block-size:\\s*var\\(--rb-act-target\\)`).test(css);
      expect(rule, sel).toBe(true);
    }
  });
});

describe("ActivityEditor : mise en page (T20, jugement impeccable)", () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "activity.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const regles = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: (m[1] ?? "").split(",").map((t) => t.trim()), decl: m[2] ?? "" }));
  const decl = (sel: string): string => regles.filter((r) => r.sel.includes(sel)).map((r) => r.decl).join(";");
  it("ligne : la question prend toute la largeur, les réponses dessous, la corbeille à droite de la dernière (constat 8)", () => {
    expect(decl(".rb-activity-row > .rb-activity-td:first-child")).toMatch(/grid-column:\s*1\s*\/\s*-1/);
    expect(decl(".rb-activity-row > .rb-activity-tools")).toMatch(/grid-column:\s*-2\s*\/\s*-1/);
    expect(decl(".rb-activity-tools")).toMatch(/justify-self:\s*end/);
  });
  it("l'aperçu reste en vue quand la liste défile (constat 8)", () => {
    expect(css).toMatch(/\.rb-activity-try\s*\{[^}]*position:\s*sticky/);
    expect(decl(".rb-activity-body")).toMatch(/flex:\s*none/); // un corps qui rétrécit ne laisse aucune course au collage
    expect(decl(".rb-activity-body")).not.toMatch(/min-block-size:\s*0/);
    expect(decl(".rb-activity-sheet > *")).toMatch(/flex-shrink:\s*0/); // la feuille défile, aucun bloc (bandeau de confirmation compris) ne s'écrase
  });
  it("une seule taille de champ : la consigne comme les autres cases (constat 11)", () => {
    expect(decl(".rb-activity-consigne")).not.toMatch(/font-size/);
  });
  it("deux tailles de texte seulement : 16 px (champs, boutons, textes) et 20 px (titres) (constat 11)", () => {
    const tailles = new Set([...css.matchAll(/font-size:\s*(\d+)px/g)].map((m) => m[1]));
    expect([...tailles].sort()).toEqual(["16", "20"]);
  });
  it("aucun texte d'aide d'une case ne dépasse la case : 18 caractères au plus (constat 8)", () => {
    const m = mount({ initial: quiz() });
    const longs = m.qa("[data-act-cell]").map((c) => c.getAttribute("placeholder") ?? "").filter((t) => [...t].length > 18);
    expect(longs).toEqual([]);
    expect(m.qa('[data-act-cell="mauvaise2"]')[0]?.getAttribute("aria-label")).toBe("Autre mauvaise réponse");
  });
});
