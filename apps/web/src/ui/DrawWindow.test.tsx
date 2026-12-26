// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NameList } from "../core/api";
import type { RandomSource } from "../chance/random";
import { createChanceSession } from "../chance/session";
import { takeBoard } from "./board-show";
import { ALL_DRAWN, DrawWindow } from "./DrawWindow";
import { SPIN_MS } from "./Wheel";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
const ALICE = ["Alice", "Bruno", "Chloé", "David"];

function open(initial: readonly NameList[] = [], confirm = true, reduced = true) {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const [lists, setLists] = createSignal<readonly NameList[]>(initial);
  const history: (readonly NameList[])[] = [];
  const write = vi.fn((next: readonly NameList[]) => { history.push(lists()); setLists(next); return true; });
  const undo = () => setLists(history.pop() ?? []);
  /** Comme le vrai moteur : des objets neufs à chaque changement du document, mêmes noms. */
  const touchDocument = () => setLists((ls) => ls.map((l) => ({ ...l, names: [...l.names] })));
  const session = createChanceSession();
  render(() => (
    <DrawWindow mount={mount} session={session} random={cycle(0)} reducedMotion={() => reduced} lists={lists} write={write}
      confirm={() => Promise.resolve(confirm)} close={() => undefined} />
  ));
  const q = <T extends Element>(s: string) => mount.querySelector<T>(s)!;
  const area = () => q<HTMLTextAreaElement>("[data-draw-names]");
  const type = (text: string) => {
    area().value = text;
    area().dispatchEvent(new Event("input", { bubbles: true }));
    area().dispatchEvent(new Event("change", { bubbles: true }));
  };
  const root = () => q<HTMLElement>("[data-class-window='draw']");
  const press = (key: string, target: Element = root(), mods: KeyboardEventInit = {}) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...mods }));
  return { mount, q, area, type, root, press, write, lists, undo, touchDocument, session };
}

describe("DrawWindow (O14, #7, #9, #10, #16)", () => {
  it("ouvrir sans liste : aucune écriture ; « Classe » montrée ; Tirer grisé ; focus dans la zone", () => {
    const { q, write, area } = open();
    expect(write).not.toHaveBeenCalled();
    expect(q("[data-class-window='draw']").getAttribute("aria-label")).toBe("Tirage au sort");
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(true);
    expect(document.activeElement).toBe(area());
    expect(q<HTMLInputElement>("[data-draw-unique]").checked).toBe(true);
  });
  it("taper puis quitter la zone écrit une fois la liste « Classe »", () => {
    const { type, write, lists } = open();
    type("Alice\nBruno\n\n Chloé \nDavid");
    expect(write).toHaveBeenCalledTimes(1);
    expect(lists()[0]).toMatchObject({ title: "Classe", names: ALICE });
  });
  it("frappe sans sortie : aucune écriture ; Échap dans la zone écrit et rend le focus à la fenêtre", () => {
    const { area, write, press, root } = open();
    area().value = "Alice";
    area().dispatchEvent(new Event("input", { bubbles: true }));
    expect(write).not.toHaveBeenCalled();
    press("Escape", area());
    expect(write).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(root());
  });
  it("OT36 C22 : « Tirer » et « Restants » suivent la frappe, sans quitter la zone ni écrire", () => {
    const { q, area, write } = open();
    area().value = "Alice\nBruno";
    area().dispatchEvent(new Event("input", { bubbles: true }));
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(false);
    expect(q("[data-draw-count]").textContent).toBe("2");
    expect(write).not.toHaveBeenCalled();
  });
  it("case cochée : quatre noms différents, puis « Tous les noms sont sortis » ; Recommencer rend Tirer", () => {
    const { q } = open([{ id: "a", title: "Classe", names: ALICE }]);
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      q<HTMLButtonElement>("[data-draw-go]").click();
      seen.add(q("[data-draw-result]").textContent ?? "");
    }
    expect([...seen].sort()).toEqual([...ALICE].sort());
    expect(q("[data-draw-done]").textContent).toBe(ALL_DRAWN);
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(true);
    q<HTMLButtonElement>("[data-draw-again]").click();
    expect(q<HTMLButtonElement>("[data-draw-go]").disabled).toBe(false);
  });
  it("case décochée : un nom peut ressortir, jamais « tous sortis »", () => {
    const { q } = open([{ id: "a", title: "Classe", names: ["Alice"] }]);
    q<HTMLInputElement>("[data-draw-unique]").click();
    for (let i = 0; i < 3; i++) q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-draw-result]").textContent).toBe("Alice");
    expect(mountHas(q, "[data-draw-done]")).toBe(false);
  });
  it("clavier : Entrée et Espace hors zone tirent ; Ctrl+Entrée dans la zone écrit puis tire", () => {
    const { q, press, area, write } = open([{ id: "a", title: "Classe", names: ALICE }]);
    press("Enter");
    expect(q("[data-draw-result]").textContent).not.toBe("");
    area().value = "Zoé";
    area().dispatchEvent(new Event("input", { bubbles: true }));
    press("Enter", area(), { ctrlKey: true });
    expect(write).toHaveBeenCalledTimes(1);
    expect(q("[data-draw-result]").textContent).toBe("Zoé");
  });
  it("Ctrl+V hors zone : trois noms ajoutés à la fin, une écriture", () => {
    const { root, lists, write } = open([{ id: "a", title: "Classe", names: ["Alice"] }]);
    const e = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(e, "clipboardData", { value: { getData: () => "Bruno\nChloé\nDavid" } });
    root().dispatchEvent(e);
    expect(write).toHaveBeenCalledTimes(1);
    expect(lists()[0]!.names).toEqual(ALICE);
  });
  it("annuler une liste remet les tirés à zéro", () => {
    const { q, type, undo } = open([{ id: "a", title: "Classe", names: ALICE }]);
    q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-draw-count]").textContent).toBe("3");
    type("Alice\nBruno\nChloé\nDavid\nEmma");
    undo();
    expect(q("[data-draw-count]").textContent).toBe("4");
  });
  it("collage trop long : coupé et dit, sans nom dans le message", () => {
    const { type, q, lists } = open();
    type(Array.from({ length: 205 }, (_, i) => `N${i}`).join("\n"));
    expect(lists()[0]!.names).toHaveLength(200);
    expect(q("[data-draw-cut]").textContent).not.toContain("N1");
  });
  it("plusieurs listes : choix visible dès deux ; Nouvelle liste ; Supprimer après la question", async () => {
    const { q, mount, lists } = open([{ id: "a", title: "Classe", names: ALICE }]);
    expect(mountHas(q, "[data-draw-list]")).toBe(false);
    q<HTMLButtonElement>("[data-draw-new]").click();
    expect(lists()).toHaveLength(2);
    expect(mount.querySelectorAll("[data-draw-list] option")).toHaveLength(2);
    q<HTMLButtonElement>("[data-draw-remove]").click();
    await Promise.resolve();
    await Promise.resolve();
    expect(lists()).toHaveLength(1);
  });
  it("aucun nom dans un attribut data-*", () => {
    const { q, mount } = open([{ id: "a", title: "Classe", names: ["Zoé-secret"] }]);
    q<HTMLButtonElement>("[data-draw-go]").click();
    const attrs = [...mount.querySelectorAll("*")].flatMap((el) => [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.value));
    expect(attrs.some((v) => v.includes("Zoé"))).toBe(false);
  });
  it("Roue / Liste : la roue montre les restants ; Entrée sur la fenêtre la lance, le nom sort en grand", () => {
    const { q, press } = open([{ id: "a", title: "Classe", names: ALICE }]);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-draw-view]").textContent).toBe("Liste");
    expect(q("[data-wheel]")).not.toBeNull();
    press("Enter");
    expect(ALICE).toContain(q("[data-draw-result]").textContent);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-draw-view]").textContent).toBe("Roue");
  });
});


describe("DrawWindow (relecture OH15 : clavier, saisie gardée, roue)", () => {
  const input = (area: HTMLTextAreaElement, text: string) => {
    area.value = text;
    area.dispatchEvent(new Event("input", { bubbles: true }));
  };
  it("Espace et Entrée sur un contrôle (case, bouton) restent au contrôle : rien ne remonte à la table, rien n'est empêché", () => {
    const { q, press } = open([{ id: "a", title: "Classe", names: ALICE }]);
    const seen: string[] = [];
    const table = (e: KeyboardEvent) => { seen.push(e.key); e.preventDefault(); }; // la table prend Espace (espace + glisser)
    window.addEventListener("keydown", table);
    try {
      const box = q<HTMLInputElement>("[data-draw-unique]");
      const kept = [press(" ", box), press("Enter", box), press(" ", q("[data-draw-new]"))];
      expect(seen).toEqual([]);
      expect(kept).toEqual([true, true, true]); // défaut non empêché : l'action native du contrôle suit
      expect(q("[data-draw-result]").textContent).toBe(""); // aucun tirage
      press(" ", document.body);
      expect(seen).toEqual([" "]); // fenêtre sans le focus : la table garde Espace
    } finally {
      window.removeEventListener("keydown", table);
    }
  });
  it("Ctrl+S ou Cmd+S depuis la zone : la liste tapée est écrite avant que la touche remonte ; Ctrl+C la laisse en saisie", () => {
    const { area, write, press, lists } = open();
    const seen: string[] = [];
    const table = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey) seen.push(e.key); };
    window.addEventListener("keydown", table);
    try {
      input(area(), "Alice");
      press("c", area(), { ctrlKey: true });
      expect(write).not.toHaveBeenCalled();
      press("s", area(), { ctrlKey: true });
      expect(write).toHaveBeenCalledTimes(1);
      expect(lists()[0]?.names).toEqual(["Alice"]);
      input(area(), "Alice\nBruno");
      press("s", area(), { metaKey: true });
      expect(write).toHaveBeenCalledTimes(2);
      expect(lists()[0]?.names).toEqual(["Alice", "Bruno"]);
      expect(seen).toEqual(["c", "s", "s"]); // les raccourcis remontent toujours
    } finally {
      window.removeEventListener("keydown", table);
    }
  });
  it("démontage (changement d'onglet) : la liste tapée et pas encore écrite l'est", () => {
    const { area, write, lists } = open();
    input(area(), "Alice");
    expect(write).not.toHaveBeenCalled();
    cleanup();
    expect(write).toHaveBeenCalledTimes(1);
    expect(lists()[0]?.names).toEqual(["Alice"]);
  });
  it("taper puis effacer, puis quitter la zone sans « change » : la zone suit encore le document", () => {
    const { area, write, undo } = open([{ id: "a", title: "Classe", names: ALICE }]);
    const before = area().value;
    area().focus();
    input(area(), `${before}x`);
    input(area(), before); // valeur d'avant : le navigateur n'émet pas « change » à la sortie
    area().dispatchEvent(new FocusEvent("blur"));
    expect(write).not.toHaveBeenCalled();
    undo(); // la table annule la liste
    expect(area().value).toBe("");
  });
  it("roue en cours puis la liste change (annulation) : l'animation s'arrête, aucun nom de l'autre liste n'est montré", () => {
    vi.useFakeTimers();
    try {
      const { q, type, press, root, undo } = open([], true, false);
      type("Alice\nBruno");
      type("Chloé\nDavid");
      q<HTMLButtonElement>("[data-draw-view]").click();
      press("Enter", root());
      expect(q("[data-wheel]").getAttribute("data-turning")).toBe("1");
      undo(); // Ctrl+Z de la table pendant que la roue tourne : la liste redevient « Alice, Bruno »
      vi.advanceTimersByTime(SPIN_MS + 10);
      expect(q("[data-draw-result]").textContent).toBe("");
      expect(q("[data-wheel]").getAttribute("data-turning")).toBe("0");
    } finally {
      vi.useRealTimers();
    }
  });
});

function mountHas(q: (s: string) => Element | null, s: string): boolean {
  return q(s) !== null;
}

describe("OJ7-R2 : repère de rang et place rangée", () => {
  it("rang 2 : « Tirage au sort 2 » dans la tête et pour le lecteur d'écran ; place donnée par `arrange` et retenue", () => {
    const mount = document.createElement("div");
    document.body.appendChild(mount);
    Object.defineProperty(mount, "clientWidth", { value: 1000 });
    Object.defineProperty(mount, "clientHeight", { value: 800 });
    const session = createChanceSession();
    const arrange = vi.fn((_self: HTMLElement, _box: { w: number; h: number }) => ({ x: 80, y: 70 }));
    render(() => (
      <DrawWindow mount={mount} session={session} random={cycle(0)} reducedMotion={() => true} lists={() => []} write={() => true}
        confirm={() => Promise.resolve(true)} close={() => undefined} rank={2} arrange={arrange} />
    ));
    const root = mount.querySelector<HTMLElement>("[data-class-window='draw']")!;
    expect(root.getAttribute("aria-label")).toBe("Tirage au sort 2");
    expect(root.querySelector(".rb-cw-title")!.textContent).toBe("Tirage au sort 2");
    expect(arrange.mock.calls[0]![0]).toBe(root);
    expect(session.place("draw")).toEqual({ x: 80, y: 70 });
  });
});

describe("OT88 : la roue en grand sur le tableau", () => {
  const CLASS = [{ id: "a", title: "Classe", names: ALICE }];
  const parts = (mount: HTMLElement) => ({
    board: () => mount.querySelector<HTMLElement>("[data-wheel-board]"),
    big: () => mount.querySelector("[data-wheel-board] [data-wheel]") !== null,
    small: () => mount.querySelector("[data-class-window='draw'] [data-wheel]") !== null,
  });
  const tap = (el: Element) => {
    for (const type of ["pointerdown", "pointerup"]) el.dispatchEvent(new PointerEvent(type, { clientX: 5, clientY: 5, pointerId: 1, button: 0, bubbles: true, cancelable: true }));
  };
  it("« Roue » la sort sur le tableau ; « Dans la fenêtre » la range, « Sur le tableau » la ressort ; rien n'est écrit", () => {
    const { q, mount, write } = open(CLASS);
    const on = parts(mount);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect([on.big(), on.small()]).toEqual([true, false]);
    expect(q("[data-draw-big]").textContent).toBe("Dans la fenêtre");
    q<HTMLButtonElement>("[data-draw-big]").click();
    expect([on.board(), on.small()]).toEqual([null, true]);
    expect(q("[data-draw-big]").textContent).toBe("Sur le tableau");
    q<HTMLButtonElement>("[data-draw-big]").click();
    expect([on.big(), on.small()]).toEqual([true, false]);
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(on.board()).toBeNull();
    expect(q("[data-wheel]")).toBeNull();
    expect(write).not.toHaveBeenCalled();
  });
  it("toucher à côté range la roue dans la fenêtre ; la page ne reçoit aucun toucher", () => {
    const { q, mount } = open(CLASS);
    const on = parts(mount);
    const page = vi.fn();
    for (const t of ["pointerdown", "pointermove", "pointerup", "click", "wheel", "touchstart"]) mount.addEventListener(t, page);
    q<HTMLButtonElement>("[data-draw-view]").click();
    page.mockClear();
    tap(q("[data-wheel]"));
    expect(ALICE).toContain(q("[data-draw-result]").textContent);
    expect(on.big()).toBe(true);
    const board = on.board()!;
    for (const t of ["click", "wheel", "touchstart", "pointermove"]) board.dispatchEvent(new Event(t, { bubbles: true, cancelable: true }));
    tap(board);
    expect(page).not.toHaveBeenCalled();
    expect([on.board(), on.small()]).toEqual([null, true]);
  });
  it("nom d'avant effacé pendant la rotation ; le nouveau, en grand, seulement à l'arrêt", () => {
    vi.useFakeTimers();
    try {
      const { q, press } = open(CLASS, true, false);
      q<HTMLButtonElement>("[data-draw-view]").click();
      press("Enter");
      vi.advanceTimersByTime(SPIN_MS + 200);
      const first = q("[data-draw-result]").textContent!;
      expect(q("[data-wheel-name]").textContent!.trim()).toBe(first);
      press("Enter");
      expect(q("[data-draw-result]").textContent).toBe("");
      expect(q("[data-wheel-name]")).toBeNull();
      vi.advanceTimersByTime(SPIN_MS + 200);
      expect(q("[data-draw-result]").textContent).not.toBe("");
      expect(q("[data-draw-result]").textContent).not.toBe(first);
    } finally {
      vi.useRealTimers();
    }
  });
  it("les dés arrivent pendant la rotation : la roue rentre dans la fenêtre et donne son nom tout de suite, une seule fois", () => {
    vi.useFakeTimers();
    try {
      const { q, mount, press } = open(CLASS, true, false);
      const on = parts(mount);
      q<HTMLButtonElement>("[data-draw-view]").click();
      press("Enter");
      expect(q("[data-draw-result]").textContent).toBe("");
      const dice = { leave: vi.fn(), taken: () => [] };
      takeBoard(mount, dice);
      const name = q("[data-draw-result]").textContent!;
      expect(ALICE).toContain(name);
      expect([on.board(), on.small()]).toEqual([null, true]);
      expect(q("[data-wheel]").getAttribute("data-turning")).toBe("0");
      vi.advanceTimersByTime(SPIN_MS + 200);
      expect(q("[data-draw-result]").textContent).toBe(name);
      expect(q("[data-draw-count]").textContent).toBe("3");
      q<HTMLButtonElement>("[data-draw-big]").click(); // et l'inverse : la roue fait partir les dés
      expect(dice.leave).toHaveBeenCalledTimes(1);
      expect(on.big()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it("panneau d'options déplié : il se replie si la roue y gagne, pas sinon", async () => {
    const fold = vi.fn();
    const at = (w: number) => {
      const mount = document.createElement("div");
      Object.defineProperty(mount, "clientWidth", { value: w });
      Object.defineProperty(mount, "clientHeight", { value: 600 });
      document.body.appendChild(mount);
      const wide = document.createElement("div");
      wide.dataset["options"] = "";
      wide.getBoundingClientRect = () => new DOMRect(0, 0, 300, 600);
      mount.appendChild(wide);
      const session = createChanceSession();
      session.setView("wheel");
      render(() => (
        <DrawWindow mount={mount} session={session} random={cycle(0)} reducedMotion={() => true} lists={() => CLASS} write={() => true} confirm={() => Promise.resolve(true)}
          close={() => undefined} panel={() => ({ open: { x: 0, y: 0, w: 300, h: 600 }, folded: { x: 0, y: 0, w: 56, h: 100 }, fold })} />
      ));
      return Promise.resolve().then(cleanup);
    };
    await at(1200);
    expect(fold).not.toHaveBeenCalled();
    await at(800);
    expect(fold).toHaveBeenCalledTimes(1);
  });
  it("le document bouge sans changer les noms (stylet, trait) : la roue continue, puis garde sa part et son nom", () => {
    vi.useFakeTimers();
    try {
      const { q, press, mount, touchDocument } = open(CLASS, true, false);
      q<HTMLButtonElement>("[data-draw-view]").click();
      press("Enter");
      touchDocument();
      expect(q("[data-wheel]").getAttribute("data-turning")).toBe("1");
      vi.advanceTimersByTime(SPIN_MS + 200);
      const name = q("[data-draw-result]").textContent!;
      expect(ALICE).toContain(name);
      touchDocument();
      expect(q("[data-wheel]").getAttribute("data-parts")).toBe("4");
      expect(q("[data-wheel-name]").textContent!.trim()).toBe(name);
      expect(mount.querySelectorAll("[data-part]")).toHaveLength(4);
    } finally {
      vi.useRealTimers();
    }
  });
  it("la roue ne montre que le nom qu'elle a tiré : ni celui de la vue Liste, ni celui d'une liste changée", () => {
    const { q, type, undo } = open(CLASS);
    q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-draw-result]").textContent).not.toBe("");
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-wheel-name]")).toBeNull();
    q<HTMLButtonElement>("[data-draw-view]").click();
    type("Alice\nBruno\nChloé\nDavid\nEmma");
    q<HTMLButtonElement>("[data-draw-view]").click();
    q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-wheel-name]")).not.toBeNull();
    undo();
    expect(q("[data-wheel-name]")).toBeNull();
    expect(q("[data-wheel]").getAttribute("data-parts")).toBe("4");
  });
  it("tout est sorti, « Recommencer » : la roue retrouve tous ses noms", () => {
    const { q } = open(CLASS);
    q<HTMLButtonElement>("[data-draw-view]").click();
    for (let i = 0; i < 4; i++) q<HTMLButtonElement>("[data-draw-go]").click();
    expect(q("[data-wheel]").getAttribute("data-parts")).toBe("1");
    q<HTMLButtonElement>("[data-draw-again]").click();
    expect(q("[data-wheel]").getAttribute("data-parts")).toBe("4");
    expect(q("[data-wheel-name]")).toBeNull();
  });
  it("Échap sur la grande roue la range et garde le focus sur elle : Entrée relance", () => {
    const { q, press } = open(CLASS);
    q<HTMLButtonElement>("[data-draw-view]").click();
    q<HTMLElement>("[data-wheel]").focus();
    press("Escape", q("[data-wheel]"));
    expect(q("[data-class-window='draw'] [data-wheel]")).not.toBeNull();
    expect(document.activeElement).toBe(q("[data-wheel]"));
  });
  it("au clavier, Tab va de la grande roue à sa fenêtre : la roue est juste avant elle dans la page", () => {
    const { q, mount } = open(CLASS);
    mount.appendChild(document.createElement("button")); // une barre, posée après
    q<HTMLButtonElement>("[data-draw-view]").click();
    expect(q("[data-wheel-board]").nextElementSibling).toBe(q("[data-class-window='draw']"));
  });
  it("noms déjà tirés, puis liste changée ou annulée : une part par nom de la liste", () => {
    const { q, type, undo } = open(CLASS);
    type("Alice\nBruno\nChloé\nDavid\nEmma");
    q<HTMLButtonElement>("[data-draw-view]").click();
    for (let i = 0; i < 2; i++) q<HTMLButtonElement>("[data-draw-go]").click();
    undo();
    expect(q("[data-draw-count]").textContent).toBe("4");
    expect(q("[data-wheel]").getAttribute("data-parts")).toBe("4");
  });
  it("deux listes aux mêmes noms : changer de liste pendant la rotation l'arrête, sans nom compté dans l'autre", () => {
    vi.useFakeTimers();
    try {
      const { q, press } = open([...CLASS, { id: "b", title: "Liste 2", names: ALICE }], true, false);
      q<HTMLButtonElement>("[data-draw-view]").click();
      press("Enter");
      const list = q<HTMLSelectElement>("[data-draw-list]");
      list.value = "b";
      list.dispatchEvent(new Event("change", { bubbles: true }));
      vi.advanceTimersByTime(SPIN_MS + 200);
      expect(q("[data-draw-result]").textContent).toBe("");
      expect(q("[data-draw-count]").textContent).toBe("4");
    } finally {
      vi.useRealTimers();
    }
  });
  it("vue Liste : un nom long s'écrit plus petit, sur ses lignes, au lieu d'agrandir la fenêtre", () => {
    const size = (name: string): number => {
      const { q } = open([{ id: "a", title: "Classe", names: [name] }]);
      q<HTMLButtonElement>("[data-draw-go]").click();
      expect(q("[data-draw-result]").textContent).toBe(name);
      const px = parseFloat(q<HTMLElement>("[data-draw-result]").style.fontSize);
      cleanup();
      return px;
    };
    expect(size("Léa")).toBe(64);
    expect(size("Marie-Charlotte Dupont-Lefèvre")).toBeLessThan(44);
    expect(size("Marie-Charlotte Dupont-Lefèvre")).toBeGreaterThan(28);
  });
  it("fermer la fenêtre retire la roue du tableau", () => {
    const { q, mount } = open(CLASS);
    q<HTMLButtonElement>("[data-draw-view]").click();
    cleanup();
    expect(mount.querySelector("[data-wheel-board]")).toBeNull();
  });
  it("aucun nom : « Roue » est grisé ; une liste neuve ramène la zone des noms", () => {
    const { q, area } = open();
    expect(q<HTMLButtonElement>("[data-draw-view]").disabled).toBe(true);
    const full = open(CLASS);
    full.q<HTMLButtonElement>("[data-draw-view]").click();
    full.q<HTMLButtonElement>("[data-draw-new]").click();
    expect(full.q("[data-wheel]")).toBeNull();
    expect(full.area().hidden).toBe(false);
    expect(document.activeElement).toBe(full.area());
    expect(area().hidden).toBe(false);
  });
  it("nom long écrit en entier, sans aucun nom dans un attribut", () => {
    const { q, press, mount } = open([{ id: "a", title: "Classe", names: ["Marie-Charlotte Dupont"] }]);
    q<HTMLButtonElement>("[data-draw-view]").click();
    press("Enter");
    expect(q("[data-wheel-name]").textContent!.replace(/\s+/g, " ").trim()).toBe("Marie-Charlotte Dupont");
    const attrs = [...mount.querySelectorAll("*")].flatMap((el) => [...el.attributes].map((a) => a.value));
    expect(attrs.some((v) => v.includes("Dupont"))).toBe(false);
  });
});
