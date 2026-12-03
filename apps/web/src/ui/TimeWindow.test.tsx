// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTimeSession } from "../app/time-session";
import type { TimeTab } from "../time/time-tab";
import type { WindowRect } from "./tool-window";
import { dialPx, digitsPx, REFRESH_MS, TIME_WINDOW_MIN, TimeWindow } from "./TimeWindow";

/** Touches arrivées jusqu'à `window` (moteur, raccourcis de l'App) pendant le test. */
let seen: string[] = [];
const spy = (e: KeyboardEvent): void => void seen.push(e.key);
beforeEach(() => {
  seen = [];
  window.addEventListener("keydown", spy);
});
afterEach(() => {
  window.removeEventListener("keydown", spy);
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

function setup(tab: TimeTab = "timer", rank?: number) {
  vi.useFakeTimers();
  let t = 0;
  const chime = { unlock: vi.fn(), play: vi.fn() };
  const nextPage = vi.fn();
  const session = createTimeSession({
    now: () => t,
    wallClock: () => new Date(2026, 10, 30, 15, 25, 10),
    schedule: (ms, fn) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    },
    chime: () => chime,
    nextPage,
    random: () => 0.5,
  });
  const stages = document.createElement("main");
  stages.className = "rb-stages";
  document.body.append(stages);
  const [rect, setRect] = createSignal<WindowRect>({ x: 100, y: 80, w: 416, h: 560 });
  session.open(tab);
  render(() => (
    <TimeWindow id={1} close={() => session.close()} session={session} stages={stages} rect={rect} limits={() => ({ min: TIME_WINDOW_MIN, area: { w: 1280, h: 800 } })} home={() => ({ x: 848, y: 88, w: 416, h: 560 })} place={setRect} {...(rank === undefined ? {} : { rank })} />
  ));
  const root = document.querySelector<HTMLElement>("[data-time-window]")!;
  const q = <T extends Element = HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const clickOn = (s: string): void => void q(s).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const key = (k: string, init: KeyboardEventInit = {}, target: Element = root): KeyboardEvent => {
    const ev = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(ev);
    return ev;
  };
  const advance = (ms: number): void => {
    t += ms;
    vi.advanceTimersByTime(ms);
  };
  /** L'horloge seule avance (onglet en arrière-plan, minuteurs retardés) : aucun minuteur ne se déclenche. */
  const jump = (ms: number): void => {
    t += ms;
  };
  const digits = (): string => q("[data-time-digits]").textContent ?? "";
  root.focus();
  return { session, chime, nextPage, stages, root, q, clickOn, key, advance, jump, digits, seen, setRect };
}

describe("TimeWindow (OH14, DA-6)", () => {
  it("OJ7 : titre visible « Minuteur 2 » quand le rang est donné (suit l'onglet), aucun titre sans rang", () => {
    const { root, q, clickOn } = setup("timer", 2);
    const t = () => root.querySelector("[data-window-title]");
    expect(t()?.textContent).toBe("Minuteur 2");
    expect(t()?.getAttribute("aria-hidden")).toBe("true");
    clickOn('[data-time-tab="stopwatch"]');
    expect(t()?.textContent).toBe("Chronomètre 2");
    expect(q("[data-window-drag]")).toBeTruthy();
    cleanup();
    const one = setup("timer");
    expect(one.root.querySelector("[data-window-title]")).toBeNull();
  });
  it("trois onglets Minuteur, Chronomètre, Horloge (data-time-tabs, jamais data-tab) ; 05:00 ; nommée", () => {
    const { root, q } = setup();
    expect([...root.querySelectorAll("[role='tab']")].map((b) => b.textContent)).toEqual(["Minuteur", "Chronomètre", "Horloge"]);
    expect(q("[role='tablist']").hasAttribute("data-time-tabs")).toBe(true);
    expect(root.querySelectorAll("[data-tab]")).toHaveLength(0);
    expect(root.getAttribute("aria-label")).toBe("Minuteur, chronomètre et horloge");
    expect(q("[data-time-digits]").textContent).toBe("05:00");
  });
  it("S1 : « 3 min », « + », « − » deux fois : 02:00 ; « Démarrer », 1,5 s : 01:59", () => {
    const { clickOn, advance, digits, q } = setup();
    clickOn('[data-time-preset="3"]');
    expect(digits()).toBe("03:00");
    clickOn('[data-time-step="1"]');
    expect(digits()).toBe("04:00");
    clickOn('[data-time-step="-1"]');
    clickOn('[data-time-step="-1"]');
    expect(digits()).toBe("02:00");
    clickOn("[data-time-go]");
    expect(q("[data-time-go]").textContent).toContain("Pause");
    expect(q<HTMLButtonElement>('[data-time-preset="3"]').disabled).toBe(true);
    advance(1500);
    expect(digits()).toBe("01:59");
  });
  it("S2 : fenêtre choisie : 1, Entrée, Espace, R ; aucune touche ne remonte à window", () => {
    const { key, advance, digits, q, seen } = setup();
    key("1");
    expect(digits()).toBe("01:00");
    key("Enter");
    advance(2000);
    expect(digits()).toBe("00:58");
    key(" ");
    advance(2000);
    expect(digits()).toBe("00:58");
    expect(q("[data-time-go]").textContent).toContain("Reprendre");
    key(" ");
    advance(1000);
    expect(digits()).toBe("00:57");
    key("r");
    expect(digits()).toBe("01:00");
    expect(q("[data-time-go]").textContent).toContain("Démarrer");
    expect(seen).toEqual([]);
  });
  it("touche tenue : Espace répété ne bascule pas (une action par appui)", () => {
    const { key, q } = setup();
    key(" ");
    expect(q("[data-time-go]").textContent).toContain("Pause");
    // Vérifié après chaque répétition : deux bascules de suite reviendraient à « Pause » et cacheraient la faute.
    key(" ", { repeat: true });
    expect(q("[data-time-go]").textContent).toContain("Pause");
    key(" ", { repeat: true });
    expect(q("[data-time-go]").textContent).toContain("Pause");
  });
  it("touches de la page (focus sur la scène) : la fenêtre ne les lit pas, elles vont à la page (DA-4, G7)", () => {
    const { key, digits, q, stages, seen } = setup();
    stages.tabIndex = -1;
    stages.focus();
    key("1", {}, stages);
    key("Enter", {}, stages);
    key(" ", {}, stages);
    expect(digits()).toBe("05:00");
    expect(q("[data-time-go]").textContent).toContain("Démarrer");
    expect(seen).toEqual(["1", "Enter", " "]);
  });
  it("Tab, Pg suiv, Ctrl+Z, ? et F5 remontent à la page", () => {
    const { key, seen } = setup();
    key("Tab");
    key("PageDown");
    key("z", { ctrlKey: true });
    key("?", { shiftKey: true });
    key("F5");
    expect(seen).toEqual(["Tab", "PageDown", "z", "?", "F5"]);
  });
  it("Échap : la main à la page ; la fenêtre reste, le temps continue (#14)", () => {
    const { key, advance, digits, stages, seen, root } = setup();
    key("Enter");
    key("Escape");
    expect(document.activeElement).toBe(stages);
    expect(root.isConnected).toBe(true);
    advance(3000);
    expect(digits()).toBe("04:57");
    expect(seen).toEqual([]);
  });
  it("sur un bouton choisi au clavier, Espace lui reste (action du bouton), arrêté quand même", () => {
    const { key, q, seen } = setup();
    const reset = q<HTMLButtonElement>("[data-time-reset]");
    reset.focus();
    const ev = key(" ", {}, reset);
    expect(ev.defaultPrevented).toBe(false);
    expect(seen).toEqual([]);
    expect(q("[data-time-go]").textContent).toContain("Démarrer");
  });
  it("l'affichage relit l'horloge : 10 s d'horloge passées, un seul rafraîchissement montre 04:50 (G3, aucun tic compté)", () => {
    const { clickOn, jump, digits } = setup();
    clickOn("[data-time-go]");
    jump(10_000);
    vi.advanceTimersByTime(REFRESH_MS);
    expect(digits()).toBe("04:50");
  });
  it("fin : 00:00, « Temps écoulé » annoncé, data-blink=1, retour sur l'onglet Minuteur ; un toucher arrête le clignotement (#25, #27)", () => {
    const { clickOn, advance, digits, q, root, chime } = setup();
    clickOn('[data-time-preset="1"]');
    clickOn("[data-time-go]");
    clickOn('[data-time-tab="clock"]');
    advance(60_000);
    expect(q('[data-time-tab="timer"]').getAttribute("aria-selected")).toBe("true");
    expect(digits()).toBe("00:00");
    expect(q("[data-time-digits]").getAttribute("data-ended")).toBe("1");
    expect(q("[role='status']").textContent).toBe("Temps écoulé");
    expect(root.getAttribute("data-blink")).toBe("1");
    expect(chime.play).toHaveBeenCalledTimes(1);
    q("[data-time-digits]").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, button: 0 }));
    expect(root.getAttribute("data-blink")).toBe("0");
  });
  it("clignotement : 30 s au plus", () => {
    const { clickOn, advance, root } = setup();
    clickOn('[data-time-preset="1"]');
    clickOn("[data-time-go]");
    advance(60_000);
    expect(root.getAttribute("data-blink")).toBe("1");
    advance(30_000);
    expect(root.getAttribute("data-blink")).toBe("0");
  });
  it("l'onglet Minuteur porte le reste quand un autre est montré (S3)", () => {
    const { clickOn, advance, q } = setup();
    clickOn("[data-time-go]");
    advance(28_000);
    clickOn('[data-time-tab="stopwatch"]');
    expect(q('[data-time-tab="timer"]').textContent).toBe("Minuteur 04:32");
  });
  it("chronomètre : Démarrer, 1,2 s, Tour, 0,5 s, Tour : la plus récente en haut ; Pause figée ; Remettre à zéro : 00:00,0 (S3)", () => {
    const { clickOn, advance, digits, q, root } = setup("stopwatch");
    expect(digits()).toBe("00:00,0");
    expect(q<HTMLButtonElement>("[data-watch-lap]").disabled).toBe(true);
    clickOn("[data-watch-go]");
    advance(1200);
    clickOn("[data-watch-lap]");
    advance(500);
    clickOn("[data-watch-lap]");
    expect([...root.querySelectorAll("[data-time-laps] li")].map((li) => li.textContent)).toEqual(["Tour 2 · 00:00,5 · total 00:01,7", "Tour 1 · 00:01,2 · total 00:01,2"]);
    clickOn("[data-watch-go]");
    const frozen = digits();
    advance(1000);
    expect(digits()).toBe(frozen);
    clickOn("[data-watch-reset]");
    expect(digits()).toBe("00:00,0");
    expect(root.querySelectorAll("[data-time-laps] li")).toHaveLength(0);
  });
  it("chronomètre au clavier : Espace, T, T, Espace, R", () => {
    const { key, advance, digits, root } = setup("stopwatch");
    key(" ");
    advance(1000);
    key("t");
    advance(500);
    key("t");
    key(" ");
    expect(root.querySelectorAll("[data-time-laps] li")).toHaveLength(2);
    expect(digits()).toBe("00:01,5");
    key("r");
    expect(digits()).toBe("00:00,0");
  });
  it("horloge : aiguilles et secondes ; Chiffres : 15:25 ; Exercice et Les deux : 3:25, → 3:30, ← ← 3:20, H : une autre heure (S4)", () => {
    const { clickOn, key, q, root } = setup("clock");
    expect(q("[data-time-dial]").getAttribute("aria-label")).toBe("Il est 15 h 25");
    expect(root.querySelector('[data-hand="second"]')).not.toBeNull();
    clickOn('[data-edit="time-look"] [data-choice="digits"]');
    expect(root.querySelector("[data-time-dial]")).toBeNull();
    expect(q("[data-time-clock-digits]").textContent).toBe("15:25");
    clickOn('[data-edit="time-look"] [data-choice="both"]');
    clickOn('[data-edit="time-mode"] [data-choice="exercise"]');
    const text = (): string => q("[data-time-clock-digits]").textContent ?? "";
    expect(text()).toBe("3:25");
    expect(q("[data-time-clock-digits]").getAttribute("aria-live")).toBe("polite");
    expect(root.querySelector('[data-hand="second"]')).toBeNull();
    key("ArrowRight");
    expect(text()).toBe("3:30");
    key("ArrowLeft");
    key("ArrowLeft");
    expect(text()).toBe("3:20");
    key("h");
    expect(text()).not.toBe("3:20");
    expect(Number(text().split(":")[1]) % 5).toBe(0);
  });
  it("flèche sur un segment : l'aspect change (le segment garde sa touche), la page ne la reçoit pas", () => {
    const { key, q, seen } = setup("clock");
    const seg = q<HTMLElement>('[data-edit="time-look"] [data-choice="hands"]');
    seg.focus();
    key("ArrowRight", {}, seg);
    expect(q('[data-edit="time-look"] [data-choice="digits"]').getAttribute("aria-checked")).toBe("true");
    expect(seen).toEqual([]);
  });
  it("aiguille des minutes tirée du 12 au 3 : 3:15 (S4)", () => {
    const { clickOn, q } = setup("clock");
    clickOn('[data-edit="time-look"] [data-choice="both"]');
    clickOn('[data-edit="time-mode"] [data-choice="exercise"]');
    const dial = q<SVGSVGElement>("[data-time-dial]");
    dial.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    const p = (type: string, x: number, y: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 3, pointerType: "touch", bubbles: true, button: 0, buttons: 1 });
    dial.dispatchEvent(p("pointerdown", 100, 10));
    for (const [x, y] of [[145, 22], [178, 55], [190, 100]] as const) dial.dispatchEvent(p("pointermove", x, y));
    dial.dispatchEvent(p("pointerup", 190, 100));
    expect(q("[data-time-clock-digits]").textContent).toBe("3:15");
  });
  it("cases : Son et Clignoter cochés, Passer à la page suivante décoché ; un toucher ne leur donne pas le focus (#23)", () => {
    const { q, session } = setup();
    const boxes = ["sound", "blink", "nextPage"].map((id) => q<HTMLInputElement>(`[data-time-end="${id}"]`));
    expect(boxes.map((b) => b.checked)).toEqual([true, true, false]);
    expect(boxes.map((b) => b.closest("label")!.textContent)).toEqual(["Son", "Clignoter", "Passer à la page suivante"]);
    boxes[2]!.click();
    expect(session.ends().nextPage).toBe(true);
    const ev = new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 });
    boxes[0]!.closest("label")!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
  it("Fermer : remet à zéro et rend la main à la page (#7)", () => {
    const { clickOn, session, stages } = setup();
    clickOn("[data-time-go]");
    clickOn("[data-window-close]");
    expect(session.tab()).toBeNull();
    expect(session.countdown().phase).toBe("ready");
    expect(document.activeElement).toBe(stages);
  });
  it("le temps occupe la place libre : 48 à 400 points, il grandit avec la fenêtre (#33)", () => {
    expect(digitsPx(416, 560, 5)).toBe(90);
    expect(digitsPx(536, 680, 5)).toBe(130);
    expect(digitsPx(100, 100, 5)).toBe(48);
    expect(digitsPx(5000, 5000, 5)).toBe(400);
    // T8 : 32 points de hauteur réservés au coin d'agrandissement (230 − 32, 140 − 32 borné à 120).
    expect(dialPx(416, 560, false)).toBe(198);
    expect(dialPx(416, 560, true)).toBe(120);
    expect(dialPx(100, 100, true)).toBe(120);
    const { q, setRect } = setup();
    const before = parseFloat(q<HTMLElement>("[data-time-digits]").style.fontSize);
    setRect({ x: 100, y: 80, w: 536, h: 680 });
    expect(parseFloat(q<HTMLElement>("[data-time-digits]").style.fontSize)).toBeGreaterThan(before);
  });
});

describe("OH14 T8bis : le focus reste dans la fenêtre, cadran, touche tenue", () => {
  /** Focus dans la fenêtre, sur un élément qui le prend encore (ni retiré ni grisé). */
  const inside = (root: HTMLElement): boolean => {
    const a = document.activeElement;
    return a !== null && a.isConnected && root.contains(a) && (a as HTMLButtonElement).disabled !== true;
  };
  it("fin du minuteur vue depuis le Chronomètre : le bouton focalisé disparaît, le focus revient dans la fenêtre ; R ne remonte pas à la page", () => {
    const { root, q, key, advance, clickOn } = setup();
    key("1");
    key("Enter");
    clickOn('[data-time-tab="stopwatch"]');
    q<HTMLButtonElement>("[data-watch-go]").focus();
    expect(document.activeElement?.hasAttribute("data-watch-go")).toBe(true);
    advance(60_000);
    expect(root.querySelector("[data-watch-go]")).toBeNull();
    expect(inside(root)).toBe(true);
    seen.length = 0;
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "r", bubbles: true, cancelable: true }));
    expect(seen).toEqual([]);
  });
  it("« − » focalisé qui devient grisé sous 1 min : le focus revient sur la fenêtre", () => {
    const { root, q, key } = setup();
    key("2");
    const minus = q<HTMLButtonElement>('[data-time-step="-1"]');
    minus.focus();
    minus.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(minus.disabled).toBe(true);
    expect(inside(root)).toBe(true);
  });
  it("« Tour » focalisé qui devient grisé après R : le focus revient sur la fenêtre", () => {
    const { root, q, key } = setup("stopwatch");
    key(" ");
    const lap = q<HTMLButtonElement>("[data-watch-lap]");
    expect(lap.disabled).toBe(false);
    lap.focus();
    key("r", {}, lap);
    expect(lap.disabled).toBe(true);
    expect(inside(root)).toBe(true);
  });
  it("cadran en « Heure actuelle » : un toucher choisit la fenêtre, sans passer en Exercice ni changer l'heure", () => {
    const { root, q, session, stages } = setup("clock");
    stages.tabIndex = -1;
    stages.focus();
    const dial = q<SVGSVGElement>("[data-time-dial]");
    dial.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    const p = (type: string, x: number, y: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 3, pointerType: "touch", bubbles: true, button: 0, buttons: 1 });
    dial.dispatchEvent(p("pointerdown", 100, 10));
    for (const [x, y] of [[145, 22], [178, 55], [190, 100]] as const) dial.dispatchEvent(p("pointermove", x, y));
    dial.dispatchEvent(p("pointerup", 190, 100));
    expect(session.clock().exercise).toBe(false);
    expect(q("[data-time-dial]").getAttribute("aria-label")).toBe("Il est 15 h 25");
    expect(document.activeElement).toBe(root);
  });
  it("chiffre tenu : une seule action par appui (la durée n'alterne pas)", () => {
    const { key, digits } = setup();
    key("1");
    key("1", { repeat: true });
    expect(digits()).toBe("01:00");
  });
});
