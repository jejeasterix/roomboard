import { describe, expect, it } from "vitest";
import { PROFILES_KEY, createProfileStore, type KeyValue } from "./profile-store";
import { upgradeProfile } from "./profile-upgrade";
import { parseProfile, serializeProfile, type Profile } from "./toolbar";
import { ANNOTATION_PROFILE_JSON, BUILTIN_PROFILES, CATALOG_ADDITIONS, DEFAULT_PROFILE_JSON, PROFILE_CATALOG, SIMPLE_PROFILE_JSON } from "./toolbar-profiles";

function fakeKv(): KeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

/** Profil écrit comme en 0.1.0 : sans marque `catalog`, sans « Outils de classe » ni son séparateur. */
function withoutClassTools(json: Readonly<Record<string, unknown>>, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(json)) as Record<string, unknown> & { toolbars: { groups: { items: { id: string }[] }[] }[] };
  delete copy.catalog;
  for (const b of copy.toolbars) for (const g of b.groups) g.items = g.items.filter((it) => it.id !== "class-tools" && it.id !== "sep-classe");
  return { ...copy, ...extra };
}

const ids = (p: Profile, bar: string, group: string): string[] =>
  p.toolbars.find((b) => b.id === bar)!.groups.find((g) => g.id === group)!.items.map((it) => it.id);
const hasAction = (p: Profile, action: string): boolean => p.toolbars.some((b) => b.groups.some((g) => g.items.some((it) => it.action === action)));
const stored = (entries: unknown[]) => {
  const kv = fakeKv();
  kv.setItem(PROFILES_KEY, JSON.stringify(entries));
  return { kv, store: createProfileStore(kv, BUILTIN_PROFILES) };
};

describe("OI76 : profils enregistrés et boutons ajoutés depuis", () => {
  it("les profils livrés portent la version courante du catalogue, qui compte « Outils de classe »", () => {
    expect(CATALOG_ADDITIONS.flat()).toContain("class-tools");
    for (const b of BUILTIN_PROFILES) expect(b.catalog).toBe(PROFILE_CATALOG);
    expect(serializeProfile(BUILTIN_PROFILES[0]!).catalog).toBe(PROFILE_CATALOG);
  });

  it("copie de defaut enregistrée en 0.1.0 : relue avec « Outils de classe », à sa place", () => {
    const { store } = stored([withoutClassTools(DEFAULT_PROFILE_JSON, { label: "Ma copie" })]);
    const p = store.get("defaut")!;
    expect(p.label).toBe("Ma copie");
    expect(ids(p, "historique", "historique")).toEqual(["undo", "redo", "fit-page", "bar-low", "grid-toggle", "magnet", "sep-classe", "class-tools"]);
    expect(p.catalog).toBe(PROFILE_CATALOG);
  });

  /** « Simple » tel que livré en 0.1.0 (sans « Outils de classe » ni l'export des pages entières), copié par l'utilisateur. */
  const act = (id: string, label: string) => ({ id, kind: "action", action: id, label });
  const OLD_SIMPLE = {
    format: "roomboard-profile", schema: 1, id: "classe-cm2", label: "CM2", basedOn: "simple", interface: { buttonSize: "l" },
    toolbars: [
      { id: "outils", role: "tools", dock: "left", groups: [
        { id: "dessin", items: [{ id: "pen", kind: "tool", tool: "pen", label: "Stylo" }, { id: "hand", kind: "tool", tool: "hand", label: "Main" }] },
        { id: "vue", items: [{ id: "sep-2", kind: "separator", label: "" }, act("fit-page", "Ajuster la page"), act("profiles", "Profil")] },
        { id: "pages", items: [act("page-next", "Page suivante")] },
      ] },
      { id: "pages", role: "pages", dock: "floating", groups: [{ id: "pages", items: [act("page-add", "Ajouter une page"), act("export-pdf", "Exporter en PDF…"), act("export-iwb", "Copie .iwb")] }] },
    ],
    presets: {}, behavior: { startMode: "board", pageMode: "landscape" },
  };
  it("profil de l'utilisateur tiré de l'ancien simple : reçoit ses boutons aux places d'alors (fin du groupe vue, après l'export PDF)", () => {
    const p = stored([OLD_SIMPLE]).store.get("classe-cm2")!;
    expect(ids(p, "outils", "vue")).toEqual(["sep-2", "fit-page", "profiles", "class-tools"]);
    expect(ids(p, "pages", "pages")).toEqual(["page-add", "export-pdf", "export-pdf-pages", "export-iwb"]);
    expect(p.toolbars.map((b) => [b.id, b.dock])).toEqual([["outils", "left"], ["pages", "floating"]]);
  });

  it("OT37 : un profil personnel ne change pas : ni « Aimant », ni « Couleurs », ni neuf boutons", () => {
    const p = stored([{ ...OLD_SIMPLE, catalog: 5 }]).store.get("classe-cm2")!;
    expect(p.toolbars.flatMap((b) => b.groups.flatMap((g) => g.items.map((it) => it.id)))).toEqual(["pen", "hand", "sep-2", "fit-page", "profiles", "page-next", "page-add", "export-pdf", "export-iwb"]);
    const json = JSON.parse(JSON.stringify(DEFAULT_PROFILE_JSON)) as Record<string, unknown> & { toolbars: { groups: { items: { id: string }[] }[] }[] };
    for (const b of json.toolbars) for (const g of b.groups) g.items = g.items.filter((it) => it.id !== "magnet");
    json.catalog = 5;
    expect(hasAction(stored([{ ...json, label: "Ma copie" }]).store.get("defaut")!, "magnet")).toBe(false);
  });

  it("séparateur encore présent : le bouton se pose après lui, sans second séparateur", () => {
    const json = withoutClassTools(DEFAULT_PROFILE_JSON) as { toolbars: { id: string; groups: { items: unknown[] }[] }[] };
    json.toolbars.find((b) => b.id === "historique")!.groups[0]!.items.push({ id: "sep-classe", kind: "separator", label: "" });
    expect(ids(stored([json]).store.get("defaut")!, "historique", "historique")).toEqual(["undo", "redo", "fit-page", "bar-low", "grid-toggle", "magnet", "sep-classe", "class-tools"]);
  });

  it("copie du profil annotation : reçoit le bouton comme defaut", () => {
    const p = stored([withoutClassTools(ANNOTATION_PROFILE_JSON)]).store.get("annotation")!;
    expect(ids(p, "historique", "historique").slice(-2)).toEqual(["sep-classe", "class-tools"]);
  });

  it("bouton retiré par l'utilisateur après la marque : il ne revient pas", () => {
    const { store } = stored([withoutClassTools(DEFAULT_PROFILE_JSON, { catalog: PROFILE_CATALOG })]);
    expect(hasAction(store.get("defaut")!, "class-tools")).toBe(false);
  });

  it("retiré puis enregistré : la marque est écrite, le bouton ne revient pas à la relecture", () => {
    const { kv, store } = stored([withoutClassTools(DEFAULT_PROFILE_JSON)]);
    const p = store.get("defaut")!;
    const sans: Profile = {
      ...p,
      toolbars: p.toolbars.map((b) => ({ ...b, groups: b.groups.map((g) => ({ ...g, items: g.items.filter((it) => it.action !== "class-tools") })) })),
    };
    store.save(sans);
    expect((JSON.parse(kv.map.get(PROFILES_KEY)!) as { catalog?: number }[])[0]!.catalog).toBe(PROFILE_CATALOG);
    expect(hasAction(createProfileStore(kv, BUILTIN_PROFILES).get("defaut")!, "class-tools")).toBe(false);
  });

  it("bouton déplacé ailleurs par l'utilisateur : pas de doublon", () => {
    const json = withoutClassTools(DEFAULT_PROFILE_JSON) as { toolbars: { id: string; groups: { items: unknown[] }[] }[] };
    json.toolbars.find((b) => b.id === "panneaux")!.groups[0]!.items.push({ id: "class-tools", kind: "action", action: "class-tools", label: "Outils de classe" });
    const p = stored([json]).store.get("defaut")!;
    expect(p.toolbars.flatMap((b) => b.groups.flatMap((g) => g.items)).filter((it) => it.action === "class-tools")).toHaveLength(1);
    expect(ids(p, "historique", "historique")).not.toContain("class-tools");
  });

  it("barre de départ supprimée par l'utilisateur : rien n'est ajouté ailleurs", () => {
    const json = withoutClassTools(DEFAULT_PROFILE_JSON) as { toolbars: { id: string }[] };
    json.toolbars = json.toolbars.filter((b) => b.id !== "historique");
    expect(hasAction(stored([json]).store.get("defaut")!, "class-tools")).toBe(false);
  });

  it("enregistrer un profil importé sans marque lui ajoute le bouton", () => {
    const r = parseProfile(withoutClassTools(DEFAULT_PROFILE_JSON, { id: "importe", label: "Importé", basedOn: "defaut" }));
    if ("errors" in r) throw new Error(r.errors.join());
    const store = createProfileStore(fakeKv(), BUILTIN_PROFILES);
    store.save(r.profile);
    expect(hasAction(store.get("importe")!, "class-tools")).toBe(true);
  });

  it("idempotente, et sans effet sur un profil déjà à jour ou plus récent", () => {
    const r = parseProfile(withoutClassTools(DEFAULT_PROFILE_JSON));
    if ("errors" in r) throw new Error(r.errors.join());
    const once = upgradeProfile(r.profile, BUILTIN_PROFILES);
    expect(upgradeProfile(once, BUILTIN_PROFILES)).toBe(once);
    const newer = { ...r.profile, catalog: PROFILE_CATALOG + 1 };
    expect(upgradeProfile(newer, BUILTIN_PROFILES)).toBe(newer);
  });

  it("id déjà pris par un autre élément : le bouton ajouté reçoit un id libre", () => {
    const json = withoutClassTools(DEFAULT_PROFILE_JSON) as { toolbars: { id: string; groups: { items: unknown[] }[] }[] };
    json.toolbars.find((b) => b.id === "panneaux")!.groups[0]!.items.push({ id: "class-tools", kind: "action", action: "grid", label: "Grille" });
    const p = stored([json]).store.get("defaut")!;
    const added = p.toolbars.find((b) => b.id === "historique")!.groups[0]!.items.find((it) => it.action === "class-tools");
    expect(added?.id).toBe("class-tools-2");
  });

  it("marque illisible : avertissement, profil lu comme sans marque", () => {
    const r = parseProfile(withoutClassTools(DEFAULT_PROFILE_JSON, { catalog: "x" }));
    if ("errors" in r) throw new Error(r.errors.join());
    expect(r.profile.catalog).toBeUndefined();
    expect(r.warnings.join()).toMatch(/catalog/);
  });

  it("OI61 : copie de defaut enregistrée avant « Remettre les barres à leur place » (catalogue 1) : relue avec le bouton, après Réglages", () => {
    const json = JSON.parse(JSON.stringify(DEFAULT_PROFILE_JSON)) as Record<string, unknown> & { toolbars: { groups: { items: { id: string }[] }[] }[] };
    json.catalog = 1;
    for (const b of json.toolbars) for (const g of b.groups) g.items = g.items.filter((it) => it.id !== "bars-reset");
    const p = stored([{ ...json, label: "Ma copie" }]).store.get("defaut")!;
    expect(CATALOG_ADDITIONS.flat()).toContain("bars-reset");
    expect(hasAction(p, "bars-reset")).toBe(true);
    const vue = p.toolbars.flatMap((b) => b.groups).find((g) => g.items.some((it) => it.action === "bars-reset"))!.items.map((it) => it.id);
    expect(vue.slice(-2)).toEqual(["settings", "bars-reset"]);
    expect(p.catalog).toBe(PROFILE_CATALOG);
  });

  it("OI68 : copie de defaut enregistrée avant « Exporter en PDF (pages entières) » (catalogue 3) : relue avec le bouton, après Exporter en PDF", () => {
    const json = JSON.parse(JSON.stringify(DEFAULT_PROFILE_JSON)) as Record<string, unknown> & { toolbars: { groups: { items: { id: string }[] }[] }[] };
    json.catalog = 3;
    for (const b of json.toolbars) for (const g of b.groups) g.items = g.items.filter((it) => it.id !== "export-pdf-pages");
    const p = stored([{ ...json, label: "Ma copie" }]).store.get("defaut")!;
    expect(CATALOG_ADDITIONS.flat()).toContain("export-pdf-pages");
    expect(hasAction(p, "export-pdf-pages")).toBe(true);
    const group = p.toolbars.flatMap((b) => b.groups).find((g) => g.items.some((it) => it.action === "export-pdf-pages"))!.items.map((it) => it.id);
    expect(group.indexOf("export-pdf-pages")).toBe(group.indexOf("export-pdf") + 1);
    expect(p.catalog).toBe(PROFILE_CATALOG);
  });

  it("OI61 : un profil au catalogue 1 qui avait retiré « Outils de classe » ne le récupère pas", () => {
    const p = stored([withoutClassTools(DEFAULT_PROFILE_JSON, { catalog: 1 })]).store.get("defaut")!;
    expect(hasAction(p, "class-tools")).toBe(false);
    expect(hasAction(p, "bars-reset")).toBe(true);
  });
});

describe("OI77 : « Reconnaître le texte » donné aux profils enregistrés", () => {
  const sansReconnaitre = (json: Readonly<Record<string, unknown>>, extra: Record<string, unknown> = {}): Record<string, unknown> => {
    const copy = JSON.parse(JSON.stringify(json)) as Record<string, unknown> & { toolbars: { groups: { items: { id: string }[] }[] }[] };
    for (const b of copy.toolbars) for (const g of b.groups) g.items = g.items.filter((it) => it.id !== "recognize-text");
    return { ...copy, catalog: 2, ...extra };
  };
  const menu = (p: Profile): string[] => ids(p, "menu", "export");
  it("le catalogue le compte, les profils livrés l'ont dans le menu, après les copies .iwb et .ubz", () => {
    expect(CATALOG_ADDITIONS.flat()).toContain("recognize-text");
    for (const id of ["defaut", "annotation"]) expect(menu(BUILTIN_PROFILES.find((b) => b.id === id)!)).toContain("recognize-text");
    expect(menu(BUILTIN_PROFILES[0]!).slice(-3)).toEqual(["export-ubz", "edit-original", "recognize-text"]);
  });
  it("copie de defaut enregistrée au catalogue 2 (entre OI61 et OI77) : relue avec le bouton, à sa place", () => {
    const p = stored([sansReconnaitre(DEFAULT_PROFILE_JSON, { label: "Ma copie" })]).store.get("defaut")!;
    expect(menu(p)).toEqual(["sep-5", "page-insert-file", "export-pdf", "export-pdf-pages", "export-iwb", "export-ubz", "edit-original", "recognize-text"]);
    expect(p.catalog).toBe(PROFILE_CATALOG);
  });
  it("catalogue 2, « Remettre les barres » retiré par l'utilisateur : il ne revient pas, « Reconnaître le texte » arrive", () => {
    const json = sansReconnaitre(DEFAULT_PROFILE_JSON, { label: "Ma copie" }) as Record<string, unknown> & { toolbars: { groups: { items: { id: string }[] }[] }[] };
    for (const b of json.toolbars) for (const g of b.groups) g.items = g.items.filter((it) => it.id !== "bars-reset");
    const p = stored([json]).store.get("defaut")!;
    expect(hasAction(p, "bars-reset")).toBe(false);
    expect(hasAction(p, "recognize-text")).toBe(true);
  });
  it("fige la résolution du catalogue : une entrée par chantier, dans l'ordre", () => {
    expect(CATALOG_ADDITIONS).toEqual([["class-tools"], ["bars-reset"], ["recognize-text"], ["export-pdf-pages"], ["bar-low"]]);
    expect(PROFILE_CATALOG).toBe(5);
  });
  it("copie du profil annotation : le reçoit aussi", () => {
    expect(hasAction(stored([sansReconnaitre(ANNOTATION_PROFILE_JSON)]).store.get("annotation")!, "recognize-text")).toBe(true);
  });
  it("retiré par l'utilisateur après la marque : ne revient pas", () => {
    expect(hasAction(stored([sansReconnaitre(DEFAULT_PROFILE_JSON, { catalog: PROFILE_CATALOG })]).store.get("defaut")!, "recognize-text")).toBe(false);
  });
  it("profil tiré de simple : rien d'ajouté (simple n'a pas ce bouton)", () => {
    expect(hasAction(stored([sansReconnaitre(SIMPLE_PROFILE_JSON, { id: "cm2", label: "CM2", basedOn: "simple" })]).store.get("cm2")!, "recognize-text")).toBe(false);
  });
});

