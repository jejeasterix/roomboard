import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatKey } from "../app/text-editor";
import { isSymbolsKey } from "./math-symbols";
import { textKey, calculatorKey, coverKey, instrumentKey, appShortcut, arrangeKey, cellKey, gridKey, rotateKey, editAction, enterAction, isCtrlKey, isPanKey, keyAction, lineEditKey, linkedKey, navKey, nudgeKey, objectKey, orderKey, pageKey, tableKey, toolKey, toShapeKey, noteKey, photoKey, recordKey, objectMenuKey, type KeyLike, eraserModeKey } from "../engine/input/keys";
import { fileCommandOf } from "../platform/controller";
import { ACTIVITY_GESTURES, PHOTO_GESTURES, RECORD_GESTURES, WRITE_GESTURES, BAR_GESTURES, CHANCE_GESTURES, WEB_GESTURES, COVER_GESTURES, FRAME_GESTURES, INSTRUMENT_GESTURES, MATHS_GESTURES, SHORTCUTS, TIME_GESTURES, ariaShortcut, buttonShortcut, isHelpKey, macKeys, shortcutText, toolShortcut } from "./shortcuts";

/** Valeur attendue de chaque raccourci, par reconnaisseur : une ligne ajoutée à SHORTCUTS sans ligne ici fait échouer le test. */
const EXPECT: Readonly<Record<string, readonly [string, string]>> = {
  "file-new": ["file", "new"], "file-open": ["file", "open"], "file-save": ["file", "save"], "file-save-as": ["file", "saveAs"], "export-pdf": ["file", "exportPdf"], help: ["help", "?"],
  undo: ["key", "undo"], redo: ["key", "redo"], group: ["key", "group"], ungroup: ["key", "ungroup"], "select-all": ["key", "select-all"], "to-shape": ["toShape", "true"], photo: ["photo", "true"], record: ["record", "true"], "tool-sticky-note": ["note", "true"],
  duplicate: ["object", "duplicate"], delete: ["edit", "delete"], escape: ["edit", "escape"],
  front: ["order", "front"], forward: ["order", "up"], backward: ["order", "down"], back: ["order", "back"],
  copy: ["native", "c"], cut: ["native", "x"], paste: ["native", "v"], pan: ["pan", " "], bold: ["rich", "b"],
  "stroke-picker": ["object", "stroke-picker"], "fill-picker": ["object", "fill-picker"], link: ["object", "link"],
  "flip-h": ["arrange", "flip-h"], "flip-v": ["arrange", "flip-v"], "rotate-cw": ["arrange", "rotate-cw"], "rotate-ccw": ["arrange", "rotate-ccw"],
  "rotate-15-cw": ["rotate", "15"], "rotate-15-ccw": ["rotate", "-15"], "rotate-handle": ["shiftDrag", "Maj + glisser"],
  "align-left": ["arrange", "align-left"], "align-right": ["arrange", "align-right"], "align-top": ["arrange", "align-top"], "align-bottom": ["arrange", "align-bottom"],
  "align-center": ["arrange", "align-center"], "align-middle": ["arrange", "align-middle"], "distribute-h": ["arrange", "distribute-h"], "distribute-v": ["arrange", "distribute-v"],
  nudge: ["nudge", "-1,0"], pipette: ["picker", "i"],
  backgrounds: ["app", "backgrounds"], "page-prev": ["page", "prev"], "page-next": ["page", "next"], "page-number": ["page", "sidebar-pages"],
  "line-edit": ["lineEdit", "Enter"], "text-edit": ["enter", "Enter"], "linked-node": ["linked", "right"], "flow-nav": ["nav", "right"], "no-binding": ["ctrlHeld", "Control"],
  "palm-eraser": ["app", "palm-eraser"], "eraser-switch": ["eraserMode", "true"], "page-clear": ["app", "page-clear"], "object-bar": ["objectMenu", "F10"],
  "class-tools": ["app", "class-tools"], present: ["app", "present"], "tool-laser": ["tool", "laser"],
  "ephemeral-pen": ["doc", "P"], "present-next": ["doc", "→"], "present-prev": ["doc", "←"], "present-bar": ["doc", "Tab"], "present-exit": ["doc", "Échap"],
  "grid-toggle": ["grid", "grid-toggle"], grid: ["grid", "grid"], magnet: ["grid", "magnet"],
  ...Object.fromEntries(["select", "rect", "diamond", "ellipse", "arrow", "line", "pen", "text", "eraser", "hand"].flatMap((t) => [[`tool-${t}`, ["tool", t]], ...(t === "hand" ? [] : [[`tool-${t}-num`, ["tool", t]]])])),
  "tool-trace-num": ["tool", "trace"], "tool-polygon": ["tool", "polygon"], "tool-times-table": ["tool", "times-table"],
  superscript: ["script", "super"], subscript: ["script", "sub"], "math-symbols": ["symbols", "."], calculator: ["calculator", "n"],
  ruler: ["instrument", "ruler"], "set-square": ["instrument", "set-square"], protractor: ["instrument", "protractor"], compass: ["instrument", "compass"],
  curtain: ["cover", "curtain"], spotlight: ["cover", "spotlight"], magnifier: ["cover", "magnifier"], "recognize-text": ["textKey", "recognize-text"], "source-cover": ["textKey", "source-cover"],
  "cell-place": ["cell", "place"], "cell-unplace": ["cell", "unplace"], "table-fit": ["cell", "fit"], "cell-image": ["cell", "cell-image"],
  "table-fit-content": ["table", "fit-content"], "table-border-set": ["table", "border-set"], "table-border-none": ["table", "border-none"], "table-sort-asc": ["table", "sort-asc"], "table-sort-desc": ["table", "sort-desc"], "table-ha-next": ["table", "ha-next"], "table-va-next": ["table", "va-next"], "table-header": ["table", "header-toggle"], "table-shade-open": ["table", "shade-open-toggle"], "table-col-wider": ["table", "col-wider"], "table-col-narrower": ["table", "col-narrower"], "table-row-taller": ["table", "row-taller"], "table-row-shorter": ["table", "row-shorter"],
  "table-row-up": ["table", "row-up"], "table-row-down": ["table", "row-down"], "table-col-left": ["table", "col-left"], "table-col-right": ["table", "col-right"],
};
const NAMED: Readonly<Record<string, string>> = { Suppr: "Delete", "Échap": "Escape", Espace: " ", "Pg préc": "PageUp", "Pg suiv": "PageDown", "↑": "ArrowUp", "↓": "ArrowDown", "←": "ArrowLeft", "→": "ArrowRight", "Entrée": "Enter", F10: "F10" };
const ARROWS: Readonly<Record<string, string>> = { "→": "ArrowRight", "←": "ArrowLeft", "↑": "ArrowUp", "↓": "ArrowDown" };
/** Raccourci de l'outil Tableau (Alt ou Ctrl, Maj, lettre par `code`, flèche) lu comme un `KeyLike`. */
const pressTable = (keys: string): KeyLike => {
  const parts = keys.split(", ")[0]!.split("+");
  const k = parts.at(-1)!;
  const arrow = ARROWS[k];
  return { key: arrow ?? k.toLowerCase(), code: arrow ?? `Key${k.toUpperCase()}`, ctrlKey: parts.includes("Ctrl"), metaKey: false, shiftKey: parts.includes("Maj"), altKey: parts.includes("Alt"), isComposing: false, target: null };
};
const press = (keys: string): KeyLike => {
  const parts = keys.split("+");
  const k = parts.at(-1)!;
  const key = Object.hasOwn(NAMED, k) ? NAMED[k]! : k.toLowerCase();
  const code = k.length === 1 && /[a-z]/i.test(k) ? `Key${k.toUpperCase()}` : key;
  return { key, code, ctrlKey: parts.includes("Ctrl"), metaKey: false, shiftKey: parts.includes("Maj"), altKey: parts.includes("Alt"), isComposing: false, target: null };
};

describe("shortcuts", () => {
  it("chaque raccourci a son reconnaisseur", () => {
    for (const s of SHORTCUTS) {
      const want = EXPECT[s.id];
      expect(want, `ligne EXPECT manquante pour ${s.id}`).toBeDefined();
      const [by, value] = want!;
      const e = press(s.keys.split(/, | \+ /)[0]!);
      if (by === "file") expect(fileCommandOf(e), s.id).toBe(value);
      else if (by === "key") expect(keyAction(e), s.id).toBe(value);
      else if (by === "object") expect(objectKey(e), s.id).toBe(value);
      else if (by === "order") expect(orderKey(e), s.id).toBe(value);
      else if (by === "edit") expect(editAction(e), s.id).toBe(value);
      else if (by === "help") expect(isHelpKey({ ...press("?"), key: "?" }), s.id).toBe(true);
      else if (by === "arrange") expect(arrangeKey(e), s.id).toBe(value);
      else if (by === "rotate") expect(String(rotateKey(e)), s.id).toBe(value);
      else if (by === "shiftDrag") expect(s.keys, s.id).toBe(value);
      else if (by === "nudge") { const n = nudgeKey(e); expect(`${n?.dx},${n?.dy}`, s.id).toBe(value); }
      else if (by === "app") expect(appShortcut(e), s.id).toBe(value);
      else if (by === "textKey") expect(textKey(e), s.id).toBe(value);
      else if (by === "note") expect(String(noteKey(e)), s.id).toBe(value);
      else if (by === "eraserMode") expect(String(eraserModeKey(e)), s.id).toBe(value);
      else if (by === "toShape") expect(String(toShapeKey(e)), s.id).toBe(value);
      else if (by === "photo") expect(String(photoKey(e)), s.id).toBe(value);
      else if (by === "record") expect(String(recordKey(e)), s.id).toBe(value);
      else if (by === "page") expect(pageKey(e), s.id).toBe(value);
      // Ctrl+Maj+' : la touche donne « " » en QWERTY (lue par `key`).
      else if (by === "grid") expect(gridKey(s.id === "grid" ? { ...e, key: '"' } : e), s.id).toBe(value);
      else if (by === "cell") expect(cellKey({ ...press("Enter"), code: s.keys.endsWith("Entrée") ? "Enter" : `Key${s.keys.slice(-1)}`, altKey: true, shiftKey: s.keys.includes("Maj") }), s.id).toBe(value);
      else if (by === "table") expect(tableKey(pressTable(s.keys)), s.id).toBe(value);
      else if (by === "lineEdit") expect(lineEditKey(e), s.id).toBe(true);
      else if (by === "enter") expect([enterAction(e), lineEditKey(e)], s.id).toEqual([true, false]);
      else if (by === "linked") expect(linkedKey({ ...press("→"), key: "ArrowRight", altKey: true, shiftKey: true }), s.id).toBe(value);
      else if (by === "nav") expect(navKey({ ...press("→"), key: "ArrowRight", altKey: true }), s.id).toBe(value);
      else if (by === "ctrlHeld") expect(isCtrlKey({ key: "Control" }), s.id).toBe(true);
      else if (by === "tool") expect(toolKey(e), s.id).toBe(value);
      else if (by === "script") expect(formatKey({ ...e, key: s.keys.includes("Maj") ? "+" : "=" }), s.id).toEqual({ type: "script", script: value });
      else if (by === "symbols") expect(isSymbolsKey(e), s.id).toBe(true);
      else if (by === "calculator") expect(calculatorKey(e), s.id).toBe(true);
      else if (by === "cover") expect(coverKey(e, false), s.id).toBe(value);
      else if (by === "instrument") expect(instrumentKey(e), s.id).toBe(value);
      else if (by === "objectMenu") expect([objectMenuKey(e), e.key, e.shiftKey], s.id).toEqual([true, value, true]);
      // OH12 : touches lues par present.ts ou par le panneau de la classe (autre tâche) ; ici, la première touche de la ligne.
      else if (by === "doc") expect(s.keys.split(/, | \+ /)[0], s.id).toBe(value);
      else if (by === "pan") expect(isPanKey(press(s.keys.split(/, | \+ /)[0]!)), s.id).toBe(true);
      else if (by === "picker") {
        // Pipette (sélecteur ouvert) : « I » sans modificateur, lue par e.key ; aucun autre reconnaisseur ne la prend.
        expect(e.key, s.id).toBe(value);
        expect(e.ctrlKey || e.altKey || e.metaKey, s.id).toBe(false);
        expect(keyAction(e) ?? objectKey(e) ?? fileCommandOf(e) ?? editAction(e) ?? arrangeKey(e), s.id).toBeNull();
      } else {
        // Copier, couper, coller (événements natifs) et Ctrl+B (rich-edit) : aucun reconnaisseur ne les vole.
        expect(e.key, s.id).toBe(value);
        expect(e.ctrlKey, s.id).toBe(true);
        expect(keyAction(e) ?? objectKey(e) ?? fileCommandOf(e) ?? editAction(e), s.id).toBeNull();
      }
    }
  });
  it("OH46 : shortcutText(\"calculator\") = \"N\" ; ariaShortcut(\"subscript\") = \"Control+=\"", () => {
    expect(shortcutText("calculator", false)).toBe("N");
    expect(ariaShortcut("subscript", false)).toBe("Control+=");
    expect(shortcutText("superscript", true)).toBe("⌘⇧=");
    expect(shortcutText("math-symbols", false)).toBe("Ctrl+.");
  });
  it("shortcutText : Ctrl sous Linux, ⌘ sous macOS", () => {
    expect(shortcutText("file-open", false)).toBe("Ctrl+O");
    expect(shortcutText("select-all", false)).toBe("Ctrl+A");
    expect(shortcutText("select-all", true)).toBe("⌘A");
    expect(shortcutText("file-save-as", true)).toBe("⌘⇧S");
    expect(shortcutText("inconnu", false)).toBeNull();
  });
  it("isHelpKey : « ? » hors champ, sans Ctrl ni Alt, hors composition", () => {
    const q = { ...press("?"), key: "?" };
    expect(isHelpKey(q)).toBe(true);
    expect(isHelpKey({ ...q, ctrlKey: true })).toBe(false);
    expect(isHelpKey({ ...q, altKey: true })).toBe(false);
    expect(isHelpKey({ ...q, isComposing: true })).toBe(false);
    expect(isHelpKey({ ...q, target: { tagName: "INPUT", type: "text" } })).toBe(false);
    expect(isHelpKey({ ...q, key: "/" })).toBe(false);
  });
  it("OG19 : ariaShortcut (aria-keyshortcuts) : Control ou Meta, Shift, touches nommées ; geste ou liste : null", () => {
    expect(ariaShortcut("backgrounds", false)).toBe("Control+Shift+F");
    expect(ariaShortcut("backgrounds", true)).toBe("Meta+Shift+F");
    expect(ariaShortcut("page-prev", false)).toBe("PageUp");
    expect(ariaShortcut("delete", false)).toBe("Delete");
    expect(ariaShortcut("pan", false)).toBeNull();
    expect(ariaShortcut("bold", false)).toBeNull();
    expect(ariaShortcut("inconnu", false)).toBeNull();
  });
  it("OG25 : palm-eraser dans la table — Ctrl+Maj+H, ⌘⇧H, Control+Shift+H", () => {
    expect(shortcutText("palm-eraser", false)).toBe("Ctrl+Maj+H");
    expect(shortcutText("palm-eraser", true)).toBe("⌘⇧H");
    expect(ariaShortcut("palm-eraser", false)).toBe("Control+Shift+H");
  });
  it("fusion lot 2 + OG19 (discrimine) : ariaShortcut nomme les flèches de Disposition et garde « ? » de l'Aide", () => {
    expect(ariaShortcut("front", false)).toBe("Control+Shift+ArrowUp");
    expect(ariaShortcut("backward", true)).toBe("Meta+ArrowDown");
    expect(ariaShortcut("link", false)).toBe("Control+K");
    expect(ariaShortcut("help", false)).toBe("?");
    expect(ariaShortcut("stroke-picker", false)).toBe("S");
    expect(ariaShortcut("align-left", false)).toBe("Alt+Shift+ArrowLeft");
  });
  it("fusion lot 2 + OG19 : aucune touche ne sert deux actions de la table", () => {
    // D18 : Ctrl+Maj+↑ / ↓ servent aussi l'ordre des objets (front, back) ; le moteur les donne à la table seulement
    // en outil Tableau (test « S11 » d'engine.test.ts), donc ces deux lignes sont écartées du contrôle de doublon.
    // Seuls ces couples partagent leurs touches : tout autre doublon échoue ici.
    // OG33 × OG32 lot C : Alt+T / Alt+Maj+T tournent la sélection en outil Sélection et trient le tableau en outil
    // Tableau, case active (`tableKey` passe avant `rotateKey` seulement dans ce cas, engine.ts) : couple écarté aussi.
    // OH12 (#35) : Échap désélectionne hors présentation et quitte la présentation.
    const byKeys = new Map<string, string[]>();
    for (const s of SHORTCUTS) byKeys.set(String(s.keys), [...(byKeys.get(String(s.keys)) ?? []), s.id]);
    const shared = [...byKeys.values()].filter((ids) => ids.length > 1).map((ids) => [...ids].sort().join(" ↔ "));
    expect(shared.sort()).toEqual(["back ↔ table-row-down", "escape ↔ present-exit", "front ↔ table-row-up", "rotate-15-ccw ↔ table-sort-desc", "rotate-15-cw ↔ table-sort-asc"]);
  });
  it("OH45 (#31) : table des gestes des instruments : chaque geste a son doigt et sa touche", () => {
    expect(INSTRUMENT_GESTURES.map((g) => g.label)).toEqual(["Poser", "Déplacer", "Tourner", "Rallonger", "Rayon", "Marque", "Tracer", "Bord suivant", "Ranger", "Passer au suivant", "Barre de l'instrument"]);
    expect(new Set(INSTRUMENT_GESTURES.map((g) => g.id)).size).toBe(INSTRUMENT_GESTURES.length);
    for (const g of INSTRUMENT_GESTURES) {
      expect(g.touch.length, g.id).toBeGreaterThan(0);
      expect(g.keys.length, g.id).toBeGreaterThan(0);
    }
    expect(macKeys("Ctrl+← →", true)).toBe("⌘← →");
    expect(macKeys("Ctrl+← →", false)).toBe("Ctrl+← →");
    expect(shortcutText("compass", false)).toBe("C");
  });
  it("OH14 (#30) : table des gestes du temps : chaque geste a son doigt et sa touche, aucune touche globale", () => {
    expect(TIME_GESTURES.map((g) => g.label)).toEqual(["Ouvrir", "Choisir la fenêtre", "Changer d'onglet", "Durée", "Démarrer", "Pause ou reprise", "Remettre à zéro", "Sablier du minuteur", "Tour ou arrivée", "Séance de sport par intervalles", "Phase suivante, recommencer", "Couper le son de la séance", "Aspect et mode de l'horloge", "Avancer ou reculer l'horloge", "Heure au hasard", "Fin du minuteur", "Déplacer la fenêtre", "Agrandir la fenêtre", "Rendre la main à la page", "Fermer"]);
    // T8bis : Entrée ne démarre que le Minuteur ; le Chronomètre démarre par Espace.
    const by = (id: string) => TIME_GESTURES.find((g) => g.id === id);
    expect(by("time-start")?.keys).toBe("Minuteur : Entrée ; Chronomètre : Espace");
    expect(by("time-tab")?.keys).toBe("Tab jusqu'à l'onglet, Entrée");
    expect(by("time-clock-look")?.keys).toBe("Tab jusqu'au choix, flèches");
    expect(new Set(TIME_GESTURES.map((g) => g.id)).size).toBe(TIME_GESTURES.length);
    for (const g of TIME_GESTURES) {
      expect(g.touch.length, g.id).toBeGreaterThan(0);
      expect(g.keys.length, g.id).toBeGreaterThan(0);
    }
    const instrumentIds = new Set(INSTRUMENT_GESTURES.map((g) => g.id));
    expect(TIME_GESTURES.some((g) => instrumentIds.has(g.id))).toBe(false);
    expect(SHORTCUTS.some((s) => /minuteur|chronom|horloge/i.test(s.label))).toBe(false);
  });
  it("ids uniques", () => {
    expect(new Set(SHORTCUTS.map((s) => s.id)).size).toBe(SHORTCUTS.length);
    expect(SHORTCUTS.map((s) => s.id).sort()).toEqual(Object.keys(EXPECT).sort());
  });
});

describe("OH12 : Aide", () => {
  it("OH12 : l'Aide dit Outils de classe, Pointeur laser, Présenter et Stylo éphémère", () => {
    const by = (id: string) => SHORTCUTS.find((s) => s.id === id);
    expect(by("class-tools")).toMatchObject({ group: "Outils", label: "Outils de classe", keys: "Ctrl+Maj+O" });
    expect(by("tool-laser")).toMatchObject({ group: "Outils", label: "Pointeur laser", keys: "K" });
    expect(by("ephemeral-pen")?.keys).toBe("P, puis Tab vers le panneau");
    expect(by("present")?.keys).toBe("Ctrl+Maj+Entrée, F5 dans l'application");
    expect(SHORTCUTS.filter((s) => s.group === "Présenter").map((s) => s.id)).toEqual(["present", "present-next", "present-prev", "present-bar", "present-exit"]);
    expect(shortcutText("class-tools", true)).toBe("⌘⇧O");
  });
});

describe("OG12 : raccourcis des lignes", () => {
  it("line-edit, linked-node et no-binding existent", () => {
    for (const id of ["line-edit", "linked-node", "no-binding"]) expect(SHORTCUTS.some((x) => x.id === id), id).toBe(true);
  });
  it("ariaShortcut : line-edit Control+Enter / Meta+Enter ; linked-node (liste de touches) : null", () => {
    expect(ariaShortcut("line-edit", false)).toBe("Control+Enter");
    expect(ariaShortcut("line-edit", true)).toBe("Meta+Enter");
    expect(ariaShortcut("linked-node", false)).toBeNull();
  });
});

describe("lettres des outils", () => {
  it("OG71 (D18) : « Tracé sur grille (chiffre) » — 9, sans lettre", () => {
    expect(shortcutText("tool-trace-num", false)).toBe("9");
    expect(ariaShortcut("tool-trace-num", false)).toBe("9");
    expect(SHORTCUTS.some((x) => x.id === "tool-trace")).toBe(false);
  });
  it("chaque lettre d'outil figure dans SHORTCUTS avec son nom ARIA", () => {
    for (const [id, key] of [["tool-select", "V"], ["tool-rect", "R"], ["tool-diamond", "D"], ["tool-ellipse", "O"], ["tool-arrow", "A"], ["tool-line", "L"], ["tool-pen", "P"], ["tool-text", "T"], ["tool-eraser", "E"], ["tool-hand", "H"]] as const) {
      expect(shortcutText(id, false)).toBe(key);
      expect(ariaShortcut(id, false)).toBe(key);
    }
    expect(shortcutText("tool-rect-num", false)).toBe("2");
    expect(ariaShortcut("tool-eraser-num", false)).toBe("0");
  });
  it("les touches de la table sont uniques parmi les touches seules", () => {
    const single = SHORTCUTS.filter((x) => x.group === "Outils" && x.id.startsWith("tool-")).map((x) => x.keys);
    expect(new Set(single).size).toBe(single.length);
  });
});

describe("OG41 : barre de l'objet", () => {
  it("OG41 (D24) : Maj+F10 ou Menu : « Barre de l'élément », groupe Édition (décision 0340 : pas « objet »)", () => {
    expect(SHORTCUTS.find((x) => x.id === "object-bar")).toEqual({ id: "object-bar", group: "Édition", label: "Barre de l'élément", keys: "Maj+F10, Menu" });
  });
});

describe("toolShortcut (OG33 lot 2b)", () => {
  it("toolShortcut : lettre puis chiffre, aria à deux raccourcis ; Main : la lettre ; sans lettre : null", () => {
    expect(toolShortcut("rect")).toEqual({ text: "R ou 2", aria: "R 2" });
    expect(toolShortcut("pen")).toEqual({ text: "P ou 7", aria: "P 7" });
    expect(toolShortcut("hand")).toEqual({ text: "H", aria: "H" });
    expect(toolShortcut("table")).toBeNull();
    expect(toolShortcut(undefined)).toBeNull();
  });
});

describe("OG33 lot 2b : rotation au clavier", () => {
  it("trois lignes au groupe Transformer ; Alt+T annoncé", () => {
    const rows = SHORTCUTS.filter((s) => s.id.startsWith("rotate-15") || s.id === "rotate-handle");
    expect(rows.map((s) => [s.id, s.label, s.keys])).toEqual([
      ["rotate-15-cw", "Tourner de 15° à droite", "Alt+T"],
      ["rotate-15-ccw", "Tourner de 15° à gauche", "Alt+Maj+T"],
      ["rotate-handle", "Tourner (poignée ; Maj : pas de 15°)", "Maj + glisser"],
    ]);
    expect(ariaShortcut("rotate-15-cw", false)).toBe("Alt+T");
  });
  it("OH13 : Rideau, Projecteur, Loupe dans le groupe Outils, ids uniques", () => {
    const rows = SHORTCUTS.filter((s) => ["curtain", "spotlight", "magnifier"].includes(s.id));
    expect(rows.map((s) => [s.id, s.group, s.label, s.keys])).toEqual([
      ["curtain", "Outils", "Rideau", "Alt+R, Ctrl+Maj+R dans l'application"],
      ["spotlight", "Outils", "Projecteur", "Alt+P"],
      ["magnifier", "Outils", "Loupe", "Alt+L"],
    ]);
    expect(new Set(SHORTCUTS.map((s) => s.id)).size).toBe(SHORTCUTS.length);
  });
  it("OH13 : COVER_GESTURES : chaque ligne a un geste au doigt et une touche, ids uniques, aucun mot technique", () => {
    expect(COVER_GESTURES.length).toBe(13);
    for (const g of COVER_GESTURES) expect(g.touch.length > 0 && g.keys.length > 0).toBe(true);
    expect(new Set(COVER_GESTURES.map((g) => g.id)).size).toBe(COVER_GESTURES.length);
    expect(COVER_GESTURES.some((g) => /overlay|widget|objet|calque/i.test(`${g.label} ${g.touch}`))).toBe(false);
  });
});

describe("OH15 : gestes du hasard", () => {
  it("OH15 (#22) : CHANCE_GESTURES : 21 gestes (OT76 : quatre pour les dés, OT79 : deux ; OT88 : un pour la roue), ids distincts préfixés, hors de SHORTCUTS", () => {
    expect(CHANCE_GESTURES).toHaveLength(21);
    expect(new Set(CHANCE_GESTURES.map((g) => g.id)).size).toBe(21);
    expect(CHANCE_GESTURES.every((g) => g.id.startsWith("chance-") && g.touch !== "" && g.keys !== "")).toBe(true);
    expect(SHORTCUTS.some((s) => s.id.startsWith("chance-"))).toBe(false);
  });
});

describe("OH47 : aide de la géométrie", () => {
  it("OH47 SHORTCUTS : Polygone · F, groupe Outils, lu par toolKey", () => {
    expect(SHORTCUTS.find((x) => x.id === "tool-polygon")).toEqual({ id: "tool-polygon", group: "Outils", label: "Polygone", keys: "F" });
    expect(toolKey(press("F"))).toBe("polygon");
  });
  it("OH47 MATHS_GESTURES : neuf lignes de la géométrie après la calculatrice, ids uniques, chacune avec geste et touche non vides", () => {
    const ids = ["polygon", "polygon-sides", "polygon-edit", "turn-angle", "angles", "rotation-center", "keep-original", "geoboard", "elastic"];
    const from = MATHS_GESTURES.findIndex((g) => g.id === "calculator-keys") + 1;
    const rows = MATHS_GESTURES.slice(from, from + ids.length);
    expect(rows.map((g) => g.id)).toEqual(ids);
    expect(new Set(MATHS_GESTURES.map((g) => g.id)).size).toBe(MATHS_GESTURES.length);
    expect(rows.every((g) => g.label !== "" && g.touch !== "" && g.keys !== "")).toBe(true);
  });
  it("OH47 MATHS_GESTURES : l'élastique se touche clou par clou, segment oblique compris, et le glisser suit les lignes de points", () => {
    const g = MATHS_GESTURES.find((x) => x.id === "elastic")!;
    expect(g.touch).toContain("clou par clou");
    expect(g.touch).toContain("oblique");
    expect(g.touch).toContain("glisser");
    expect(g.touch).toContain("lignes de points");
  });
});

describe("OI68 : gestes des cadres (T7)", () => {
  const by = (id: string) => FRAME_GESTURES.find((g) => g.id === id)!;
  it("OI68 FRAME_GESTURES : frame, frame-a4, frame-rename, frame-order, frame-wrap, frame-unwrap, frame-present, chacun avec doigt et touche", () => {
    expect(FRAME_GESTURES.map((g) => g.id)).toEqual(["frame", "frame-a4", "frame-rename", "frame-order", "frame-wrap", "frame-unwrap", "frame-present"]);
    for (const g of FRAME_GESTURES) {
      expect(g.touch.length, g.id).toBeGreaterThan(0);
      expect(g.keys.length, g.id).toBeGreaterThan(0);
    }
    expect(new Set(FRAME_GESTURES.map((g) => g.id)).size).toBe(FRAME_GESTURES.length);
    expect(SHORTCUTS.some((x) => x.id.startsWith("frame"))).toBe(false);
  });
  it("OI68 FRAME_GESTURES : textes du doigt et de la touche", () => {
    expect(by("frame").touch).toContain("Outils de classe, onglet Classe, « Cadre », puis glisser un rectangle");
    expect(by("frame").keys).toBe("W");
    expect(by("frame-a4").touch).toContain("options de l'outil Cadre");
    expect(by("frame-a4").keys).toBe("Entrée (portrait), Maj+Entrée (paysage)");
    expect(by("frame-rename").touch).toContain("toucher deux fois le nom");
    expect(by("frame-rename").keys).toBe("Entrée sur le cadre choisi");
    expect(by("frame-order").touch).toContain("Calques : glisser la ligne, ou la toucher puis « Avancer » pour monter, « Reculer » pour descendre");
    expect(by("frame-order").keys).toBe("Ctrl+↑, Ctrl+↓");
    expect(by("frame-wrap").touch).toContain("« … » de la barre de l'élément");
    expect(by("frame-wrap").keys).toContain("« … »");
    expect(by("frame-unwrap").touch).toContain("barre de l'élément");
    expect(by("frame-unwrap").keys).toContain("barre de l'élément au clavier (Tab)");
    expect(by("frame-present").touch).toContain("barre du cadre, « Présenter les cadres »");
    expect(by("frame-present").keys).toBe("Ctrl+Maj+Entrée, F5");
  });
  it("OI68 la touche W et Ctrl+↑ / Ctrl+↓ sont bien lues par les reconnaisseurs cités", () => {
    expect(toolKey(press("W"))).toBe("frame");
    expect(orderKey({ ...press("Ctrl+↑"), key: "ArrowUp" })).toBe("up");
    expect(orderKey({ ...press("Ctrl+↓"), key: "ArrowDown" })).toBe("down");
  });
});

describe("OI77 : Alt+Maj+L, Reconnaître le texte (textKey)", () => {
  const k = (o: Partial<KeyLike> = {}): KeyLike => ({ key: "L", code: "KeyL", ctrlKey: false, metaKey: false, shiftKey: true, altKey: true, isComposing: false, target: null, ...o });
  it("OI77 (D16) : Alt+Maj+O cache ou montre l'image d'origine", () => {
    expect(textKey(k({ key: "O", code: "KeyO" }))).toBe("source-cover");
    expect(textKey(k({ code: "KeyO", altKey: false }))).toBeNull();
  });
  it("lu par `code` (Option+L donne un signe sous macOS), Alt et Maj seuls", () => {
    expect(textKey(k())).toBe("recognize-text");
    expect(textKey(k({ key: "¬" }))).toBe("recognize-text");
  });
  it("jamais sans Alt ou sans Maj, ni avec Ctrl ou Cmd (AltGr), ni en composition ; la Loupe (Alt+L) reste à elle", () => {
    expect(textKey(k({ altKey: false }))).toBeNull();
    expect(textKey(k({ shiftKey: false }))).toBeNull();
    expect(textKey(k({ ctrlKey: true }))).toBeNull();
    expect(textKey(k({ metaKey: true }))).toBeNull();
    expect(textKey(k({ isComposing: true }))).toBeNull();
    expect(coverKey(k(), false)).toBeNull();
    expect(coverKey(k({ shiftKey: false }), false)).toBe("magnifier");
  });
  it("inactif dans un champ de saisie", () => {
    expect(textKey(k({ target: { tagName: "INPUT", type: "text" } as unknown as KeyLike["target"] }))).toBeNull();
  });
  it("une seule ligne de l'Aide, et aucune autre touche ne porte la même combinaison", () => {
    expect(SHORTCUTS.filter((s) => s.id === "recognize-text")).toHaveLength(1);
    expect(SHORTCUTS.filter((s) => s.keys.split(", ").includes("Alt+Maj+L")).map((s) => s.id)).toEqual(["recognize-text"]);
    expect(shortcutText("recognize-text", false)).toBe("Alt+Maj+L");
    // Infobulle des deux boutons (barre d'outils par l'id de l'action, barre d'objet par `shortcut`).
    expect(buttonShortcut("recognize-text")?.text).toBe("Alt+Maj+L");
    expect(ariaShortcut("recognize-text", false)).toBe("Alt+Shift+L");
  });
});


describe("OI61 : gestes des barres", () => {
  it("BAR_GESTURES : non vide, ids distincts préfixés, chaque entrée a un libellé, un geste et un équivalent clavier", () => {
    expect(BAR_GESTURES.length).toBeGreaterThanOrEqual(5);
    expect(new Set(BAR_GESTURES.map((g) => g.id)).size).toBe(BAR_GESTURES.length);
    expect(BAR_GESTURES.every((g) => g.id.startsWith("bars-") && g.label !== "" && g.touch !== "" && g.keys !== "")).toBe(true);
    expect(SHORTCUTS.some((s) => s.id.startsWith("bars-"))).toBe(false);
  });
  it("BAR_GESTURES : déplacer, replier, remettre une barre, remettre toutes les barres, finir ; clavier écrit (D23)", () => {
    const by = (id: string) => BAR_GESTURES.find((g) => g.id === id)!;
    expect(by("bars-move").keys).toContain("flèches 16 px");
    expect(by("bars-move").keys).toContain("Maj + flèches 64 px");
    expect(by("bars-fold").keys).toContain("Entrée ou Espace");
    expect(by("bars-home").keys).toContain("Début");
    expect(by("bars-reset").label).toBe("Remettre les barres à leur place");
    expect(by("bars-reset").touch).toContain("Menu ☰");
    expect(by("bars-reset").touch).toContain("Réglages");
    expect(by("bars-end").keys).toContain("Échap");
  });
  it("BAR_GESTURES : aucun mot de vocabulaire-interdit.json, jamais « îlot »", () => {
    const interdits = JSON.parse(readFileSync(join(__dirname, "..", "..", "vocabulaire-interdit.json"), "utf8")) as { forme: string }[];
    const text = BAR_GESTURES.map((g) => `${g.label} ${g.touch} ${g.keys}`).join(" ");
    expect(text.toLowerCase()).not.toContain("îlot");
    for (const m of interdits) expect(text, m.forme).not.toMatch(new RegExp(`(?<![\\p{L}])${m.forme}(?![\\p{L}])`, "iu"));
  });
});

describe("OH48 : aide des nombres", () => {
  it("OH48 M11 SHORTCUTS : Table de multiplication · X, groupe Outils, lu par toolKey ; X une seule fois", () => {
    expect(SHORTCUTS.find((x) => x.id === "tool-times-table")).toEqual({ id: "tool-times-table", group: "Outils", label: "Table de multiplication", keys: "X" });
    expect(toolKey(press("X"))).toBe("times-table");
    expect(SHORTCUTS.filter((x) => x.keys === "X")).toHaveLength(1);
  });
  it("OH48 M11 MATHS_GESTURES : la Table de multiplication, au doigt puis au clavier", () => {
    const g = MATHS_GESTURES.find((x) => x.id === "times-table")!;
    expect(g.touch).toContain("Table de multiplication");
    expect(g.keys).toContain("X");
  });
  it("OH48 MATHS_GESTURES : les lignes des nombres après la géométrie, ids uniques, geste et touche non vides", () => {
    const ids = ["times-table", "times-table-cell", "number-line", "number-line-point", "number-line-bond", "number-line-number", "fractions", "fractions-color", "base-ten", "base-ten-break", "money", "money-currency", "money-print", "maths-stock"];
    const from = MATHS_GESTURES.findIndex((g) => g.id === "elastic") + 1;
    expect(MATHS_GESTURES.slice(from, from + ids.length).map((g) => g.id)).toEqual(ids);
    expect(MATHS_GESTURES.slice(from, from + ids.length).every((g) => g.label !== "" && g.touch !== "" && g.keys !== "")).toBe(true);
    expect(new Set(MATHS_GESTURES.map((g) => g.id)).size).toBe(MATHS_GESTURES.length);
  });
  it("OT93 : l'Aide nomme les sept monnaies et dit lesquelles sont dessinées fidèlement", () => {
    const { touch } = MATHS_GESTURES.find((g) => g.id === "money-currency")!;
    for (const name of ["euro", "livre sterling", "dollar", "yuan", "roupie", "rouble", "yen"]) expect(touch).toContain(name);
    expect(touch).toContain("Dessins fidèles : l'euro et les billets en livres ; tout le reste est un dessin simplifié");
  });
  it("OH48 MATHS_GESTURES : réserve par « Glisser une copie » du panneau d'options (R6) ; petites graduations bornées à 120 (R1)", () => {
    expect(MATHS_GESTURES.find((g) => g.id === "maths-stock")!.touch).toContain("Glisser une copie");
    expect(MATHS_GESTURES.find((g) => g.id === "number-line")!.touch).toContain("120");
  });
});

describe("OI69 : gestes des pages web et des blocs de code", () => {
  it("chaque geste a un équivalent clavier ; Ctrl+Entrée et Maj+F10 sont déclarés", () => {
    expect(WEB_GESTURES.length).toBeGreaterThan(10);
    for (const g of WEB_GESTURES) {
      expect(g.touch).not.toBe("");
      expect(g.keys).not.toBe("");
    }
    expect(WEB_GESTURES.some((g) => g.keys.includes("Ctrl+Entrée"))).toBe(true);
    expect(SHORTCUTS.find((x) => x.id === "object-bar")!.keys).toContain("Maj+F10");
    expect(SHORTCUTS.find((x) => x.id === "line-edit")!.keys).toContain("Ctrl+Entrée");
  });
});

describe("OH49 : aide des solides", () => {
  it("OH49 MATHS_GESTURES : Solides, Tourner, Déplacer, Agrandir, Revenir de face, Arêtes cachées et Couleur des faces, chacune avec geste et touche", () => {
    const labels = ["Solides", "Tourner", "Déplacer", "Agrandir", "Revenir de face", "Arêtes cachées et Couleur des faces"];
    const rows = labels.map((l) => MATHS_GESTURES.find((g) => g.label === l));
    expect(rows.every((g) => g !== undefined && g.touch !== "")).toBe(true);
    expect(rows.find((g) => g!.label === "Revenir de face")!.keys).toContain("0");
    expect(new Set(MATHS_GESTURES.map((g) => g.id)).size).toBe(MATHS_GESTURES.length);
  });
});

describe("OH49 M14 : aide du patron", () => {
  it("OT57 : une ligne à deux doigts par famille d'outils de maths ; le solide n'a plus à être choisi ; le second doigt d'un instrument peut tomber à côté", () => {
    const touch = (id: string): string => [...MATHS_GESTURES, ...INSTRUMENT_GESTURES].find((g) => g.id === id)?.touch ?? "";
    expect(touch("two-fingers-fractions")).toMatch(/[Dd]eux doigts.*tourner.*agrandir/);
    expect(touch("two-fingers-line")).toMatch(/[Dd]eux doigts.*agrandir/);
    expect(touch("two-fingers-line")).not.toContain("tourner");
    expect(touch("two-fingers-blocks")).toMatch(/[Dd]eux doigts.*déplacer/);
    expect(touch("solid-move")).toMatch(/^Deux doigts/);
    expect(touch("solid-size")).toMatch(/^Deux doigts/);
    expect(touch("solid-size")).not.toContain("choisi :");
    expect(touch("turn")).toContain("juste à côté");
  });
  it("OH49 M14 MATHS_GESTURES : Déplier, Replier, Patron à imprimer, chacune avec geste et touche", () => {
    for (const l of ["Déplier, Replier", "Déplier pas à pas", "Patron à imprimer"]) {
      const g = MATHS_GESTURES.find((x) => x.label === l);
      expect(g !== undefined && g.touch !== "" && g.keys !== "").toBe(true);
    }
    expect(MATHS_GESTURES.find((x) => x.label === "Déplier, Replier")!.keys).toContain("D");
  });
});

describe("OI82 : gestes des activités (T11)", () => {
  it("ACTIVITY_GESTURES : 16 lignes, ids uniques `activity-*`, doigt et touche renseignés, hors de SHORTCUTS", () => {
    expect(ACTIVITY_GESTURES).toHaveLength(16);
    expect(new Set(ACTIVITY_GESTURES.map((g) => g.id)).size).toBe(16);
    for (const g of ACTIVITY_GESTURES) {
      expect(g.id.startsWith("activity-"), g.id).toBe(true);
      expect(g.label.length, g.id).toBeGreaterThan(0);
      expect(g.touch.length, g.id).toBeGreaterThan(0);
      expect(g.keys.length, g.id).toBeGreaterThan(0);
    }
    expect(SHORTCUTS.some((x) => x.id.startsWith("activity"))).toBe(false);
  });
  it("ACTIVITY_GESTURES : les trois types ont leurs touches (celles des plateaux)", () => {
    const all = ACTIVITY_GESTURES.map((g) => `${g.label} ${g.touch} ${g.keys}`).join("\n");
    expect(all).toContain("1 à 4");
    expect(all).toContain("V pour Vrai");
    expect(all).toContain("Je savais");
    expect(all).toContain("Balayer");
  });
});

describe("OH17 : Photo dans la table et l'Aide", () => {
  it("OH17 : une ligne « Photo d'une zone », Alt+Maj+P, seule à porter ces touches", () => {
    expect(SHORTCUTS.filter((x) => x.id === "photo").map((x) => [x.group, x.label, x.keys])).toEqual([["Outils", "Photo d'une zone", "Alt+Maj+P"]]);
    expect(SHORTCUTS.filter((x) => x.keys.split(", ").includes("Alt+Maj+P"))).toHaveLength(1);
  });
  it("OH17 : PHOTO_GESTURES : geste au doigt et touches pour chaque ligne, ids uniques, noms de l'étude, aucun mot technique", () => {
    expect(PHOTO_GESTURES.map((g) => g.id)).toEqual(["photo-open", "photo-frame", "photo-adjust", "photo-here", "photo-new-page", "photo-copy", "photo-leave"]);
    for (const g of PHOTO_GESTURES) expect(g.touch.length > 0 && g.keys.length > 0, g.id).toBe(true);
    const text = PHOTO_GESTURES.map((g) => `${g.label} ${g.touch} ${g.keys}`).join(" ");
    for (const n of ["Photo", "Sur cette page", "Sur une nouvelle page", "Copier"]) expect(text).toContain(n);
    expect(/overlay|widget|objet|calque|vectoriel|canvas|PNG/i.test(text)).toBe(false);
  });
});

describe("OJ61 : Enregistrer dans la table et l'Aide", () => {
  it("OJ61 : une ligne « Filmer le tableau », Alt+Maj+E, seule à porter ces touches", () => {
    expect(SHORTCUTS.filter((x) => x.id === "record").map((x) => [x.group, x.label, x.keys])).toEqual([["Outils", "Filmer le tableau", "Alt+Maj+E"]]);
    expect(SHORTCUTS.filter((x) => x.keys.split(", ").includes("Alt+Maj+E"))).toHaveLength(1);
  });
  it("OJ61 : RECORD_GESTURES : geste au doigt et touches pour chaque ligne, noms retenus, aucun mot technique", () => {
    expect(RECORD_GESTURES.map((g) => g.id)).toEqual(["record-open", "record-mic", "record-start", "record-pause", "record-stop", "record-leave"]);
    for (const g of RECORD_GESTURES) expect(g.touch.length > 0 && g.keys.length > 0, g.id).toBe(true);
    const text = RECORD_GESTURES.map((g) => `${g.label} ${g.touch} ${g.keys}`).join(" ");
    for (const n of ["Filmer", "Avec le micro", "Pause", "Arrêter", "Espace", "Alt+Maj+E"]) expect(text).toContain(n);
    expect(/webm|overlay|flux|stream|canvas|toile|MediaRecorder|codec/i.test(text)).toBe(false);
  });
});

describe("OK16 (M15) : Aide, groupe Maths", () => {
  it("Courbe et sa liste, doigt puis clavier", () => {
    const c = MATHS_GESTURES.find((g) => g.id === "curve")!;
    expect(c.label).toBe("Courbe");
    expect(c.touch).toContain("« Tracer »");
    expect(c.keys).toContain("Entrée trace");
    expect(MATHS_GESTURES.find((g) => g.id === "curve-list")!.keys).toContain("Tab");
  });
});

describe("OK16 (M16) : Aide, groupe Maths", () => {
  it("Diagramme et Barres ou camembert, doigt puis clavier", () => {
    const chart = MATHS_GESTURES.find((g) => g.id === "chart")!;
    expect(chart.label).toBe("Diagramme");
    expect(chart.touch).toContain("« Diagramme »");
    expect(chart.keys).toContain("Maj+F10");
    expect(MATHS_GESTURES.find((g) => g.id === "chart-type")!.label).toBe("Barres ou camembert");
  });
});
