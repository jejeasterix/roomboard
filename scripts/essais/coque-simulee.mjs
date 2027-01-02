#!/usr/bin/env node
// Coque simulée des essais Chromium (cadrage oh69-imports-word, D30, DA6, H2-8). Un faux `__TAURI_INTERNALS__` posé avant
// la page (`addInitScript`) fait choisir l'hôte `tauri` (`files.ts:167-185`) ; la page parle à la coque par `invoke` et
// `listen` (`host-tauri.ts`), servis ici par Node (`exposeFunction`). Seules les commandes relevées dans le code sont
// servies, avec la forme de leur réponse Rust (`apps/desktop/src-tauri/src/main.rs`) ou de leur plugin ; toute autre est
// refusée avec son nom et relevée dans `inconnues`, sans réponse inventée (H2-8). `convert_office` appelle
// `o.convert(path)` (vrai roomboard-office, ou PDF fabriqué) et accorde le PDF rendu, comme `convert_granted`. Ne prouve
// ni la boîte GTK, ni le vrai dépôt (`WindowEvent::DragDrop`), ni le processus Rust de la coque.
//   node scripts/essais/coque-simulee.mjs --essai : démarrage dans la coque simulée (commandes et écoutes relevées), puis
//   dépôt de diapos.pptx (PDF fabriqué) → onglet diapos.roomboard, sans question ; enfin une commande que la coque ne
//   sert pas doit être refusée avec son nom. Code : 0 réussi, 1 échec, 2 outil absent.
import { closeSync, existsSync, openSync, readFileSync, readSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { coqueCsp, DIST, frames, loadPlaywright, ROOT, serve, solidPng, TAB, VIEWPORT } from "./commun.mjs";
import { pdfDiapos } from "./fabriques/pdf.mjs";

export const DROPPED_EVENT = "roomboard://dropped";
/** K8 (library.ts:408-409, `mineMemoryMessage`) : début de l'avis du repli en mémoire, dit deux fois au démarrage. */
export const K8_NOTICE = "Bibliothèque : dossier Documents introuvable";
/** `host-tauri.ts:83` : nom de l'original, encodé en pourcentage. */
const NAME_HEADER = "x-roomboard-name";
/** office.rs:21-23 (`OFFICE_EXTENSIONS`) : extensions que `convert_office` accepte. */
const OFFICE_EXTENSIONS = ["docx", "doc", "odt", "xlsx", "xlsm", "xls", "ods", "pptx", "ppt", "odp", "rtf"];
/** api path.js:58 : `BaseDirectory.Document`. */
const DOCUMENT_DIR = 6;

/** Le seul morceau `[offset, offset + len)` du fichier (plus court en fin de fichier), sans lire le fichier entier. */
function lireMorceau(path, offset, len) {
  const fd = openSync(path, "r");
  try {
    const buf = Buffer.alloc(len);
    return buf.subarray(0, readSync(fd, buf, 0, len, offset));
  } finally {
    closeSync(fd);
  }
}

/** Contexte de la page, sérialisé par `addInitScript` : aucune variable extérieure. */
function coquePage() {
  const callbacks = new Map();
  const listeners = new Map();
  let next = 1;
  const enBase64 = (u8) => {
    let s = "";
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const deBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
    plugins: { path: { sep: "/", delimiter: ":" } },
    callbacks,
    transformCallback(cb, once = false) {
      const id = next++;
      callbacks.set(id, (data) => {
        if (once) callbacks.delete(id);
        return cb?.(data);
      });
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
    runCallback(id, data) {
      callbacks.get(id)?.(data);
    },
    convertFileSrc: (path, protocol = "asset") => `${protocol}://localhost/${encodeURIComponent(path)}`,
    async invoke(cmd, args = {}, options) {
      // api event.js:134 : `listen` rend un id d'écoute ; la coque appelle ensuite le rappel `handler`.
      if (cmd === "plugin:event|listen") {
        const eventId = next++;
        if (!listeners.has(args.event)) listeners.set(args.event, new Map());
        listeners.get(args.event).set(eventId, args.handler);
        await window.__coqueCommande(cmd, { event: args.event }, null);
        return eventId;
      }
      if (cmd === "plugin:event|unlisten") {
        listeners.get(args.event)?.delete(args.eventId);
        return null;
      }
      const body = args instanceof Uint8Array ? { __octets: enBase64(args) } : args;
      const r = await window.__coqueCommande(cmd, body, options?.headers ?? null);
      if ("erreur" in r) throw r.erreur;
      if ("octets" in r) return deBase64(r.octets).buffer;
      return r.valeur;
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener(event, eventId) {
      listeners.get(event)?.delete(eventId);
    },
  };
  window.__coqueEmettre = (event, payload) => {
    const seen = [...(listeners.get(event) ?? new Map())];
    for (const [eventId, handler] of seen) callbacks.get(handler)?.({ event, id: eventId, payload });
    return seen.length;
  };
}

/**
 * Pose la coque simulée sur `page` (qui appartient à `context`), avant `page.goto`.
 * @param {import("playwright").BrowserContext} context
 * @param {import("playwright").Page} page
 * @param {{ convert(path: string): Promise<string>, originals: string[], octets?: Buffer[], dir: string, disque?: object }} o
 * @returns {Promise<{ deposer(paths: string[]): Promise<void>, messages: string[], ecrits: string[], titres: string[], commandes: Set<string>, ecoutes: Set<string>, inconnues: string[] }>}
 */
export async function installerCoqueSimulee(context, page, o) {
  if (page.context() !== context) throw new Error("coque simulée : la page n'appartient pas au contexte donné");
  const accordes = new Set();
  const conversions = new Map();
  const messages = [];
  const ecrits = [];
  const brouillons = []; // OS12 : fichiers reçus par morceaux
  /** OS4 : titres de la fenêtre, dans l'ordre. */
  const titres = [];
  const commandes = new Set();
  const ecoutes = new Set();
  const inconnues = [];
  // Portée fs de la coque : les fichiers rendus par `plugin:dialog|save` (Documents/RoomBoard n'existe pas ici : le
  // dossier Documents est refusé, K8). La vraie coque accorde aussi un chemin de la portée fs choisi par la boîte
  // (`grant_if_in_scope`, T15) ; la simulation ne sert pas `plugin:dialog|open`, donc seul le dépôt y est simulé.
  const portee = new Set();
  let n = 0;
  // OT34 : « disque » gardé par l'essai d'un lancement à l'autre : copies de reprise, instances vivantes, derniers fichiers.
  const disque = o.disque ?? { vivants: new Set(), copies: new Map(), recents: [], lancements: 0 };
  const instance = `coque-${(disque.lancements += 1)}`;
  disque.vivants.add(instance);
  const prises = new Set([instance]);
  const copie = (id) => (prises.has(id.split("/")[0]) ? disque.copies.get(id) : undefined);
  const etat = (path) => `${statSync(path).size}-${statSync(path).mtimeMs}`;
  // H2-8 : jamais de réponse générique (patron `mockIPC`, mocks.js:127-133) ; refus avec le nom, relevé.
  const inconnue = (nom) => {
    inconnues.push(nom);
    return { erreur: `coque simulée : commande inconnue ${nom}` };
  };
  const accorde = (path) => (accordes.has(path) ? null : { erreur: `chemin non accordé : ${path}` });
  // Une ligne par commande relevée (démarrage, dépôt, conversion, enregistrement, original) ; forme de la réponse Rust.
  const table = {
    // main.rs:157 : vrai si LibreOffice ou Microsoft Office a été trouvé au lancement.
    office_converter: () => ({ valeur: true }),
    // google.rs (OU4) : faux sans identifiant Google à la construction, comme toute version livrée aujourd'hui.
    google_available: () => ({ valeur: false }),
    // main.rs:121 : fichiers passés au lancement.
    launch_files: () => ({ valeur: [] }),
    // main.rs:357-364 (`AnnotationSupport`, main.rs:324) : session Wayland native, forme de main.rs:363 ; `transparent`
    // vrai pour Wayland natif (annotation.rs:201) ; un écran.
    annotation_support: () => ({ valeur: { supported: false, reason: "wayland", screens: 1, transparent: true } }),
    // main.rs:74 : taille d'un chemin accordé.
    granted_file_size: ({ path }) => accorde(path) ?? { valeur: statSync(path).size },
    // main.rs:62 : morceau brut (`ipc::Response` : ArrayBuffer côté page).
    read_granted_file: ({ path, offset, len }) => accorde(path) ?? { octets: lireMorceau(path, offset, len).toString("base64") },
    // main.rs:164 (`ConvertedPayload`, main.rs:142) : `{ id, pdf, size }`, le PDF accordé ; rejet : code stable (chaîne),
    // « not-granted » pour un chemin non accordé, « not-office » hors `OFFICE_EXTENSIONS` (office.rs:64-65, :578-579).
    convert_office: async ({ path }) => {
      if (!accordes.has(path)) return { erreur: "not-granted" };
      if (!OFFICE_EXTENSIONS.includes(extname(path).slice(1).toLowerCase())) return { erreur: "not-office" };
      let pdf;
      try {
        pdf = await o.convert(path);
      } catch (e) {
        return { erreur: typeof e === "string" ? e : "failed" };
      }
      const id = `c${++n}`;
      conversions.set(id, pdf);
      accordes.add(pdf);
      return { valeur: { id, pdf, size: statSync(pdf).size } };
    },
    // main.rs:192 : accord retiré, PDF supprimé.
    release_conversion: ({ id }) => {
      const pdf = conversions.get(id);
      if (pdf !== undefined) {
        accordes.delete(pdf);
        rmSync(pdf, { force: true });
        conversions.delete(id);
      }
      return { valeur: null };
    },
    // main.rs:208-221 : corps brut, sinon « corps brut attendu » ; nom dans l'en-tête `x-roomboard-name`, sinon « nom
    // absent » ; rend l'id de la copie.
    open_original: (args, headers) => {
      if (typeof args.__octets !== "string") return { erreur: "corps brut attendu" };
      let name = null;
      try {
        name = typeof headers?.[NAME_HEADER] === "string" ? decodeURIComponent(headers[NAME_HEADER]) : null;
      } catch {
        name = null;
      }
      if (name === null || name === "") return { erreur: "nom absent" };
      o.originals.push(name);
      o.octets?.push(Buffer.from(args.__octets, "base64"));
      return { valeur: `copie-${o.originals.length}` };
    },
    // api event.js:134 : l'écoute est tenue dans la page ; Node la relève.
    "plugin:event|listen": ({ event }) => {
      ecoutes.add(event);
      return { valeur: null };
    },
    // plugin-dialog 2.8.4 (dist-js/index.js:127, :176-186) : `message` sert aussi `ask` (boutons `YesNo` ou
    // `OkCancelCustom`) ; réponse : premier bouton, que `ask` compare à son libellé « oui ».
    "plugin:dialog|message": ({ message, buttons }) => {
      messages.push(String(message));
      if (buttons === "YesNo") return { valeur: "Yes" };
      if (buttons !== null && typeof buttons === "object" && Array.isArray(buttons.OkCancelCustom)) return { valeur: buttons.OkCancelCustom[0] };
      return { valeur: "Ok" };
    },
    // plugin-dialog 2.8.4 `save` (dist-js/index.js:124) : le fichier proposé, rangé dans `o.dir`.
    // La vraie boîte ajoute le fichier choisi à la portée fs : seul lui s'écrit ensuite.
    "plugin:dialog|save": ({ options }) => {
      const path = join(o.dir, basename(String(options?.defaultPath ?? "sans-nom.roomboard")));
      portee.add(path);
      return { valeur: path };
    },
    // plugin-fs 2.7.1 `writeFile` (dist-js/index.js:754-759) : corps brut, chemin encodé dans l'en-tête `path`.
    "plugin:fs|write_file": (args, headers) => {
      const path = decodeURIComponent(headers?.path ?? "");
      // tauri-plugin-fs error.rs:23 : chemin hors portée.
      if (!portee.has(path)) return { erreur: `forbidden path: ${path}` };
      writeFileSync(path, Buffer.from(args.__octets ?? "", "base64"));
      ecrits.push(path);
      return { valeur: null };
    },
    // OS4 : `save_document` (main.rs) : corps brut, chemin encodé dans l'en-tête `x-roomboard-path`, même portée que la
    // boîte. `o.avantEcriture` (attente posée par l'essai) : écriture lente.
    save_document: async (args, headers) => {
      if (typeof args.__octets !== "string") return { erreur: "corps brut attendu" };
      const path = decodeURIComponent(headers?.["x-roomboard-path"] ?? "");
      if (!portee.has(path)) return { erreur: "fichier non accordé" };
      await o.avantEcriture?.();
      writeFileSync(path, Buffer.from(args.__octets, "base64"));
      ecrits.push(path);
      return { valeur: null };
    },
    // OS12 : gros fichier par morceaux (main.rs) : `save_open` à la même portée, `save_piece` en corps brut, numéro dans
    // l'en-tête `x-roomboard-draft` ; la cible n'est écrite qu'à `save_commit`. `o.avantMorceau` : attente posée par l'essai.
    save_open: ({ path }) => {
      if (!portee.has(path)) return { erreur: "fichier non accordé" };
      brouillons.push({ path, morceaux: [] });
      return { valeur: brouillons.length - 1 };
    },
    save_piece: async (args, headers) => {
      const b = brouillons[Number(headers?.["x-roomboard-draft"])];
      if (typeof args.__octets !== "string") return { erreur: "corps brut attendu" };
      if (!b?.morceaux) return { erreur: "enregistrement abandonné" };
      await o.avantMorceau?.(b.morceaux.length);
      b.morceaux.push(Buffer.from(args.__octets, "base64"));
      return { valeur: null };
    },
    save_commit: ({ id }) => {
      const b = brouillons[id];
      if (!b?.morceaux) return { erreur: "enregistrement abandonné" };
      if (b.copie !== undefined) {
        b.copie.set(b.nom, Buffer.concat(b.morceaux));
        b.morceaux = null;
        return { valeur: null };
      }
      writeFileSync(b.path, Buffer.concat(b.morceaux));
      b.morceaux = null;
      ecrits.push(b.path);
      return { valeur: null };
    },
    save_abandon: ({ id }) => {
      if (brouillons[id]) brouillons[id].morceaux = null;
      return { valeur: null };
    },
    // OT34 (C1) : recovery.rs ; une copie est une table nom → octets, `cible` comprise ; écrite par `save_piece` et `save_commit`.
    recovery_list: () => {
      for (const id of disque.copies.keys()) if (!disque.vivants.has(id.split("/")[0])) prises.add(id.split("/")[0]);
      const copies = [...disque.copies].filter(([id, c]) => prises.has(id.split("/")[0]) && c.has("document"));
      for (const id of prises) disque.vivants.add(id); // prises : aucune autre fenêtre ne les propose
      return { valeur: { own: instance, copies: copies.map(([id, c]) => ({ id, saved: c.get("saved"), bytes: c.get("document").length })) } };
    },
    recovery_open: ({ copy, name }) => {
      if (!prises.has(copy.split("/")[0])) return { erreur: "fichier non accordé" };
      if (!disque.copies.has(copy)) disque.copies.set(copy, new Map());
      disque.copies.get(copy).set("saved", Date.now());
      brouillons.push({ copie: disque.copies.get(copy), nom: name, morceaux: [] });
      return { valeur: brouillons.length - 1 };
    },
    recovery_read: ({ copy, name, offset, len }) => {
      const b = copie(copy)?.get(name);
      return b === undefined ? { erreur: "absent" } : { octets: b.subarray(offset, offset + len).toString("base64") };
    },
    recovery_drop: ({ copy }) => (copie(copy) && disque.copies.delete(copy), { valeur: null }),
    recovery_target: ({ copy, path, stamp }) => {
      if (path === null) return disque.copies.get(copy)?.delete("cible"), { valeur: null };
      if (!portee.has(path)) return { erreur: "fichier non accordé" };
      if (!disque.copies.has(copy)) disque.copies.set(copy, new Map());
      disque.copies.get(copy).set("cible", { path, stamp });
      return { valeur: null };
    },
    recovery_restore: ({ copy }) => {
      const c = copie(copy)?.get("cible");
      if (c === undefined || !existsSync(c.path) || etat(c.path) !== c.stamp) return { valeur: null };
      portee.add(c.path);
      return { valeur: c.path };
    },
    // OT34 (S5) : recents.rs ; un chemin n'entre dans la liste que s'il est dans la portée.
    recent_add: ({ path }) => {
      if (!portee.has(path)) return { erreur: "fichier non accordé" };
      disque.recents = [path, ...disque.recents.filter((p) => p !== path)].slice(0, 10);
      return { valeur: etat(path) };
    },
    recent_list: () => ({ valeur: disque.recents }),
    recent_open: ({ path }) => {
      if (!disque.recents.includes(path)) return { erreur: "unknown" };
      if (!existsSync(path)) {
        disque.recents = disque.recents.filter((p) => p !== path);
        return { erreur: "gone" };
      }
      portee.add(path);
      return { valeur: null };
    },
    recent_clear: () => {
      disque.recents = [];
      return { valeur: null };
    },
    // plugin-fs 2.7.1 `readFile` (dist-js/index.js) : chemin en JSON, octets rendus, même portée.
    "plugin:fs|read_file": ({ path }) => (portee.has(path) ? { octets: readFileSync(path).toString("base64") } : { erreur: `forbidden path: ${path}` }),
    // OS12 (E3-6) : vidéo du tableau, écrite par `save_piece` dans un fichier provisoire, rangée à la même portée.
    video_open: () => {
      brouillons.push({ path: null, morceaux: [] });
      return { valeur: brouillons.length - 1 };
    },
    video_save: ({ id, path }) => {
      const b = brouillons[id];
      if (!b?.morceaux) return { erreur: "enregistrement abandonné" };
      if (!portee.has(path)) return { erreur: "fichier non accordé" };
      writeFileSync(path, Buffer.concat(b.morceaux));
      b.morceaux = null;
      ecrits.push(path);
      return { valeur: null };
    },
    // api window.js : titre de la fenêtre.
    "plugin:window|set_title": ({ value }) => {
      titres.push(String(value));
      return { valeur: null };
    },
    // api path.js:345 (`documentDir`) : appelé au démarrage par main.ts:331 et :341 (host-tauri.ts:372). Rejet, comme le
    // vrai greffon quand le dossier Documents manque (`Error::UnknownPath`, « unknown path ») : la page passe par le repli
    // K8 (`mineOrMemory`, library.ts:411-418), « Mes ressources » et « Mes fonds » en mémoire, avis dans `messages`.
    // Tout autre dossier n'est pas relevé : commande inconnue, avec le numéro du dossier.
    "plugin:path|resolve_directory": ({ directory }) => (directory === DOCUMENT_DIR ? { erreur: "unknown path" } : inconnue(`plugin:path|resolve_directory(${directory})`)),
  };
  await page.exposeFunction("__coqueCommande", async (cmd, args, headers) => {
    commandes.add(cmd);
    const f = Object.hasOwn(table, cmd) ? table[cmd] : undefined;
    if (f === undefined) return inconnue(cmd);
    try {
      return await f(args ?? {}, headers);
    } catch (e) {
      return { erreur: `coque simulée : ${cmd} : ${e instanceof Error ? e.message : String(e)}` };
    }
  });
  await page.addInitScript(coquePage);
  return {
    async deposer(paths) {
      // main.rs:266-268, lib.rs:57-65 : la coque accorde d'abord (chemin canonique, fichier seulement), puis émet les seuls
      // chemins gardés ; aucun gardé : rien n'est émis (CL5b-13).
      const kept = [];
      for (const p of paths) {
        let c;
        try {
          c = realpathSync(p);
        } catch {
          continue;
        }
        if (!statSync(c).isFile()) continue;
        accordes.add(c);
        kept.push(c);
      }
      if (kept.length === 0) return;
      const seen = await page.evaluate(([event, payload]) => window.__coqueEmettre(event, payload), [DROPPED_EVENT, { paths: kept, position: null }]);
      if (seen === 0) throw new Error(`coque simulée : aucune écoute de ${DROPPED_EVENT}`);
    },
    messages,
    ecrits,
    titres,
    commandes,
    ecoutes,
    inconnues,
    /** OT34 : arrêt brutal : le système rend les verrous de ce lancement, le disque garde ses copies. */
    mourir: () => {
      for (const id of prises) disque.vivants.delete(id);
    },
    /** OS12 : morceaux reçus et pas encore rangés, par fichier. */
    enAttente: () => brouillons.map((b) => b.morceaux?.length ?? 0),
  };
}

/** `--essai` : démarrage dans la coque simulée, puis dépôt de diapos.pptx (aucune question avant et après OH69). */
async function essai(argv) {
  const LABEL = "coque simulée";
  if (!argv.includes("--essai")) {
    console.error(`${LABEL} : ÉCHEC — usage : node scripts/essais/coque-simulee.mjs --essai`);
    return 1;
  }
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const lib = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-coque-simulee-"));
  const horsDir = await mkdtemp(join(tmpdir(), "roomboard-coque-simulee-hors-"));
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const context = await browser.newContext({ viewport: VIEWPORT });
    await context.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    let k = 0;
    const servis = [];
    const coque = await installerCoqueSimulee(context, page, {
      convert: async () => {
        const p = join(tmp, `conv-${++k}.pdf`);
        writeFileSync(p, await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
        servis.push(p);
        return p;
      },
      originals: [],
      dir: tmp,
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector("#stage");
    await frames(page);
    const kind = await page.getAttribute("#stage", "data-fichiers");
    // K8 (main.ts:327-345) : dossier Documents refusé → deux avis « Bibliothèque : dossier Documents introuvable (…) ».
    for (let i = 0; i < 100 && coque.messages.filter((m) => m.startsWith(K8_NOTICE)).length < 2; i++) await new Promise((r) => setTimeout(r, 100));
    console.log(`commandes du démarrage : ${[...coque.commandes].sort().join(", ")}`);
    console.log(`écoutes : ${[...coque.ecoutes].sort().join(", ")}`);
    console.log(`avis du démarrage : ${coque.messages.join(" | ")}`);
    if (kind !== "tauri") throw new Error(`hôte attendu « tauri », lu « ${kind} »`);
    if (coque.messages.length !== 2 || !coque.messages.every((m) => m.startsWith(K8_NOTICE))) throw new Error(`avis du démarrage attendus : les deux avis K8 ; lus : ${coque.messages.join(" | ")}`);
    if (coque.inconnues.length > 0) throw new Error(`commandes inconnues au démarrage : ${coque.inconnues.join(", ")}`);
    if (!coque.ecoutes.has(DROPPED_EVENT)) throw new Error(`aucune écoute de ${DROPPED_EVENT}`);
    const n0 = await page.locator(TAB).count();
    await coque.deposer([join(ROOT, "crates", "roomboard-shell", "tests", "fixtures", "diapos.pptx")]);
    await page.waitForFunction(([tab, n]) => document.querySelectorAll(tab).length === n + 1, [TAB, n0], { timeout: 60000 });
    const fichier = await page.getAttribute("#stage", "data-fichier");
    if (fichier !== "diapos.roomboard") throw new Error(`onglet attendu « diapos.roomboard », lu « ${fichier} »`);
    if ((await page.locator('[data-panel="pdf-import"]').count()) !== 0) throw new Error("diapos.pptx : une boîte de choix s'est ouverte");
    if (!coque.commandes.has("convert_office") || !coque.commandes.has("release_conversion")) throw new Error(`conversion non servie : ${[...coque.commandes].join(", ")}`);
    if (servis.some((p) => existsSync(p))) throw new Error("release_conversion n'a pas retiré le PDF converti");
    if (coque.inconnues.length > 0) throw new Error(`commandes inconnues : ${coque.inconnues.join(", ")}`);
    // Portée fs (tauri-plugin-fs error.rs:23) : seul un chemin rendu par `plugin:dialog|save` s'écrit ; tout autre est
    // refusé par « forbidden path: <chemin> », sans fichier écrit.
    const ecriture = (path) =>
      page.evaluate((p) => window.__TAURI_INTERNALS__.invoke("plugin:fs|write_file", new Uint8Array([82, 66]), { headers: { path: encodeURIComponent(p), options: "{}" } }).then(() => "écrit", (e) => String(e)), path);
    const hors = join(horsDir, "hors-portee.roomboard");
    const refusHors = await ecriture(hors);
    if (refusHors !== `forbidden path: ${hors}` || existsSync(hors)) throw new Error(`écriture hors portée : « ${refusHors} »`);
    const choisi = await page.evaluate(() => window.__TAURI_INTERNALS__.invoke("plugin:dialog|save", { options: { defaultPath: "essai.roomboard" } }));
    if ((await ecriture(choisi)) !== "écrit" || !coque.ecrits.includes(choisi)) throw new Error(`écriture du fichier choisi refusée : ${choisi}`);
    // H2-8 : une commande que la coque ne sert pas est refusée avec son nom et relevée ; jamais servie par une valeur
    // générique (patron `mockIPC`, mocks.js:127-133 : `undefined` passerait en silence et l'essai prouverait une coque
    // qui n'existe pas).
    const SONDE = "commande_absente_de_la_coque";
    const sonde = await page.evaluate(
      (cmd) => window.__TAURI_INTERNALS__.invoke(cmd, {}).then((v) => ({ servie: v === undefined ? "undefined" : JSON.stringify(v) }), (e) => ({ refus: String(e) })),
      SONDE,
    );
    if (!("refus" in sonde) || !sonde.refus.includes(SONDE)) throw new Error(`commande inconnue ${SONDE} servie sans refus (réponse ${sonde.servie ?? sonde.refus})`);
    if (coque.inconnues.join(", ") !== SONDE) throw new Error(`commande inconnue ${SONDE} non relevée : « ${coque.inconnues.join(", ")} »`);
    if (errors.length > 0) throw new Error(`erreurs de la page : ${errors.join(" | ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.message : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
    await rm(horsDir, { recursive: true, force: true });
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await essai(process.argv.slice(2));
