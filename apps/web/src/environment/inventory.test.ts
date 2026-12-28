// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT_KEPT, SAVED_SETTINGS, STORED } from "./inventory";

const SRC = join(__dirname, "..");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === "test-support" ? [] : files(join(dir, e.name))) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []);
const code = files(SRC).map((f) => ({ file: relative(SRC, f).replaceAll("\\", "/"), text: readFileSync(f, "utf8") }));
const outside = code.filter((c) => c.file !== "environment/inventory.ts");
const having = (re: RegExp): string[] => outside.filter((c) => re.test(c.text)).map((c) => c.file).sort();
const RUST = readFileSync(join(SRC, "../../desktop/src-tauri/src/main.rs"), "utf8");
/** Mots du même air qui ne sont pas des clés gardées. */
// vocabulaire : message d'une activité à la page, jamais gardé
const NOT_KEPT = ["roomboard.finDePartie"];
const WRITERS = ["app/library.ts", "cloud/session.ts", "device-settings.ts", "environment/device-place.ts", "environment/restore.ts", "platform/recovery-idb.ts", "profile-store.ts", "web/web-mark.ts"];
const HOW = "donnée neuve : la classer dans environment/inventory.ts (« saved » ou « device »), avec sa raison";

describe("OU3 : tout ce que RoomBoard garde est classé", () => {
  it("chaque clé « roomboard.… » du code est dans l'inventaire, et l'inventaire n'en a pas d'autre", () => {
    const keys = new Set(outside.flatMap((c) => [...c.text.matchAll(/["'`](roomboard\.[a-z][\w.-]*)["'`$]/g)].map((m) => m[1]!)).filter((k) => !NOT_KEPT.includes(k)));
    const known = STORED.filter((s) => s.where === "key").map((s) => s.name);
    expect([...keys].filter((k) => !known.includes(k)), HOW).toEqual([]);
    expect(known.filter((k) => !keys.has(k)), "clé retirée du code : la retirer de l'inventaire").toEqual([]);
  });
  it("aucun autre fichier n'écrit dans le stockage du navigateur", () => {
    expect(having(/\b\w+\??\.setItem\(/).filter((f) => f !== "engine/engine.ts"), HOW).toEqual(WRITERS);
    expect(having(/\blocalStorage\b/), HOW).toEqual(["profile-store.ts", "web/web-mark.ts"]);
    expect(having(/sessionStorage|document\.cookie|storage\.getDirectory|\bcaches\.open/), HOW).toEqual([]);
  });
  it("chaque écriture nomme une clé connue, jamais un texte écrit sur place", () => {
    const keys = new Set(outside.filter((c) => WRITERS.includes(c.file)).flatMap((c) => [...c.text.matchAll(/\.setItem\(((?:[^,()]|\([^)]*\))+),/g)].map((m) => m[1]!)));
    expect([...keys].sort(), HOW).toEqual(["BLOC_SECRET_KEY", "CLOUD_KEY", "CURRENCY_KEY", "INSTRUMENTS_KEY", "ITEM_STYLE_KEY", "LEFT_KEY", "OPTION_SECTIONS_KEY", "PROFILES_KEY", "RESTORE_KEY", "SHARED_FOLDER_KEY", "SIDEBAR_KEY", "TEXT_LANGUAGE_KEY", "WEB_SITES_KEY", "backupKey(n)", "k", "key"]);
  });
  it("chaque clé écrite est une constante « roomboard.… »", () => {
    for (const c of outside.filter((x) => WRITERS.includes(x.file))) for (const m of c.text.matchAll(/const (\w+_KEY(?:_PREFIX)?) = (["'`])(.*?)\2/g)) expect(m[3], `${c.file} ${m[1]}`).toMatch(/^roomboard\./);
  });
  it("chaque base IndexedDB est dans l'inventaire", () => {
    expect(having(/(?<!function )\blazyDb\(|\.open\(\w*(?:name|DB)\w*, \w+\)/i), HOW).toEqual(["cloud/snapshot-idb.ts", "platform/idb.ts", "platform/library-files.ts", "platform/recovery-idb.ts"]);
    // Un magasin de plus dans une base connue est aussi une donnée neuve.
    expect(outside.flatMap((c) => [...c.text.matchAll(/\.createObjectStore\(([^)]*)\)/g)].map((m) => `${c.file} ${m[1]}`)).sort(), HOW).toEqual(["cloud/snapshot-idb.ts STORE", "platform/library-files.ts s", "platform/recovery-idb.ts DOCUMENTS", "platform/recovery-idb.ts MEDIA"]);
    expect(outside.find((c) => c.file === "platform/library-files.ts")!.text, HOW).toContain("const STORES = [ENTRIES, BYTES];");
    const bases = new Set(outside.flatMap((c) => [...c.text.matchAll(/const \w*DB = "([^"]+)"/g)].map((m) => m[1]!)));
    expect([...bases].sort(), HOW).toEqual(STORED.filter((s) => s.where === "base").map((s) => s.name).sort());
  });
  it("chaque racine de la bibliothèque est classée (le type l'exige aussi)", () => {
    expect(Object.keys(ROOT_KEPT).sort()).toEqual(["backgrounds", "dice", "mine", "ready", "shared"]);
  });
  it("chaque fichier tenu par la coque est dans l'inventaire", () => {
    const shell = RUST.slice(0, RUST.indexOf("#[cfg(test)]\nmod "));
    expect(shell.length).toBeGreaterThan(10_000);
    const held = new Set([...shell.matchAll(/\.join\((?:"([^"]+)"|VIDEOS)\)/g)].map((m) => m[1] ?? "videos"));
    expect([...held].sort(), HOW).toEqual(STORED.filter((s) => s.where === "shell").map((s) => s.name).sort());
    expect([...RUST.matchAll(/\.path\(\)\s*\.(app_\w+_dir)\(/g)].map((m) => m[1]).sort(), HOW).toEqual(["app_cache_dir", "app_cache_dir", "app_local_data_dir"]);
  });
  it("chaque entrée dit pourquoi ; les réglages sauvegardés viennent de l'inventaire ; le secret n'y est pas", () => {
    for (const s of STORED) expect(s.why.length, s.name).toBeGreaterThan(15);
    expect(SAVED_SETTINGS).toContain("roomboard.instruments");
    expect(SAVED_SETTINGS).not.toContain("roomboard.bloc.secret");
    expect(SAVED_SETTINGS).not.toContain("roomboard.profils");
  });
});
