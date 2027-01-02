import { parseItemStyle, type ItemStyle } from "./engine/item-style";
import { DEFAULT_PREFS, type InstrumentPrefs } from "./instruments/model";
import type { KeyValue } from "./profile-store";
import { LANGUE_PAR_DEFAUT, LANGUES, type CodeLangue } from "./reconnaissance/langues";

// Réglages de l'appareil (cadrage design-l4, L4-14, Q4) : gardés sur le poste (stockage local), jamais dans le profil
// ni dans l'adresse. Patron du dossier partagé de la bibliothèque (`app/library.ts:374`) : `kv` injecté, `null` :
// mémoire seule. Clés `roomboard.<zone>.<réglage>`.

/** Cadre violet de l'annotation : « non » quand il est masqué ; absente (ou toute autre valeur) : affiché. */
export const FRAME_KEY = "roomboard.annotation.cadre";
const FRAME_HIDDEN = "non";

/** OG25 (déc. 25) : gomme automatique à la paume ; « non » quand elle est coupée ; absente (ou toute autre valeur) : active. */
export const PALM_ERASER_KEY = "roomboard.gomme.paume";
const PALM_ERASER_OFF = "non";

/** OV81 : avis de nouvelle version ; « non » quand il est coupé ; absente (ou toute autre valeur) : actif. */
export const UPDATE_NOTICE_KEY = "roomboard.version.prevenir";
const UPDATE_NOTICE_OFF = "non";

/** OT76 : son des dés ; « non » quand il est coupé ; absente (ou toute autre valeur) : allumé. */
export const DICE_SOUND_KEY = "roomboard.des.son";
const DICE_SOUND_OFF = "non";

/** OI77 (D10) : langue de la lecture du texte (`fra` ou `eng`) ; absente ou inconnue : français. */
export const TEXT_LANGUAGE_KEY = "roomboard.texte.langue";
function parseTextLanguage(raw: string | null): CodeLangue {
  return LANGUES.find((l) => l.code === raw)?.code ?? LANGUE_PAR_DEFAUT;
}

/** OJ41 (T14 d'OI69) : sites autorisés pour les pages web, JSON `string[]` d'hôtes ; absente ou illisible : liste vide (tout permis). */
export const WEB_SITES_KEY = "roomboard.pages-web.sites";
export function readWebSites(kv: KeyValue | null): string[] {
  try {
    const v: unknown = JSON.parse(kv?.getItem(WEB_SITES_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x !== "") : [];
  } catch {
    return [];
  }
}

/** OT35 (S4) : barre d'outils en bas ; « bas » quand elle y est, absente (ou toute autre valeur) : à la place du profil. */
export const BAR_LOW_KEY = "roomboard.barre-outils";
const BAR_LOW = "bas";

/** OT37 (C18) : symboles de maths montrés pendant la frappe ; « oui » quand ils le sont, absente : cachés. */
export const MATH_SYMBOLS_KEY = "roomboard.symboles-maths";
const MATH_SYMBOLS_ON = "oui";
/** OT93 : code de la monnaie choisie dans l'outil Monnaie ; absente : l'euro. */
export const CURRENCY_KEY = "roomboard.monnaie";

/** OG11 (déc. 23) : style courant commun aux outils (`ItemStyle`), JSON ; illisible : style par défaut (null). */
export const ITEM_STYLE_KEY = "roomboard.style-courant";

/** OH45 (DA-6) : réglages des instruments de maths (calage, équerre, demi-cercle, forme du tracé, unité), JSON ; jamais la
 *  place d'un instrument. Illisible : défauts, champ par champ. */
export const INSTRUMENTS_KEY = "roomboard.instruments";
export function parseInstrumentPrefs(raw: string | null): InstrumentPrefs {
  if (raw === null) return DEFAULT_PREFS;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return DEFAULT_PREFS;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return DEFAULT_PREFS;
  const o = v as Record<string, unknown>;
  const d = DEFAULT_PREFS;
  return {
    snap: typeof o.snap === "boolean" ? o.snap : d.snap,
    square: o.square === "45" || o.square === "30-60" ? o.square : d.square,
    half: typeof o.half === "boolean" ? o.half : d.half,
    shape: o.shape === "arc" || o.shape === "sector" || o.shape === "closed-arc" ? o.shape : d.shape,
    unit: o.unit === "cm" || o.unit === "cases" ? o.unit : d.unit,
  };
}
export function readInstrumentPrefs(kv: KeyValue | null): InstrumentPrefs {
  try {
    return parseInstrumentPrefs(kv?.getItem(INSTRUMENTS_KEY) ?? null);
  } catch {
    return DEFAULT_PREFS;
  }
}
export function writeInstrumentPrefs(kv: KeyValue | null, p: InstrumentPrefs): boolean {
  if (kv === null) return false;
  try {
    kv.setItem(INSTRUMENTS_KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

/** OG23 : sections du panneau d'options ouvertes ou repliées par l'utilisateur, JSON objet de booléens ; illisible : `{}`. */
export const OPTION_SECTIONS_KEY = "roomboard.options-sections";
type Sections = Readonly<Partial<Record<string, boolean>>>;
function parseSections(raw: string | null): Sections {
  if (raw === null) return {};
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, x] of Object.entries(v)) if (typeof x === "boolean") out[k] = x;
  return out;
}

/** design-l2 (L2-7, DA-L2-3) : position et repli d'un îlot, par profil et par barre, sur le poste ; jamais dans le
 *  profil (format `.rbprofile` inchangé). Valeur : JSON `{ "x", "y", "collapsed" }`, champs facultatifs. */
export const ISLAND_KEY_PREFIX = "roomboard.ilot.";
/** Chaque partie encodée (`encodeURIComponent`) : un identifiant avec espace ou barre oblique reste une seule partie. Un demi-codet
 *  isolé, qui la ferait lever, est remplacé (OS10, H17). */
const part = (s: string): string => encodeURIComponent(s.replace(/\p{Surrogate}/gu, "\uFFFD")).replaceAll(".", "%2E");
export const islandKey = (profileId: string, barId: string): string => `${ISLAND_KEY_PREFIX}${part(profileId)}.${part(barId)}`;

/** `at` null : aucune position (îlot dans sa voie) ; `collapsed` null : état de départ du profil. */
export interface IslandState {
  readonly at: { readonly x: number; readonly y: number } | null;
  readonly collapsed: boolean | null;
  /** OI61 D5 : orientation gardée d'une barre de boutons ; absente : celle de départ. */
  readonly orient?: "h" | "v" | null;
  /** OT85 : bord où une barre debout a été lâchée ; absent : aucun. */
  readonly side?: "start" | "end";
}
export const NO_ISLAND: IslandState = Object.freeze({ at: null, collapsed: null });

/** personnalisation-1a (T2) : onglet et taille des vignettes de la barre latérale, sur le poste ; JSON `{ "tab", "thumb" }`. */
export const SIDEBAR_KEY = "roomboard.laterale";
export interface SidebarState {
  readonly tab: "pages" | "calques";
  readonly thumb: "s" | "m" | "l";
  /** OI60 : largeur du contenu de la barre, en px CSS (`SIDEBAR_WIDTH_MIN` à `SIDEBAR_WIDTH_MAX`) ; absente : défaut. */
  readonly width?: number;
}
/** OI60 : bornes et défaut de la largeur de la barre latérale (px CSS). */
export const SIDEBAR_WIDTH_MIN = 196;
export const SIDEBAR_WIDTH_DEFAULT = 216;
export const SIDEBAR_WIDTH_MAX = 480;
const SIDEBAR_DEFAULT: SidebarState = Object.freeze({ tab: "pages", thumb: "m" });
const SIDEBAR_TABS: readonly string[] = ["pages", "calques"];
const SIDEBAR_THUMBS: readonly string[] = ["s", "m", "l"];

/** Lecture champ par champ : un champ illisible prend sa valeur par défaut. */
function parseSidebar(raw: string | null): SidebarState {
  if (raw === null) return SIDEBAR_DEFAULT;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return SIDEBAR_DEFAULT;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return SIDEBAR_DEFAULT;
  const o = v as Record<string, unknown>;
  const tab = typeof o["tab"] === "string" && SIDEBAR_TABS.includes(o["tab"]) ? (o["tab"] as SidebarState["tab"]) : SIDEBAR_DEFAULT.tab;
  const thumb = typeof o["thumb"] === "string" && SIDEBAR_THUMBS.includes(o["thumb"]) ? (o["thumb"] as SidebarState["thumb"]) : SIDEBAR_DEFAULT.thumb;
  const w = o["width"];
  return finite(w) && Math.round(w) >= SIDEBAR_WIDTH_MIN && Math.round(w) <= SIDEBAR_WIDTH_MAX ? { tab, thumb, width: Math.round(w) } : { tab, thumb };
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Lecture champ par champ ; tout ce qui est illisible est absent (L2-7). */
function parseIsland(raw: string | null): IslandState {
  if (raw === null) return NO_ISLAND;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return NO_ISLAND;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return NO_ISLAND;
  const o = v as Record<string, unknown>;
  const x = o["x"];
  const y = o["y"];
  const c = o["collapsed"];
  const at = finite(x) && finite(y) ? { x: Math.round(x), y: Math.round(y) } : null;
  const collapsed = typeof c === "boolean" ? c : null;
  const orient = o["orient"] === "h" || o["orient"] === "v" ? o["orient"] : null;
  if (at === null && collapsed === null && orient === null) return NO_ISLAND;
  const side = o["side"] === "start" || o["side"] === "end" ? o["side"] : null;
  return { at, collapsed, ...(orient === null ? {} : { orient }), ...(side === null ? {} : { side }) };
}

/** JSON à écrire, px entiers ; null : rien à garder (clé retirée). */
function islandText(s: IslandState): string | null {
  const orient = s.orient === "h" || s.orient === "v" ? s.orient : null;
  if (s.at === null && s.collapsed === null && orient === null) return null;
  return JSON.stringify({
    ...(s.at !== null ? { x: Math.round(s.at.x), y: Math.round(s.at.y) } : {}),
    ...(s.collapsed !== null ? { collapsed: s.collapsed } : {}),
    ...(orient !== null ? { orient } : {}),
    ...(s.side === "start" || s.side === "end" ? { side: s.side } : {}),
  });
}

export interface DeviceSettings {
  /** Cadre de l'annotation affiché (L4-12). */
  frame(): boolean;
  /** Vrai si le choix est gardé sur l'appareil ; faux : mémoire seule (aucun stockage, ou stockage qui refuse). */
  setFrame(on: boolean): boolean;
  /** OG25 (déc. 25) : gomme automatique à la paume active. */
  palmEraser(): boolean;
  /** Vrai si le choix est gardé sur l'appareil ; faux : mémoire seule. Prévient `onChange` (comme `setFrame`). */
  setPalmEraser(on: boolean): boolean;
  /** OT35 (S4) : barre d'outils en bas. */
  barLow(): boolean;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Prévient `onChange`. */
  setBarLow(on: boolean): boolean;
  /** OT76 : son des dés allumé. */
  diceSound(): boolean;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Prévient `onChange`. */
  setDiceSound(on: boolean): boolean;
  /** OV81 : prévenir quand une nouvelle version existe. */
  updateNotice(): boolean;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Prévient `onChange`. */
  setUpdateNotice(on: boolean): boolean;
  /** OT37 (C18) : symboles de maths montrés pendant la frappe. */
  mathSymbols(): boolean;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Prévient `onChange`. */
  setMathSymbols(on: boolean): boolean;
  /** OT93 : code de la monnaie choisie (`currencies.ts`), lu tel quel ; null : aucun choix gardé. */
  currency(): string | null;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Ne déclenche pas `onChange`. */
  setCurrency(code: string): boolean;
  /** OI77 (D10) : langue de la lecture du texte. */
  textLanguage(): CodeLangue;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Prévient `onChange`. */
  setTextLanguage(l: CodeLangue): boolean;
  /** design-l2 (L2-7) : position et repli de l'îlot `barId` du profil `profileId` ; illisible : NO_ISLAND. */
  island(profileId: string, barId: string): IslandState;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Ne déclenche pas `onChange`. */
  setIsland(profileId: string, barId: string, s: IslandState): boolean;
  /** OG11 (déc. 23) : style courant gardé ; null : rien de gardé ou illisible (style par défaut). */
  itemStyle(): ItemStyle | null;
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Ne déclenche pas `onChange`. */
  setItemStyle(s: ItemStyle): boolean;
  /** personnalisation-1a (T2) : onglet et vignettes de la barre latérale ; rien ou illisible : `{ tab: "pages", thumb: "m" }`. */
  sidebar(): SidebarState;
  /** Gardé en mémoire, puis sur le poste s'il le permet. Ne déclenche pas `onChange` (comme `setIsland`). */
  setSidebar(s: SidebarState): void;
  /** OG23 : sections du panneau d'options que l'utilisateur a ouvertes ou repliées ; rien ou illisible : `{}`. */
  optionSections(): Sections;
  /** Écrit la seule clé touchée. Vrai si gardé sur l'appareil ; faux : mémoire seule. Ne déclenche pas `onChange`. */
  setOptionSection(key: string, open: boolean): boolean;
  /** OJ41 (T14 d'OI69) : hôtes des sites autorisés pour les pages web ; liste vide : tout permis. */
  webSites(): readonly string[];
  /** Vrai si gardé sur l'appareil ; faux : mémoire seule. Prévient `onChange`. */
  setWebSites(sites: readonly string[]): boolean;
  /** OH45 (DA-6) : réglages des instruments ; rien ou illisible : défauts. */
  instruments(): InstrumentPrefs;
  /** Gardé en mémoire, puis sur le poste s'il le permet (vrai) ; faux : mémoire seule. Ne déclenche pas `onChange`. */
  setInstruments(p: InstrumentPrefs): boolean;
  onChange(cb: () => void): () => void;
  /** OU3 : relit le stockage après une restauration, et prévient `onChange`. */
  reload(): void;
}

/** Réglage d'appareil booléen : vrai par défaut, la valeur « coupée » écrite sous `key` quand il est faux. */
function readFlag(kv: KeyValue | null, key: string, off: string): boolean {
  try {
    return kv?.getItem(key) !== off;
  } catch {
    return true;
  }
}

/** Garde `on` sous `key` (clé retirée si vrai, `off` écrit sinon) ; faux quand le stockage refuse. */
function keepFlag(kv: KeyValue | null, key: string, off: string, on: boolean): boolean {
  if (kv === null) return false;
  try {
    if (on) kv.removeItem(key);
    else kv.setItem(key, off);
    return true;
  } catch {
    return false;
  }
}

export function createDeviceSettings(kv: KeyValue | null): DeviceSettings {
  let frame = readFlag(kv, FRAME_KEY, FRAME_HIDDEN);
  let palmEraser = readFlag(kv, PALM_ERASER_KEY, PALM_ERASER_OFF);
  let barLow = !readFlag(kv, BAR_LOW_KEY, BAR_LOW);
  let diceSound = readFlag(kv, DICE_SOUND_KEY, DICE_SOUND_OFF);
  let updateNotice = readFlag(kv, UPDATE_NOTICE_KEY, UPDATE_NOTICE_OFF);
  let mathSymbols = !readFlag(kv, MATH_SYMBOLS_KEY, MATH_SYMBOLS_ON);
  const readCurrency = (): string | null => {
    try {
      return kv?.getItem(CURRENCY_KEY) ?? null;
    } catch {
      return null;
    }
  };
  let currency = readCurrency();
  const readLanguage = (): CodeLangue => {
    try {
      return parseTextLanguage(kv?.getItem(TEXT_LANGUAGE_KEY) ?? null);
    } catch {
      return LANGUE_PAR_DEFAUT;
    }
  };
  let textLanguage = readLanguage();
  let webSites = readWebSites(kv);
  const listeners = new Set<() => void>();
  const islands = new Map<string, IslandState>();
  /** Style courant écrit dans cette séance (gardé même si le stockage refuse) ; undefined : lire le stockage. */
  let item: ItemStyle | null | undefined;
  let sidebar: SidebarState | null = null;
  let sections: Sections | null = null;
  let instruments: InstrumentPrefs | null = null;
  return {
    frame: () => frame,
    setFrame(on) {
      frame = on;
      const kept = keepFlag(kv, FRAME_KEY, FRAME_HIDDEN, on);
      for (const cb of [...listeners]) cb();
      return kept;
    },
    palmEraser: () => palmEraser,
    setPalmEraser(on) {
      palmEraser = on;
      const kept = keepFlag(kv, PALM_ERASER_KEY, PALM_ERASER_OFF, on);
      for (const cb of [...listeners]) cb();
      return kept;
    },
    barLow: () => barLow,
    setBarLow(on) {
      barLow = on;
      const kept = keepFlag(kv, BAR_LOW_KEY, BAR_LOW, !on);
      for (const cb of [...listeners]) cb();
      return kept;
    },
    diceSound: () => diceSound,
    setDiceSound(on) {
      diceSound = on;
      const kept = keepFlag(kv, DICE_SOUND_KEY, DICE_SOUND_OFF, on);
      for (const cb of [...listeners]) cb();
      return kept;
    },
    updateNotice: () => updateNotice,
    setUpdateNotice(on) {
      updateNotice = on;
      const kept = keepFlag(kv, UPDATE_NOTICE_KEY, UPDATE_NOTICE_OFF, on);
      for (const cb of [...listeners]) cb();
      return kept;
    },
    mathSymbols: () => mathSymbols,
    setMathSymbols(on) {
      mathSymbols = on;
      const kept = keepFlag(kv, MATH_SYMBOLS_KEY, MATH_SYMBOLS_ON, !on);
      for (const cb of [...listeners]) cb();
      return kept;
    },
    currency: () => currency,
    setCurrency(code) {
      currency = code;
      try {
        kv?.setItem(CURRENCY_KEY, code);
        return kv !== null;
      } catch {
        return false;
      }
    },
    textLanguage: () => textLanguage,
    setTextLanguage(l) {
      textLanguage = parseTextLanguage(l);
      let kept = false;
      if (kv !== null) {
        try {
          kv.setItem(TEXT_LANGUAGE_KEY, textLanguage);
          kept = true;
        } catch {
          kept = false;
        }
      }
      for (const cb of [...listeners]) cb();
      return kept;
    },
    island(profileId, barId) {
      const key = islandKey(profileId, barId);
      const mem = islands.get(key);
      if (mem !== undefined) return mem;
      try {
        return parseIsland(kv?.getItem(key) ?? null);
      } catch {
        return NO_ISLAND;
      }
    },
    setIsland(profileId, barId, s) {
      const key = islandKey(profileId, barId);
      const text = islandText(s);
      islands.set(key, parseIsland(text));
      if (kv === null) return false;
      try {
        if (text === null) kv.removeItem(key);
        else kv.setItem(key, text);
        return true;
      } catch {
        return false;
      }
    },
    itemStyle() {
      if (item !== undefined) return item;
      try {
        return parseItemStyle(kv?.getItem(ITEM_STYLE_KEY) ?? null);
      } catch {
        return null;
      }
    },
    setItemStyle(s) {
      const text = JSON.stringify(s);
      item = parseItemStyle(text);
      if (kv === null) return false;
      try {
        kv.setItem(ITEM_STYLE_KEY, text);
        return true;
      } catch {
        return false;
      }
    },
    webSites() {
      return webSites;
    },
    setWebSites(sites) {
      webSites = [...sites];
      for (const cb of [...listeners]) cb();
      if (kv === null) return false;
      try {
        if (webSites.length === 0) kv.removeItem(WEB_SITES_KEY);
        else kv.setItem(WEB_SITES_KEY, JSON.stringify(webSites));
        return true;
      } catch {
        return false;
      }
    },
    instruments() {
      return instruments ?? readInstrumentPrefs(kv);
    },
    setInstruments(p) {
      instruments = parseInstrumentPrefs(JSON.stringify(p));
      return writeInstrumentPrefs(kv, instruments);
    },
    sidebar() {
      if (sidebar !== null) return sidebar;
      try {
        return parseSidebar(kv?.getItem(SIDEBAR_KEY) ?? null);
      } catch {
        return SIDEBAR_DEFAULT;
      }
    },
    setSidebar(s) {
      sidebar = parseSidebar(JSON.stringify({ tab: s.tab, thumb: s.thumb, width: s.width }));
      try {
        kv?.setItem(SIDEBAR_KEY, JSON.stringify(sidebar));
      } catch {
        // Stockage qui refuse : mémoire seule.
      }
    },
    optionSections() {
      if (sections !== null) return sections;
      try {
        return parseSections(kv?.getItem(OPTION_SECTIONS_KEY) ?? null);
      } catch {
        return {};
      }
    },
    setOptionSection(key, open) {
      let base: Sections;
      try {
        base = sections ?? parseSections(kv?.getItem(OPTION_SECTIONS_KEY) ?? null);
      } catch {
        base = sections ?? {};
      }
      sections = { ...base, [key]: open };
      if (kv === null) return false;
      try {
        kv.setItem(OPTION_SECTIONS_KEY, JSON.stringify(sections));
        return true;
      } catch {
        return false;
      }
    },
    reload() {
      frame = readFlag(kv, FRAME_KEY, FRAME_HIDDEN);
      palmEraser = readFlag(kv, PALM_ERASER_KEY, PALM_ERASER_OFF);
      barLow = !readFlag(kv, BAR_LOW_KEY, BAR_LOW);
      diceSound = readFlag(kv, DICE_SOUND_KEY, DICE_SOUND_OFF);
      updateNotice = readFlag(kv, UPDATE_NOTICE_KEY, UPDATE_NOTICE_OFF);
      mathSymbols = !readFlag(kv, MATH_SYMBOLS_KEY, MATH_SYMBOLS_ON);
      textLanguage = readLanguage();
      currency = readCurrency();
      webSites = readWebSites(kv);
      item = undefined;
      sidebar = null;
      sections = null;
      instruments = null;
      for (const cb of [...listeners]) cb();
    },
    onChange(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

/** Secret de l'installation pour la marque d'origine des éléments web (DA-7) : jamais lu par un cadre, jamais écrit dans un fichier. */
export const BLOC_SECRET_KEY = "roomboard.bloc.secret";
