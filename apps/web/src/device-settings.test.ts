import { describe, expect, it, vi } from "vitest";
import { createDeviceSettings, FRAME_KEY, INSTRUMENTS_KEY, ITEM_STYLE_KEY, parseInstrumentPrefs, readInstrumentPrefs, writeInstrumentPrefs, NO_ISLAND, OPTION_SECTIONS_KEY, islandKey, PALM_ERASER_KEY, SIDEBAR_KEY, TEXT_LANGUAGE_KEY } from "./device-settings";
import { DEFAULT_ITEM_STYLE } from "./engine/item-style";
import { DEFAULT_PREFS } from "./instruments/model";
import type { KeyValue } from "./profile-store";

function memoryKv(init: Record<string, string> = {}): KeyValue & { readonly map: Map<string, string> } {
  const map = new Map(Object.entries(init));
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}
const throwing: KeyValue = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
  removeItem: () => {
    throw new Error("SecurityError");
  },
};

describe("réglages de l'appareil (design-l4, L4-14)", () => {
  it("réglages de l'appareil : clé roomboard.annotation.cadre ; absente : cadre affiché", () => {
    expect(FRAME_KEY).toBe("roomboard.annotation.cadre");
    expect(createDeviceSettings(memoryKv()).frame()).toBe(true);
  });
  it("réglages de l'appareil : masquer écrit « non », réafficher retire la clé ; relu par une nouvelle instance (rechargement)", () => {
    const kv = memoryKv();
    const s = createDeviceSettings(kv);
    expect(s.setFrame(false)).toBe(true);
    expect(kv.map.get(FRAME_KEY)).toBe("non");
    expect(createDeviceSettings(kv).frame()).toBe(false);
    expect(s.setFrame(true)).toBe(true);
    expect(kv.map.has(FRAME_KEY)).toBe(false);
    expect(createDeviceSettings(kv).frame()).toBe(true);
  });
  it("réglages de l'appareil : valeur inconnue (« oui », vide) : affiché", () => {
    expect(createDeviceSettings(memoryKv({ [FRAME_KEY]: "oui" })).frame()).toBe(true);
    expect(createDeviceSettings(memoryKv({ [FRAME_KEY]: "" })).frame()).toBe(true);
  });
  it("réglages de l'appareil : onChange prévenu à chaque setFrame ; désabonnement", () => {
    const s = createDeviceSettings(memoryKv());
    const cb = vi.fn();
    const off = s.onChange(cb);
    s.setFrame(false);
    s.setFrame(true);
    off();
    s.setFrame(false);
    expect(cb).toHaveBeenCalledTimes(2);
  });
  it("réglages de l'appareil : sans stockage (null) : mémoire seule, setFrame rend faux", () => {
    const s = createDeviceSettings(null);
    expect(s.frame()).toBe(true);
    expect(s.setFrame(false)).toBe(false);
    expect(s.frame()).toBe(false);
  });
  it("réglages de l'appareil : stockage qui lève : affiché par défaut, choix gardé en mémoire, setFrame rend faux, rien ne lève", () => {
    const s = createDeviceSettings(throwing);
    expect(s.frame()).toBe(true);
    expect(() => s.setFrame(false)).not.toThrow();
    expect(s.setFrame(false)).toBe(false);
    expect(s.frame()).toBe(false);
  });
});

describe("device-settings : îlots (design-l2 L2-7, DA-L2-3)", () => {
  const memoryKv = () => {
    const m = new Map<string, string>();
    return { m, kv: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } };
  };
  it("design-l2 L2-7 : clé roomboard.ilot.<profil>.<barre> ; rien d'enregistré : NO_ISLAND", () => {
    expect(islandKey("defaut", "outils")).toBe("roomboard.ilot.defaut.outils");
    expect(islandKey("a.b", "c")).not.toBe(islandKey("a", "b.c"));
    expect(islandKey("a.b", "c")).toBe("roomboard.ilot.a%2Eb.c");
    expect(createDeviceSettings(memoryKv().kv).island("defaut", "outils")).toEqual({ at: null, collapsed: null });
    expect(NO_ISLAND).toEqual({ at: null, collapsed: null });
  });
  it("design-l2 L2-7 : position et repli écrits en JSON entier, relus par un autre réglage (rechargement)", () => {
    const { m, kv } = memoryKv();
    expect(createDeviceSettings(kv).setIsland("defaut", "outils", { at: { x: 40.6, y: 200 }, collapsed: true })).toBe(true);
    expect(m.get("roomboard.ilot.defaut.outils")).toBe('{"x":41,"y":200,"collapsed":true}');
    expect(createDeviceSettings(kv).island("defaut", "outils")).toEqual({ at: { x: 41, y: 200 }, collapsed: true });
  });
  it("design-l2 L2-7 : champs facultatifs ; rien à garder : clé retirée", () => {
    const { m, kv } = memoryKv();
    const d = createDeviceSettings(kv);
    d.setIsland("defaut", "outils", { at: null, collapsed: false });
    expect(m.get("roomboard.ilot.defaut.outils")).toBe('{"collapsed":false}');
    d.setIsland("defaut", "outils", { at: null, collapsed: null });
    expect(m.has("roomboard.ilot.defaut.outils")).toBe(false);
    expect(d.island("defaut", "outils")).toEqual({ at: null, collapsed: null });
  });
  it("design-l2 L2-7 : valeur illisible ou partielle : absente, champ par champ, sans exception", () => {
    const { m, kv } = memoryKv();
    const read = (v: string) => {
      m.set("roomboard.ilot.p.b", v);
      return createDeviceSettings(kv).island("p", "b");
    };
    expect(read("{oops")).toEqual({ at: null, collapsed: null });
    expect(read("[1,2]")).toEqual({ at: null, collapsed: null });
    expect(read('"texte"')).toEqual({ at: null, collapsed: null });
    expect(read('{"x":1}')).toEqual({ at: null, collapsed: null });
    expect(read('{"x":"1","y":2,"collapsed":"oui"}')).toEqual({ at: null, collapsed: null });
    expect(read('{"collapsed":true}')).toEqual({ at: null, collapsed: true });
    expect(read('{"x":3.4,"y":-2.6}')).toEqual({ at: { x: 3, y: -3 }, collapsed: null });
  });
  it("design-l2 L2-7 : par profil et par barre", () => {
    const { kv } = memoryKv();
    const d = createDeviceSettings(kv);
    d.setIsland("defaut", "outils", { at: { x: 1, y: 2 }, collapsed: null });
    expect(d.island("simple", "outils")).toEqual({ at: null, collapsed: null });
    expect(d.island("defaut", "pages")).toEqual({ at: null, collapsed: null });
  });
  it("design-l2 L2-7 : sans stockage : mémoire seule, setIsland rend faux", () => {
    const d = createDeviceSettings(null);
    expect(d.setIsland("defaut", "outils", { at: { x: 5, y: 6 }, collapsed: true })).toBe(false);
    expect(d.island("defaut", "outils")).toEqual({ at: { x: 5, y: 6 }, collapsed: true });
  });
  it("design-l2 L2-7 : stockage qui refuse l'écriture ou la lecture : faux, mémoire gardée, aucune exception", () => {
    const boom = () => {
      throw new Error("quota");
    };
    const d = createDeviceSettings({ getItem: boom, setItem: boom, removeItem: boom });
    expect(d.island("defaut", "outils")).toEqual({ at: null, collapsed: null });
    expect(d.setIsland("defaut", "outils", { at: { x: 1, y: 1 }, collapsed: null })).toBe(false);
    expect(d.island("defaut", "outils")).toEqual({ at: { x: 1, y: 1 }, collapsed: null });
  });
  it("design-l2 : onChange inchangé : setIsland ne le déclenche pas, le cadre si", () => {
    const d = createDeviceSettings(null);
    let n = 0;
    d.onChange(() => n++);
    d.setIsland("defaut", "outils", { at: { x: 1, y: 1 }, collapsed: null });
    expect(n).toBe(0);
    d.setFrame(false);
    expect(n).toBe(1);
  });
});

describe("design-l2 T11 : clé d'îlot", () => {
  it("design-l2 T11 (discrimine) : chaque partie de la clé est encodée (encodeURIComponent)", () => {
    expect(islandKey("mon profil", "outils/a")).toBe("roomboard.ilot.mon%20profil.outils%2Fa");
    expect(islandKey("defaut", "outils")).toBe("roomboard.ilot.defaut.outils");
  });
  it("identifiant à demi-codet isolé : une clé, jamais d'exception (OS10, H17)", () => {
    expect(createDeviceSettings(null).island("x\ud800", "outils")).toEqual(NO_ISLAND);
    expect(islandKey("chat 🐱", "outils")).toBe("roomboard.ilot.chat%20%F0%9F%90%B1.outils");
  });
});

describe("device-settings : style courant (OG11 déc. 23)", () => {
  const dashed = { ...DEFAULT_ITEM_STYLE, color: "#1d4ed8", strokeStyle: "dashed" as const, opacity: 40 };
  it("style courant relu : clé roomboard.style-courant, relue par une nouvelle instance (rechargement)", () => {
    expect(ITEM_STYLE_KEY).toBe("roomboard.style-courant");
    const kv = memoryKv();
    expect(createDeviceSettings(kv).itemStyle()).toBeNull();
    expect(createDeviceSettings(kv).setItemStyle(dashed)).toBe(true);
    expect(kv.map.has(ITEM_STYLE_KEY)).toBe(true);
    expect(createDeviceSettings(kv).itemStyle()).toEqual(dashed);
  });
  it("style courant illisible : défaut (null), aucune exception", () => {
    for (const raw of ["{", "null", "[]", JSON.stringify({ ...dashed, width: -1 }), JSON.stringify({ ...dashed, color: "" })]) {
      expect(createDeviceSettings(memoryKv({ [ITEM_STYLE_KEY]: raw })).itemStyle()).toBeNull();
    }
    const s = createDeviceSettings(throwing);
    expect(() => s.itemStyle()).not.toThrow();
    expect(s.itemStyle()).toBeNull();
    expect(() => s.setItemStyle(dashed)).not.toThrow();
    expect(s.setItemStyle(dashed)).toBe(false);
  });
  it("style courant sans stockage : setItemStyle rend faux", () => {
    expect(createDeviceSettings(null).setItemStyle(dashed)).toBe(false);
  });
});

describe("device-settings : barre latérale (personnalisation-1a T2)", () => {
  it("barre latérale : clé roomboard.laterale ; rien d'enregistré : onglet pages, vignettes m", () => {
    expect(SIDEBAR_KEY).toBe("roomboard.laterale");
    expect(createDeviceSettings(memoryKv()).sidebar()).toEqual({ tab: "pages", thumb: "m" });
    expect(createDeviceSettings(null).sidebar()).toEqual({ tab: "pages", thumb: "m" });
  });
  it("barre latérale : aller-retour, relu par une nouvelle instance (rechargement)", () => {
    const kv = memoryKv();
    const s = createDeviceSettings(kv);
    s.setSidebar({ tab: "calques", thumb: "l" });
    expect(s.sidebar()).toEqual({ tab: "calques", thumb: "l" });
    expect(JSON.parse(kv.map.get(SIDEBAR_KEY)!)).toEqual({ tab: "calques", thumb: "l" });
    expect(createDeviceSettings(kv).sidebar()).toEqual({ tab: "calques", thumb: "l" });
  });
  it("barre latérale : valeur illisible → défaut, champ par champ ; stockage qui lève : mémoire seule, rien ne lève", () => {
    for (const raw of ["{", "[]", "null", '"pages"', '{"tab":"x","thumb":"xl"}']) {
      expect(createDeviceSettings(memoryKv({ [SIDEBAR_KEY]: raw })).sidebar(), raw).toEqual({ tab: "pages", thumb: "m" });
    }
    expect(createDeviceSettings(memoryKv({ [SIDEBAR_KEY]: '{"tab":"calques","thumb":9}' })).sidebar()).toEqual({ tab: "calques", thumb: "m" });
    const s = createDeviceSettings(throwing);
    expect(s.sidebar()).toEqual({ tab: "pages", thumb: "m" });
    expect(() => s.setSidebar({ tab: "calques", thumb: "s" })).not.toThrow();
    expect(s.sidebar()).toEqual({ tab: "calques", thumb: "s" });
  });
});

describe("sections du panneau d'options (OG23, T2)", () => {
  it("optionSections : illisible = {}", () => {
    expect(OPTION_SECTIONS_KEY).toBe("roomboard.options-sections");
    expect(createDeviceSettings(memoryKv()).optionSections()).toEqual({});
    for (const raw of ["pas du json", "[1]", "null", "3"]) {
      expect(createDeviceSettings(memoryKv({ [OPTION_SECTIONS_KEY]: raw })).optionSections()).toEqual({});
    }
    expect(createDeviceSettings(throwing).optionSections()).toEqual({});
    expect(createDeviceSettings(memoryKv({ [OPTION_SECTIONS_KEY]: '{"a":true,"b":"x","c":false}' })).optionSections()).toEqual({ a: true, c: false });
  });
  it("setOptionSection écrit la seule clé touchée et la relit", () => {
    const kv = memoryKv();
    const s = createDeviceSettings(kv);
    expect(s.setOptionSection("strokeStyle", true)).toBe(true);
    expect(JSON.parse(kv.map.get(OPTION_SECTIONS_KEY)!)).toEqual({ strokeStyle: true });
    expect(s.setOptionSection("background", false)).toBe(true);
    expect(JSON.parse(kv.map.get(OPTION_SECTIONS_KEY)!)).toEqual({ strokeStyle: true, background: false });
    expect(createDeviceSettings(kv).optionSections()).toEqual({ strokeStyle: true, background: false });
  });
  it("stockage qui refuse : mémoire seule (rend false)", () => {
    const s = createDeviceSettings(throwing);
    expect(s.setOptionSection("layers", true)).toBe(false);
    expect(s.optionSections()).toEqual({ layers: true });
    expect(createDeviceSettings(null).setOptionSection("layers", true)).toBe(false);
  });
});

describe("OI77 (D12) : plus de réglage de proposition de lecture", () => {
  it("l'ancienne clé stockée sur le poste est ignorée : ni lue, ni écrite, aucun accesseur", () => {
    const kv = memoryKv();
    kv.map.set("roomboard.texte.proposer", "non");
    const s = createDeviceSettings(kv);
    expect(Object.keys(s).some((k) => /propos/i.test(k))).toBe(false);
    s.setPalmEraser(false);
    expect(kv.map.get("roomboard.texte.proposer")).toBe("non"); // laissée telle quelle
  });
});

describe("gomme automatique à la paume (OG25, déc. 25)", () => {
  it("OG25 gomme à la paume : clé roomboard.gomme.paume ; absente : active", () => {
    expect(PALM_ERASER_KEY).toBe("roomboard.gomme.paume");
    expect(createDeviceSettings(memoryKv()).palmEraser()).toBe(true);
  });
  it("OG25 gomme à la paume : couper écrit « non », rallumer retire la clé ; relu par une nouvelle instance (rechargement) ; onChange prévenu", () => {
    const kv = memoryKv();
    const s = createDeviceSettings(kv);
    const cb = vi.fn();
    s.onChange(cb);
    expect(s.setPalmEraser(false)).toBe(true);
    expect(kv.map.get(PALM_ERASER_KEY)).toBe("non");
    expect(s.palmEraser()).toBe(false);
    expect(createDeviceSettings(kv).palmEraser()).toBe(false);
    expect(s.setPalmEraser(true)).toBe(true);
    expect(kv.map.has(PALM_ERASER_KEY)).toBe(false);
    expect(createDeviceSettings(kv).palmEraser()).toBe(true);
    expect(cb).toHaveBeenCalledTimes(2);
  });
  it("OG25 gomme à la paume : valeur inconnue : active ; sans stockage ou stockage qui lève : mémoire seule, faux, rien ne lève", () => {
    expect(createDeviceSettings(memoryKv({ [PALM_ERASER_KEY]: "oui" })).palmEraser()).toBe(true);
    const mem = createDeviceSettings(null);
    expect(mem.setPalmEraser(false)).toBe(false);
    expect(mem.palmEraser()).toBe(false);
    const bad = createDeviceSettings(throwing);
    expect(bad.palmEraser()).toBe(true);
    expect(() => bad.setPalmEraser(false)).not.toThrow();
    expect(bad.palmEraser()).toBe(false);
    expect(bad.setPalmEraser(true)).toBe(false);
  });
  it("OG25 gomme à la paume : indépendante du cadre de l'annotation", () => {
    const kv = memoryKv();
    const s = createDeviceSettings(kv);
    s.setPalmEraser(false);
    expect(s.frame()).toBe(true);
    expect(kv.map.has(FRAME_KEY)).toBe(false);
  });
});

describe("réglages des instruments (OH45, DA-6)", () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
  };
  it("OH45 (DA-6) : parseInstrumentPrefs : rien ou illisible : défauts ; champs inconnus ou faux : défaut du champ", () => {
    expect(parseInstrumentPrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parseInstrumentPrefs("{")).toEqual(DEFAULT_PREFS);
    expect(parseInstrumentPrefs("[1]")).toEqual(DEFAULT_PREFS);
    expect(parseInstrumentPrefs(JSON.stringify({ snap: false, square: "30-60", half: "non", shape: "sector", unit: "cases" }))).toEqual({ snap: false, square: "30-60", half: true, shape: "sector", unit: "cases" });
    expect(parseInstrumentPrefs(JSON.stringify({ square: "60", unit: "mm" }))).toEqual(DEFAULT_PREFS);
  });
  it("OH45 (DA-6) : écrits sous roomboard.instruments, relus ; stockage refusé : défauts, faux", () => {
    const kv = memory();
    const p = { ...DEFAULT_PREFS, snap: false, square: "30-60" as const };
    expect(writeInstrumentPrefs(kv, p)).toBe(true);
    expect(kv.m.has(INSTRUMENTS_KEY)).toBe(true);
    expect(INSTRUMENTS_KEY).toBe("roomboard.instruments");
    expect(readInstrumentPrefs(kv)).toEqual(p);
    const broken = { getItem: () => { throw new Error("refus"); }, setItem: () => { throw new Error("refus"); }, removeItem: () => undefined };
    expect(readInstrumentPrefs(broken)).toEqual(DEFAULT_PREFS);
    expect(writeInstrumentPrefs(broken, p)).toBe(false);
    expect(writeInstrumentPrefs(null, p)).toBe(false);
  });
  it("OH45 (DA-6) : DeviceSettings.instruments : gardé en mémoire même sans stockage, relu après rechargement", () => {
    const none = createDeviceSettings(null);
    expect(none.setInstruments({ ...DEFAULT_PREFS, half: false })).toBe(false);
    expect(none.instruments().half).toBe(false);
    const kv = memory();
    createDeviceSettings(kv).setInstruments({ ...DEFAULT_PREFS, shape: "closed-arc" });
    expect(createDeviceSettings(kv).instruments().shape).toBe("closed-arc");
  });
});

describe("OI77 (D10) : langue du texte", () => {
  it("français par défaut ; valeur inconnue : défaut ; anglais gardé sous roomboard.texte.langue", () => {
    expect(TEXT_LANGUAGE_KEY).toBe("roomboard.texte.langue");
    expect(createDeviceSettings(memoryKv()).textLanguage()).toBe("fra");
    expect(createDeviceSettings(memoryKv({ [TEXT_LANGUAGE_KEY]: "klingon" })).textLanguage()).toBe("fra");
    expect(createDeviceSettings(memoryKv({ [TEXT_LANGUAGE_KEY]: "eng" })).textLanguage()).toBe("eng");
    const kv = memoryKv();
    const s = createDeviceSettings(kv);
    let n = 0;
    s.onChange(() => n++);
    expect(s.setTextLanguage("eng")).toBe(true);
    expect(s.textLanguage()).toBe("eng");
    expect(n).toBe(1);
    expect(createDeviceSettings(kv).textLanguage()).toBe("eng");
    expect(createDeviceSettings(null).setTextLanguage("eng")).toBe(false);
  });
});

describe("device-settings : orient d'un îlot (OI61 D5)", () => {
  it("setIsland puis island garde orient", () => {
    const kv = memoryKv();
    const d = createDeviceSettings(kv);
    const s = { at: { x: 10, y: 20 }, collapsed: true, orient: "v" as const };
    d.setIsland("p", "b", s);
    expect(createDeviceSettings(kv).island("p", "b")).toEqual(s);
  });
  it("OT85 : le bord où la barre a été lâchée est gardé ; illisible, il compte comme absent", () => {
    const m = new Map<string, string>();
    const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    createDeviceSettings(kv).setIsland("p", "b", { at: { x: 1, y: 2 }, collapsed: null, orient: "v", side: "end" });
    expect(createDeviceSettings(kv).island("p", "b")).toEqual({ at: { x: 1, y: 2 }, collapsed: null, orient: "v", side: "end" });
    m.set("roomboard.ilot.p.b", '{"x":10,"y":20,"side":"haut"}');
    expect(createDeviceSettings(kv).island("p", "b")).toEqual({ at: { x: 10, y: 20 }, collapsed: null });
  });
  it("parseIsland garde une valeur sans orient", () => {
    const kv = memoryKv();
    const m = kv.map;
    m.set("roomboard.ilot.p.b", '{"x":10,"y":20,"collapsed":false}');
    const r = createDeviceSettings(kv).island("p", "b");
    expect(r).toEqual({ at: { x: 10, y: 20 }, collapsed: false });
    expect(r.orient ?? null).toBeNull();
  });
  it("orient illisible compte comme absent", () => {
    const kv = memoryKv();
    const m = kv.map;
    m.set("roomboard.ilot.p.b", '{"x":10,"y":20,"collapsed":false,"orient":"diag"}');
    expect(createDeviceSettings(kv).island("p", "b")).toEqual({ at: { x: 10, y: 20 }, collapsed: false });
    m.set("roomboard.ilot.p.b", '{"x":10,"y":20,"orient":3}');
    expect(createDeviceSettings(kv).island("p", "b").orient ?? null).toBeNull();
  });
});

describe("OT35 (S4) : barre d'outils en bas", () => {
  it("OT37 (C18) : symboles de maths cachés au départ ; le choix tient au démarrage suivant", () => {
    const kv = memoryKv();
    const d = createDeviceSettings(kv);
    expect(d.mathSymbols()).toBe(false);
    expect(d.setMathSymbols(true)).toBe(true);
    expect(createDeviceSettings(kv).mathSymbols()).toBe(true);
    d.setMathSymbols(false);
    expect(createDeviceSettings(kv).mathSymbols()).toBe(false);
    expect(kv.map.size).toBe(0);
  });
  it("en haut par défaut ; le choix est gardé sur l'appareil et se retire", () => {
    const kv = memoryKv();
    expect(createDeviceSettings(kv).barLow()).toBe(false);
    expect(createDeviceSettings(kv).setBarLow(true)).toBe(true);
    expect(createDeviceSettings(kv).barLow()).toBe(true);
    createDeviceSettings(kv).setBarLow(false);
    expect(kv.map.has("roomboard.barre-outils")).toBe(false);
  });
  it("OT93 : aucune monnaie gardée au départ ; le choix tient au démarrage suivant, ou en mémoire si le stockage refuse", () => {
    const kv = memoryKv();
    const d = createDeviceSettings(kv);
    expect(d.currency()).toBeNull();
    expect(d.setCurrency("JPY")).toBe(true);
    expect(createDeviceSettings(kv).currency()).toBe("JPY");
    const none = createDeviceSettings(null);
    expect(none.setCurrency("GBP")).toBe(false);
    expect(none.currency()).toBe("GBP");
  });
  it("OT76 : son des dés allumé au départ ; coupé, il le reste sur l'appareil", () => {
    const kept = new Map<string, string>();
    const kv = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
    const d = createDeviceSettings(kv as never);
    expect(d.diceSound()).toBe(true);
    expect(d.setDiceSound(false)).toBe(true);
    expect(createDeviceSettings(kv as never).diceSound()).toBe(false);
    d.setDiceSound(true);
    expect(kept.size).toBe(0);
    expect(createDeviceSettings(null).setDiceSound(false)).toBe(false);
  });

  it("OU3 : reload relit chaque réglage écrit par une restauration, et prévient une fois", () => {
    const map = new Map<string, string>();
    const kv = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
    const d = createDeviceSettings(kv);
    d.setSidebar({ tab: "pages", thumb: "s" });
    d.setOptionSection("trait", true);
    d.setInstruments({ ...d.instruments(), unit: "cm" });
    let n = 0;
    d.onChange(() => n++);
    for (const [k, v] of [["annotation.cadre", "non"], ["des.son", "non"], ["symboles-maths", "oui"], ["texte.langue", "eng"], ["pages-web.sites", '["exemple.fr"]'], ["monnaie", "JPY"], ["laterale", '{"tab":"calques","thumb":"l"}'], ["options-sections", '{"fond":true}'], ["instruments", '{"unit":"cases"}']]) map.set(`roomboard.${k}`, v!);
    d.reload();
    expect([d.frame(), d.diceSound(), d.mathSymbols(), d.textLanguage(), d.webSites(), d.sidebar(), d.optionSections(), d.instruments().unit, d.currency(), n]).toEqual([false, false, true, "eng", ["exemple.fr"], { tab: "calques", thumb: "l" }, { fond: true }, "cases", "JPY", 1]);
  });
});
