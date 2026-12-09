#!/usr/bin/env node
// OI77 (D13) : fabrique les pages de test de la lecture du texte, avec les polices livrées du dépôt.
// Sorties figées dans apps/web/src/fixtures/ : oi77-page-scannee-fr.{png,txt}, oi77-page-scannee-fr-degradee.png,
// oi77-page-en.{png,txt}. A4 à 150 dpi (1240 × 1754), niveaux de gris 8 bits. Déterministe (aléa à graine fixe).
// Usage : node scripts/essais/oi77-page-test.mjs [--sortie <dossier>]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { ROOT, loadPlaywright } from "./commun.mjs";

export const TEXTE_FR = [
  "L’été dernier, à Besançon, la sœur d’Hélène a rédigé un compte rendu très détaillé sur l’œuvre d’Émile Zola.",
  "Où êtes-vous allés ? Ça m’étonne, déjà, qu’ils n’aient pas répondu à l’invitation, même après l’échéance fixée.",
  "Le garçon, ému, a ouvert la fenêtre ; naïvement, il croyait que l’île était déserte, mais des canoës glissaient près du rivage.",
  "À l’école maternelle, les élèves apprennent les règles de l’alphabet français : accents aigus, graves et circonflexes, tréma et cédille.",
  "Ôtez ces objets inutiles, s’il vous plaît, car l’étagère doit supporter la lourde bibliothèque léguée par l’ancien maître.",
  "ÉCOLE, ÎLE, ÀÇÔ : même les majuscules accentuées doivent être reconnues, sans oublier l’Œuvre complète et l’Être humain.",
  "Après la pluie, le soleil éclaire la forêt humide ; les noisetiers, très âgés, abritent des hérissons, des écureuils et quelques rêveurs.",
].join("\n");

export const TEXTE_EN = [
  "The quick brown fox jumps over the lazy dog near the old river bridge.",
  "Teachers can write notes on the board, and students read them from any seat in the room.",
  "It's a simple page: a few short lines of plain English text for the language test.",
].join("\n");

const W = 1240;
const H = 1754;

function html(texte, fontB64, taillePx) {
  const paras = texte.split("\n").map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join("");
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:L;src:url(data:font/ttf;base64,${fontB64})}
html,body{margin:0;background:#fff}
body{width:794px;height:1123px;padding:0;position:relative}
main{position:absolute;left:76px;top:94px;width:642px;font:${taillePx}px/1.5 L,serif;color:#111;text-align:left}
p{margin:0 0 14px}
</style><main>${paras}</main>`;
}

/** PNG en niveaux de gris 8 bits (type 0), filtre « Paeth » pour de petits fichiers. */
export function pngGris(w, h, px) {
  const crcT = new Int32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c;
  });
  const crc = (b) => {
    let c = -1;
    for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
  const chunk = (t, d) => {
    const b = Buffer.alloc(12 + d.length);
    b.writeUInt32BE(d.length, 0);
    b.write(t, 4, "latin1");
    d.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length);
    return b;
  };
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 4;
    for (let x = 0; x < w; x++) {
      const a = x ? px[y * w + x - 1] : 0;
      const b = y ? px[(y - 1) * w + x] : 0;
      const c = x && y ? px[(y - 1) * w + x - 1] : 0;
      const p = a + b - c;
      const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      raw[y * (w + 1) + 1 + x] = (px[y * w + x] - pred) & 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

async function rendre(browser, texte, fontB64, taillePx, degrade) {
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: W / 794 });
  await page.setContent(html(texte, fontB64, taillePx));
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ type: "png" });
  const b64 = await page.evaluate(
    async ({ src, degrade, W, H }) => {
      const img = new Image();
      img.src = "data:image/png;base64," + src;
      await img.decode();
      let seed = 12345;
      const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.fillStyle = "#fff";
      g.fillRect(0, 0, W, H);
      if (degrade) {
        g.filter = "blur(0.9px)";
        g.translate(W / 2, H / 2);
        g.rotate((1 * Math.PI) / 180);
        g.translate(-W / 2, -H / 2);
      }
      g.drawImage(img, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data;
      const out = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) {
        let v = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
        if (degrade) {
          v = 28 + v * 0.88; // contraste réduit
          v += (rnd() < 0.5 ? 0 : 1) * 8 * (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.15 ? 1 : 0); // grain clairsemé
          if (rnd() < 0.002) v = rnd() < 0.5 ? 40 : 235; // poussières
          v = Math.round(v / 16) * 16;
        }
        out[i] = Math.max(0, Math.min(255, v));
      }
      let s = "";
      for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768));
      return btoa(s);
    },
    { src: png.toString("base64"), degrade, W, H },
  );
  await page.close();
  return Buffer.from(b64, "base64");
}

async function main() {
  const i = process.argv.indexOf("--sortie");
  const sortie = i > 0 ? process.argv[i + 1] : join(ROOT, "apps", "web", "src", "fixtures");
  mkdirSync(sortie, { recursive: true });
  const pw = await loadPlaywright();
  if (!pw) throw new Error("playwright introuvable (PLAYWRIGHT_MODULE)");
  const fontB64 = readFileSync(join(ROOT, "apps/web/public/fonts/liberation/LiberationSerif-Regular.ttf")).toString("base64");
  const browser = await pw.chromium.launch();
  try {
    const jeux = [
      ["oi77-page-scannee-fr.png", TEXTE_FR, 14.67, false],
      ["oi77-page-scannee-fr-degradee.png", TEXTE_FR, 14.67, true],
      ["oi77-page-en.png", TEXTE_EN, 14.67, false],
    ];
    for (const [nom, texte, taille, degrade] of jeux) {
      const px = await rendre(browser, texte, fontB64, taille, degrade);
      writeFileSync(join(sortie, nom), pngGris(W, H, px));
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(sortie, "oi77-page-scannee-fr.txt"), TEXTE_FR + "\n");
  writeFileSync(join(sortie, "oi77-page-en.txt"), TEXTE_EN + "\n");
  console.log("pages écrites dans", sortie);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
