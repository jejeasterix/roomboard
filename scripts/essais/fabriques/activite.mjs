// Fabrique des activités d'essai (OI82, T15, DA-6) : PNG `iTXt` `roomboard-activite` écrit ici (sans importer le TS), et
// tableau `.roomboard` fait par la CLI (`new`, puis `import --at x,y`), un `activite.png` par sous-dossier (le nom du
// fichier compte : seul `activite.png` est lu comme une activité). Aucun code dans le contenu : réglages seuls.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";
import { BIN } from "../gestes.mjs";

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const be32 = (v) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(v >>> 0);
  return b;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  return Buffer.concat([be32(data.length), body, be32(crc32(body))]);
};

/** PNG RVB `w × h` (vert uni) portant `contenu` (objet, ou texte tel quel) dans `iTXt` `roomboard-activite`. */
export function activitePng(contenu, { w = 400, h = 250 } = {}) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h, 0xff);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) raw.set([30, 160, 90], y * (w * 3 + 1) + 1 + x * 3);
  }
  const texte = typeof contenu === "string" ? contenu : JSON.stringify(contenu);
  const text = Buffer.concat([Buffer.from("roomboard-activite\0\0\0\0\0", "latin1"), Buffer.from(texte, "utf8")]);
  return new Uint8Array(
    Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("iTXt", text), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]),
  );
}

const texte = (name, value) => ({ name, kind: "texte", value });
const colonnes = (noms, images = []) => noms.map((name) => ({ name, kind: images.includes(name) ? "image" : "texte" }));
function activite(modele, cols, { titre = "", consigne = "", lignes = [], melanger = 0, son = 0, verifier = "tout-de-suite", version = 1, extra = {}, reglagesEnPlus = [], choix = {} } = {}) {
  return {
    v: 1,
    type: "activite",
    modele,
    version,
    settings: [
      texte("titre", titre),
      texte("consigne", consigne),
      { name: "lignes", kind: "lignes", columns: cols.map((c) => (choix[c.name] ? { ...c, kind: "choix", choices: choix[c.name] } : c)), max: 12, value: lignes },
      texte("verifier", verifier),
      { name: "melanger", kind: "nombre", value: melanger },
      { name: "son", kind: "nombre", value: son },
      ...reglagesEnPlus,
    ],
    ...extra,
  };
}
/** Quiz : lignes `{ question, bonne, mauvaise1, … }`. */
export const quiz = (opts = {}) => activite("quiz", colonnes(["question", "bonne", "mauvaise1", "mauvaise2", "mauvaise3", "image"], ["image"]), opts);
/** Vrai ou faux : lignes `{ affirmation, reponse: "vrai" | "faux", explication }`. */
export const vraiFaux = (opts = {}) => activite("vrai-faux", colonnes(["affirmation", "reponse", "explication", "image"], ["image"]), { ...opts, choix: { reponse: ["vrai", "faux"] } });
/** Cartes à retourner : lignes `{ recto, verso }`, ni mélange ni son. */
export const cartes = (opts = {}) => activite("cartes", colonnes(["recto", "verso", "image_recto", "image_verso"], ["image_recto", "image_verso"]), { ...opts, melanger: 0, son: 0 });

/** Tableau `.roomboard` de `contenus` (objets ou textes), un `<dir>/a<i>/activite.png` chacun, posés en grille de trois
 *  colonnes par la CLI. Rend le chemin du tableau ; lève si la CLI refuse. */
export function boardWithActivities(dir, nom, contenus, { w = 400, h = 250 } = {}) {
  const board = join(dir, nom);
  const run = (args) => {
    const r = spawnSync("node", [BIN, ...args], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`roomboard ${args[0]} : code ${r.status} ${r.stdout}${r.stderr}`);
  };
  run(["new", board]);
  contenus.forEach((c, i) => {
    const sub = join(dir, `a${i}`);
    mkdirSync(sub, { recursive: true });
    const f = join(sub, "activite.png");
    writeFileSync(f, activitePng(c, { w, h }));
    run(["import", board, f, "--at", `${300 + (i % 3) * 660},${200 + Math.floor(i / 3) * 330}`]);
  });
  return board;
}
