// Fabrique des éléments web d'essai (OI69, T9, DA-6, DA-7) : PNG `iTXt` `roomboard-web` écrit ici (sans importer le TS) et
// `.roomboard` « reçu d'un tiers ». Le secret de l'installation n'est pas connu d'ici : tout contenu fabriqué porte la
// marque fausse (64 zéros) ou n'en porte pas, donc le bloc s'ouvre « en pause » (Programme en pause) jusqu'à « Activer ».
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { zipEntries } from "../commun.mjs";

export const FALSE_MARK = "0".repeat(64);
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

/** PNG RVB `w × h` (uni, blanc) portant le contenu `content` (objet `{v:1,type,…}`, marque comprise) dans `iTXt` `roomboard-web`. */
export function webPng({ content, w = 640, h = 400 }) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h, 0xff);
  for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
  const text = Buffer.concat([Buffer.from("roomboard-web\0\0\0\0\0", "latin1"), Buffer.from(JSON.stringify(content), "utf8")]);
  return new Uint8Array(
    Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("iTXt", text), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]),
  );
}

/** ZIP sans compression (méthode 0), entrées dans l'ordre donné. */
function zipStored(entries) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const n = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(n.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(n.length, 28);
    cen.writeUInt32LE(offset, 42);
    locals.push(head, n, data);
    central.push(cen, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, cd, end]));
}

/**
 * `.roomboard` d'un tiers : `base` est un fichier enregistré par l'application avec autant d'éléments web que d'`items`
 * (le document, écrit par le moteur, n'est pas fabriqué ici) ; l'asset PNG du i-ième élément web est remplacé par
 * `webPng(items[i])`, et son empreinte est réécrite (nom d'entrée et citations du document, de même longueur).
 */
export function boardWithWeb(base, items) {
  const entries = [...zipEntries(Buffer.from(base))];
  const pngs = entries.filter(([name]) => /^assets\/[0-9a-f]{64}\.png$/.test(name));
  if (pngs.length !== items.length) throw new Error(`boardWithWeb : ${pngs.length} asset(s) PNG, ${items.length} élément(s) demandé(s)`);
  const swaps = new Map();
  pngs.forEach(([name], i) => {
    const png = items[i].png !== undefined ? Buffer.from(items[i].png) : Buffer.from(webPng(items[i])); // `png` : image gardée telle quelle (pixels de la carte compris)
    swaps.set(name.slice(7, 71), { name: `assets/${createHash("sha256").update(png).digest("hex")}.png`, png });
  });
  const out = entries.map(([name, data]) => {
    const old = name.slice(7, 71);
    if (swaps.has(old) && name.startsWith("assets/")) return [swaps.get(old).name, swaps.get(old).png];
    let text = data;
    if (name === "document.ybin" || name === "manifest.json") {
      let s = data.toString("latin1");
      for (const [o, { name: nn }] of swaps) s = s.split(o).join(nn.slice(7, 71));
      text = Buffer.from(s, "latin1");
    }
    return [name, text];
  });
  return zipStored(out);
}
