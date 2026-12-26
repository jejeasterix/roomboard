// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSettingsStore, DEFAULT_SETTINGS, SETTING_KEYS, TRIAL_KEYS, type EffectiveEchelons } from "../engine/settings";
import type { GraphicsReadout } from "../engine/render/graphics";
import type { RendererDiagnostics } from "../engine/render/select";
import { createDeviceSettings, WEB_SITES_KEY, type DeviceSettings } from "../device-settings";
import { ICON_VIEWBOX, ICONS } from "./icons";
import { createTouchLog, type TouchLog } from "../engine/input/contact-log";
import { FRAME_LABELS, PALM_ERASER_LABELS, RELOAD_DIRTY_MESSAGE, SettingsPanel, TOUCH_LOG_TEXT } from "./SettingsPanel";

afterEach(cleanup);

const flush = () => new Promise<void>((r) => setTimeout(r, 0));
const EFF: EffectiveEchelons = { prediction: false, inkTrail: "off", webgl: "off" };
const DIAG: RendererDiagnostics = { webgl: "on", lost: false, badColors: [] };

function setup(over: { dirty?: boolean; answer?: boolean; diag?: RendererDiagnostics; notes?: string[]; device?: DeviceSettings; palmEraser?: DeviceSettings; touchLog?: TouchLog; graphics?: GraphicsReadout } = {}) {
  const store = createSettingsStore(DEFAULT_SETTINGS);
  const navigate = vi.fn();
  const confirm = vi.fn(async (_m: string) => over.answer ?? true);
  const onResetBars = vi.fn();
  const close = vi.fn();
  const [diag, setDiag] = createSignal(over.diag ?? DIAG);
  const r = render(() => (
    <SettingsPanel
      store={store}
      effective={() => EFF}
      notes={over.notes ?? []}
      diagnostics={diag}
      search={() => "?banc"}
      navigate={navigate}
      anyDirty={() => over.dirty ?? false}
      confirm={confirm}
      onResetBars={onResetBars}
      close={close}
      {...(over.device ? { device: over.device } : {})}
      {...(over.palmEraser ? { palmEraser: over.palmEraser } : {})}
      {...(over.touchLog ? { touchLog: over.touchLog } : {})}
      {...(over.graphics ? { graphics: () => over.graphics! } : {})}
    />
  ));
  const btn = (k: string) => r.container.querySelector<HTMLButtonElement>(`button[data-reglage=${k}]`)!;
  return { store, navigate, confirm, setDiag, r, btn, onResetBars, close };
}

describe("SettingsPanel (T92)", () => {
  it("OR91 : relevé graphique montré quand l'application le donne, absent sinon", () => {
    const line = (r: { container: HTMLElement }) => r.container.querySelector("#releve-graphique")?.textContent;
    expect(line(setup().r)).toBeUndefined();
    const { r } = setup({ graphics: { engine: "ANGLE (Intel)", scene: [3840, 2160], live: [3840, 2160], sceneAlpha: true, desynchronized: true } });
    expect(line(r)).toBe("Dessin : ANGLE (Intel) · surface 3840 × 2160 px · affichage direct : oui");
  });

  it("OJ85 (déc. 3) : relevé des touchers — vide, puis une ligne par toucher, en mots simples, et Vider", () => {
    const touchLog = createTouchLog();
    const { r } = setup({ touchLog });
    const sec = () => r.container.querySelector<HTMLElement>('[data-section="releve-touchers"]')!;
    expect(sec().textContent).toContain(TOUCH_LOG_TEXT.empty);
    expect(sec().textContent).toContain("La paume gomme à partir de 80 px, ou avec trois doigts serrés.");
    touchLog.start(1, 33.6, 30.2);
    touchLog.end(1, false);
    touchLog.start(2, 0, 0);
    touchLog.start(3, 140, 120);
    touchLog.eraser(3);
    touchLog.end(3, true);
    touchLog.start(4, 130, 130);
    touchLog.refuse(4, { why: "tool", tool: "select" });
    touchLog.start(5, 120, 120);
    touchLog.refuse(5, { why: "late" });
    const lines = () => [...sec().querySelectorAll("[data-toucher]")].map((li) => li.textContent);
    expect(lines()).toEqual([
      "120 × 120 px · pas de gomme : taille atteinte trop tard",
      "130 × 130 px · pas de gomme avec l'outil Sélection",
      "140 × 120 px · gomme · annulé par l'écran",
      "l'écran ne donne pas la taille",
      "34 × 30 px",
    ]);
    fireEvent.click(sec().querySelector("button[data-reglage=releve-vider]")!);
    expect(lines()).toEqual([]);
    expect(touchLog.entries()).toEqual([]);
  });
  it("OJ85 : sans relevé, aucune section", () => {
    const { r } = setup();
    expect(r.container.querySelector('[data-section="releve-touchers"]')).toBeNull();
  });

  it("section Barres et rangée Remettre les barres à leur place", () => {
    const { r, onResetBars } = setup();
    const sec = r.container.querySelector('[data-section="barres"]')!;
    expect(sec.querySelector("h3")?.textContent).toBe("Barres");
    const row = sec.querySelector<HTMLButtonElement>('button[data-reglage="barres-reset"]')!;
    expect(row.textContent).toBe("Remettre les barres à leur place");
    row.click();
    expect(onResetBars).toHaveBeenCalledTimes(1);
  });
  it("groupe étiqueté avec un bouton par réglage", () => {
    const { r, btn } = setup();
    const g = r.container.querySelector("#reglages");
    expect(g?.getAttribute("role")).toBe("group");
    expect(document.getElementById(g!.getAttribute("aria-labelledby")!)?.textContent).toBe("Réglages");
    for (const k of SETTING_KEYS) expect(btn(k)).toBeTruthy();
    expect(btn("finger").textContent).toBe("Le doigt : déplace la page");
    expect(btn("webgl").textContent).toBe("Trait en cours par WebGL2 : éteint");
  });

  it("OT37 (C13) : « Fermer » ; « Diagnostic » replié porte la prédiction, les essais, le relevé des touchers et l'état du dessin", () => {
    const { r, close } = setup({ touchLog: createTouchLog(), palmEraser: createDeviceSettings(null) });
    fireEvent.click(r.container.querySelector("[data-reglages-close]")!);
    expect(close).toHaveBeenCalledTimes(1);
    const box = r.container.querySelector<HTMLElement>("#reglages-diagnostic")!;
    const toggle = r.container.querySelector<HTMLButtonElement>("[data-diagnostic]")!;
    expect([box.hidden, toggle.getAttribute("aria-expanded")]).toEqual([true, "false"]);
    const inside = [...box.querySelectorAll("button[data-reglage]")].map((b) => b.getAttribute("data-reglage"));
    expect(inside).toEqual(["prediction", "inkTrail", "webgl", ...TRIAL_KEYS]);
    for (const s of ['[data-section="releve-touchers"]', "#webgl-diagnostic", "#echelons-notes"]) expect(box.querySelector(s), s).not.toBeNull();
    const shown = [...r.container.querySelectorAll("#reglages button[data-reglage]")].filter((b) => !box.contains(b)).map((b) => b.getAttribute("data-reglage"));
    expect(shown).toEqual(["finger", "palm", "gomme-paume", "site-ajouter", "barres-reset"]);
    fireEvent.click(toggle);
    expect([box.hidden, toggle.getAttribute("aria-expanded")]).toEqual([false, "true"]);
  });

  it("réglage à chaud : un clic change le magasin et le libellé", () => {
    const { store, btn, navigate } = setup();
    fireEvent.click(btn("palm"));
    expect(store.get().palm).toBe("lenient");
    expect(btn("palm").textContent).toBe("La main posée avant le stylet : compte comme un doigt");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("prédiction : cycle auto, on, off", () => {
    const { store, btn } = setup();
    fireEvent.click(btn("prediction"));
    expect(store.get().prediction).toBe("on");
    fireEvent.click(btn("prediction"));
    expect(store.get().prediction).toBe("off");
  });

  it("titre de rechargement sur É3 et É4 seulement", () => {
    const { btn } = setup();
    expect(btn("webgl").title).toBe("Recharge la page : le dessin en cours est perdu");
    expect(btn("inkTrail").title).toBe("Recharge la page : le dessin en cours est perdu");
    expect(btn("palm").title).toBe("");
  });

  it("OS17 : un essai de fluidité change au toucher, sans recharger (OU33 : l'image gardée des gestes s'éteint)", () => {
    const { store, btn, navigate } = setup();
    for (const k of TRIAL_KEYS) {
      expect(btn(k).title).toBe("");
      fireEvent.click(btn(k));
      expect(store.get()[k]).toBe(k === "gesturePreview" ? "off" : "on");
    }
    expect(btn("fullscreen").textContent).toBe("Plein écran : allumé");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("échelon 4 : recharge avec l'adresse quand rien n'est modifié", async () => {
    const { btn, navigate, confirm } = setup();
    fireEvent.click(btn("webgl"));
    await flush();
    expect(confirm).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("?banc=&echelons=4:on");
  });

  it("échelon 4 : question si un onglet est modifié", async () => {
    const { btn, navigate, confirm } = setup({ dirty: true, answer: true });
    fireEvent.click(btn("webgl"));
    await flush();
    expect(confirm).toHaveBeenCalledWith(RELOAD_DIRTY_MESSAGE);
    expect(navigate).toHaveBeenCalledWith("?banc=&echelons=4:on");
  });

  it("échelon 4 : refus de la question, aucun rechargement", async () => {
    const { btn, navigate, confirm } = setup({ dirty: true, answer: false });
    fireEvent.click(btn("webgl"));
    await flush();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("échelon 3 : même question quand un onglet est modifié", async () => {
    const { btn, navigate, confirm } = setup({ dirty: true, answer: false });
    fireEvent.click(btn("inkTrail"));
    await flush();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("notes du démarrage affichées", () => {
    const { r } = setup({ notes: ["a", "b"] });
    expect(r.container.querySelector("#echelons-notes")?.textContent).toBe("a · b");
  });

  it("diagnostic WebGL2 : actif, coupé, repli", () => {
    const { r, setDiag } = setup();
    const p = () => r.container.querySelector("#webgl-diagnostic")?.textContent;
    expect(p()).toBe("WebGL2 : actif");
    setDiag({ webgl: "off", lost: false, badColors: [] });
    expect(p()).toBe("WebGL2 : coupé");
    setDiag({ webgl: "repli", lost: false, badColors: [] });
    expect(p()).toBe("WebGL2 : repli Canvas 2D");
  });

  it("contexte perdu affiché", () => {
    const { r } = setup({ diag: { webgl: "on", lost: true, badColors: [] } });
    expect(r.container.querySelector("#webgl-diagnostic")?.textContent).toContain("contexte perdu");
  });

  it("badColors affichées", () => {
    const { r } = setup({ diag: { webgl: "on", lost: false, badColors: ["#zzz", "rouge"] } });
    expect(r.container.querySelector("#webgl-diagnostic")?.textContent).toContain("couleurs refusées : #zzz, rouge");
  });
});

describe("SettingsPanel : cadre de l'annotation (design-l4, L4-14, H10)", () => {
  it("cadre de l'annotation : sans device, aucun bouton data-reglage=cadre", () => {
    const { r } = setup();
    expect(r.container.querySelector('button[data-reglage="cadre"]')).toBeNull();
  });
  it("cadre de l'annotation : « affiché » ; un clic → « masqué » et setFrame(false) ; un autre → « affiché »", () => {
    const device = createDeviceSettings(null);
    const { btn } = setup({ device });
    expect(btn("cadre").textContent).toBe(FRAME_LABELS.on);
    expect(FRAME_LABELS).toEqual({ on: "Cadre de l'annotation : affiché", off: "Cadre de l'annotation : masqué" });
    fireEvent.click(btn("cadre"));
    expect(device.frame()).toBe(false);
    expect(btn("cadre").textContent).toBe(FRAME_LABELS.off);
    fireEvent.click(btn("cadre"));
    expect(device.frame()).toBe(true);
    expect(btn("cadre").textContent).toBe(FRAME_LABELS.on);
  });
  it("cadre de l'annotation : un changement venu d'ailleurs (onChange) est suivi", () => {
    const device = createDeviceSettings(null);
    const { btn } = setup({ device });
    device.setFrame(false);
    expect(btn("cadre").textContent).toBe(FRAME_LABELS.off);
  });
});

describe("SettingsPanel : gomme automatique à la paume (OG25, déc. 26)", () => {
  it("OG25 gomme-paume : sans palmEraser, aucun bouton", () => {
    const { r } = setup();
    expect(r.container.querySelector('button[data-reglage="gomme-paume"]')).toBeNull();
  });
  it("OG25 gomme-paume : « active » ; un clic → « coupée », réglage coupé ; un autre → « active » ; sans le bouton du cadre", () => {
    const palmEraser = createDeviceSettings(null);
    const { r, btn } = setup({ palmEraser });
    expect(PALM_ERASER_LABELS).toEqual({ on: "Gomme automatique à la paume : active", off: "Gomme automatique à la paume : coupée" });
    expect(btn("gomme-paume").textContent).toBe(PALM_ERASER_LABELS.on);
    expect(r.container.querySelector('button[data-reglage="cadre"]')).toBeNull();
    fireEvent.click(btn("gomme-paume"));
    expect(palmEraser.palmEraser()).toBe(false);
    expect(btn("gomme-paume").textContent).toBe(PALM_ERASER_LABELS.off);
    fireEvent.click(btn("gomme-paume"));
    expect(palmEraser.palmEraser()).toBe(true);
    expect(btn("gomme-paume").textContent).toBe(PALM_ERASER_LABELS.on);
  });
  it("OG25 gomme-paume : un changement venu d'ailleurs (Ctrl+Maj+H) est suivi", () => {
    const palmEraser = createDeviceSettings(null);
    const { btn } = setup({ palmEraser });
    palmEraser.setPalmEraser(false);
    expect(btn("gomme-paume").textContent).toBe(PALM_ERASER_LABELS.off);
  });
});

describe("SettingsPanel : design des îlots (OG39)", () => {
  const both = () => setup({ device: createDeviceSettings(null), palmEraser: createDeviceSettings(null) });

  it("OG39 sections : « Stylet et doigt », « Lecture du texte », « Pages web », « Affichage de l'encre », « Annotation », chacune titrée avec une icône Lucide connue", () => {
    const { r } = both();
    const heads = [...r.container.querySelectorAll<HTMLElement>("#reglages .rb-set-h")];
    expect(heads.map((h) => h.textContent)).toEqual(["Stylet et doigt", "Lecture du texte", "Pages web", "Annotation", "Barres", "Affichage de l'encre", "Essais de fluidité"]);
    for (const h of heads) {
      const icon = h.querySelector("svg.rb-icon")?.getAttribute("data-icon") ?? "";
      expect(Object.hasOwn(ICONS, icon), icon).toBe(true);
    }
    for (const svg of r.container.querySelectorAll("#reglages svg")) expect(svg.getAttribute("viewBox")).toBe(ICON_VIEWBOX);
  });

  it("OG39 sections : chaque réglage dans sa section, dans l'ordre", () => {
    const { r } = both();
    const keys = (sec: string) => [...r.container.querySelectorAll(`#reglages [data-section="${sec}"] [data-reglage]`)].map((b) => b.getAttribute("data-reglage"));
    expect(keys("saisie")).toEqual(["finger", "palm", "gomme-paume"]);
    expect(keys("rendu")).toEqual(["prediction"]);
    expect(keys("essais")).toEqual(["inkTrail", "webgl", "liveBox", "opaqueScene", "inkAlpha", "boundedSurface", "fullscreen", "gesturePreview"]);
    expect(keys("annotation")).toEqual(["cadre"]);
  });

  it("OG39 sections : sans device, aucune section Annotation ; sans palmEraser, la section saisie garde Doigt et Paume", () => {
    const { r } = setup();
    expect(r.container.querySelector('#reglages [data-section="annotation"]')).toBeNull();
    expect([...r.container.querySelectorAll('#reglages [data-section="saisie"] [data-reglage]')].map((b) => b.getAttribute("data-reglage"))).toEqual(["finger", "palm"]);
  });

  it("OG39 rangée : nom et valeur séparés, texte complet inchangé", () => {
    const { btn } = setup();
    expect(btn("finger").querySelector(".rb-set-name")?.textContent).toBe("Le doigt");
    expect(btn("finger").querySelector(".rb-set-val")?.textContent).toBe("déplace la page");
    expect(btn("finger").textContent).toBe("Le doigt : déplace la page");
    expect(btn("webgl").querySelector(".rb-set-name")?.textContent).toBe("Trait en cours par WebGL2");
    expect(btn("webgl").querySelector(".rb-set-val")?.textContent).toBe("éteint");
  });

  it("OG39 interrupteurs : gomme-paume et cadre en role=switch, aria-checked suit le réglage", () => {
    const palmEraser = createDeviceSettings(null);
    const device = createDeviceSettings(null);
    const { btn } = setup({ device, palmEraser });
    for (const k of ["gomme-paume", "cadre"]) {
      expect(btn(k).getAttribute("role")).toBe("switch");
      expect(btn(k).getAttribute("aria-checked")).toBe("true");
      expect(btn(k).querySelector(".rb-set-knob")).not.toBeNull();
    }
    fireEvent.click(btn("gomme-paume"));
    expect(btn("gomme-paume").getAttribute("aria-checked")).toBe("false");
    device.setFrame(false);
    expect(btn("cadre").getAttribute("aria-checked")).toBe("false");
    expect(btn("palm").getAttribute("role")).toBeNull();
    expect(btn("gomme-paume").querySelector(".rb-set-val")?.getAttribute("aria-hidden")).toBe("true");
    expect(btn("palm").querySelector(".rb-set-val")?.hasAttribute("aria-hidden")).toBe(false);
  });

  it("OG39 rechargement : É3 et É4 portent l'icône « reset » et la note visible du rechargement", () => {
    const { r, btn } = setup();
    const hint = r.container.querySelector<HTMLElement>("#reglages-recharge");
    expect(hint?.textContent).toBe("Recharge la page : le dessin en cours est perdu");
    for (const k of ["inkTrail", "webgl"]) {
      expect(btn(k).querySelector('svg[data-icon="reset"]')).not.toBeNull();
      expect(btn(k).getAttribute("aria-describedby")).toBe("reglages-recharge");
    }
    for (const k of ["finger", "palm", "prediction"]) expect(btn(k).querySelector("svg")).toBeNull();
  });

  it("OG39 notes : vides, aucun paragraphe d'avertissement montré ; données, montrées", () => {
    expect(setup().r.container.querySelector("#echelons-notes")?.hasAttribute("hidden")).toBe(true);
    expect(setup({ notes: ["a"] }).r.container.querySelector("#echelons-notes")?.hasAttribute("hidden")).toBe(false);
  });
});

describe("settings.css (OG39)", () => {
  const css = readFileSync(join(__dirname, "settings.css"), "utf8").replace(/\s+/g, " ");
  it("piste coupée de l'interrupteur en gris lisible (3:1 au moins), jamais en gris 300", () => {
    expect(css).toMatch(/\.rb-set-knob \{[^}]*background: var\(--rf-text-muted-aa\)/);
  });
  it("rangées à 44 px au moins (cible tactile), jetons de la charte seulement", () => {
    expect(css).toMatch(/\.rb-set-row \{[^}]*min-block-size: 44px/);
    const colors = css.replace(/\/\*.*?\*\//g, "").match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    expect(colors).toEqual([]);
  });
});

describe("SettingsPanel : langue du texte (OI77, D10)", () => {
  it("sans réglage d'appareil : aucune liste", () => {
    const { r } = setup();
    expect(r.container.querySelector('select[data-reglage="langue-texte"]')).toBeNull();
  });
  it("liste « Langue du texte » (Français, Anglais), 48 px ; le choix est gardé", () => {
    const palmEraser = createDeviceSettings(null);
    const { r } = setup({ palmEraser });
    const sel = r.container.querySelector<HTMLSelectElement>('select[data-reglage="langue-texte"]')!;
    expect(r.container.textContent).toContain("Langue du texte");
    expect([...sel.options].map((o) => o.textContent)).toEqual(["Français", "Anglais"]);
    expect(sel.value).toBe("fra");
    sel.value = "eng";
    fireEvent.change(sel);
    expect(palmEraser.textLanguage()).toBe("eng");
    const css = readFileSync(join(__dirname, "settings.css"), "utf8");
    expect(css).toMatch(/\.rb-set-select select\s*\{[^}]*block-size:\s*48px/);
  });
});

describe("SettingsPanel : sites autorisés (OJ41, T14 d'OI69)", () => {
  const input = (r: ReturnType<typeof setup>["r"]) => r.container.querySelector<HTMLInputElement>('input[data-reglage="site-nouveau"]')!;
  const add = (r: ReturnType<typeof setup>["r"], text: string) => {
    fireEvent.input(input(r), { target: { value: text } });
    fireEvent.click(r.container.querySelector<HTMLButtonElement>('button[data-reglage="site-ajouter"]')!);
  };
  it("sans réglage d'appareil : aucune section Pages web", () => {
    const { r } = setup();
    expect(r.container.querySelector('[data-section="pages-web"]')).toBeNull();
  });
  it("sites autorisés : ajouter, retirer, enregistré sous la clé", () => {
    const kv = new Map<string, string>();
    const device = createDeviceSettings({ getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => void kv.set(k, v), removeItem: (k) => void kv.delete(k) });
    const { r } = setup({ palmEraser: device });
    const sec = r.container.querySelector('[data-section="pages-web"]')!;
    expect(sec.querySelector("h3")?.textContent).toBe("Pages web");
    expect(sec.textContent).toContain("Aucune liste : toutes les pages web s'affichent.");
    add(r, "https://www.Wordwall.net/resource/12");
    add(r, "learningapps.org");
    expect(device.webSites()).toEqual(["wordwall.net", "learningapps.org"]);
    expect(kv.get(WEB_SITES_KEY)).toBe(JSON.stringify(["wordwall.net", "learningapps.org"]));
    expect(input(r).value).toBe("");
    expect(sec.textContent).not.toContain("Aucune liste");
    const remove = sec.querySelector<HTMLButtonElement>('button[data-reglage="site-retirer"][data-site="wordwall.net"]')!;
    expect(remove.getAttribute("aria-label")).toBe("Retirer wordwall.net");
    fireEvent.click(remove);
    expect(device.webSites()).toEqual(["learningapps.org"]);
  });
  it("un doublon et une adresse illisible ne s'ajoutent pas ; le message le dit", () => {
    const device = createDeviceSettings(null);
    const { r } = setup({ palmEraser: device });
    add(r, "wordwall.net");
    add(r, "wordwall.net");
    expect(device.webSites()).toEqual(["wordwall.net"]);
    add(r, "pas une adresse");
    expect(device.webSites()).toEqual(["wordwall.net"]);
    expect(r.container.querySelector('[data-section="pages-web"] [role="alert"]')?.textContent).toContain("adresse");
  });
  it("au clavier : Entrée dans le champ ajoute", () => {
    const device = createDeviceSettings(null);
    const { r } = setup({ palmEraser: device });
    fireEvent.input(input(r), { target: { value: "h5p.org" } });
    fireEvent.keyDown(input(r), { key: "Enter" });
    expect(device.webSites()).toEqual(["h5p.org"]);
  });
  it("liste illisible dans le stockage : liste vide", () => {
    const device = createDeviceSettings({ getItem: () => "{pas du json", setItem: () => {}, removeItem: () => {} });
    expect(device.webSites()).toEqual([]);
  });
});
