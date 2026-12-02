/** OJ10 : fichier 3D USDZ d'un solide, sans DOM ni three. Un USDZ est un zip « stocké » (méthode 0) dont chaque fichier
 *  commence à un décalage multiple de 64 (exigence d'Apple) ; la scène USD texte (`solide.usda`) en est le premier fichier.
 *  Les arêtes ne sont pas écrites : la visionneuse refuse les courbes (BasisCurves). */
import { crc32 } from "../../platform/png-encode";
import { solidMesh, type SolidSpec } from "./solids";

/** Un cube de 1 unité fait 10 cm. */
export const USDZ_METERS_PER_UNIT = 0.1;

/** Zip sans compression ni chiffrement ni descripteur de données ; données de chaque fichier alignées sur 64 par un champ
 *  extra 0x1986 dans l'en-tête local (4 + remplissage octets). */
export function storedZip(files: readonly { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const pad = (64 - ((off + 30 + name.length + 4) % 64)) % 64;
    const crc = crc32(f.data);
    const head = new Uint8Array(30 + name.length + 4 + pad);
    const v = new DataView(head.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(10, 0, true);
    v.setUint16(12, 0x21, true); // 1980-01-01
    v.setUint32(14, crc, true);
    v.setUint32(18, f.data.length, true);
    v.setUint32(22, f.data.length, true);
    v.setUint16(26, name.length, true);
    v.setUint16(28, 4 + pad, true);
    head.set(name, 30);
    v.setUint16(30 + name.length, 0x1986, true);
    v.setUint16(32 + name.length, pad, true);
    parts.push(head, f.data);
    const c = new Uint8Array(46 + name.length);
    const cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(14, 0x21, true); // 1980-01-01 (heure 0 en 12)
    cv.setUint32(16, crc, true);
    cv.setUint32(20, f.data.length, true);
    cv.setUint32(24, f.data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, off, true);
    c.set(name, 46);
    central.push(c);
    off += head.length + f.data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, off, true);
  const out = new Uint8Array(off + cdSize + 22);
  let p = 0;
  for (const a of [...parts, ...central, end]) { out.set(a, p); p += a.length; }
  return out;
}

/** Nombre court : 5 décimales au plus, sans zéros inutiles, jamais « -0 ». */
function num(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const s = n.toFixed(5).replace(/\.?0+$/, "");
  return s === "-0" || s === "" ? "0" : s;
}
const linear = (b: number): number => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

/** Scène USD texte du solide tel que `solidMesh` le rend (fermé, déplié ou éclaté), un maillage par couleur, posé sur le sol. */
export function solidUsda(s: SolidSpec): string {
  const m = solidMesh(s);
  const byColor = new Map<number, { rgb: readonly [number, number, number]; remap: Map<number, number>; pts: string[]; idx: number[] }>();
  const byte = (i: number): number => Math.round(Math.min(1, Math.max(0, m.faceColors[i]!)) * 255);
  let minY = Infinity;
  for (let t = 0; t + 2 < m.indices.length; t += 3) {
    const a = m.indices[t]! * 3;
    const r = byte(a), gr = byte(a + 1), b = byte(a + 2);
    const key = (r << 16) | (gr << 8) | b;
    let g = byColor.get(key);
    if (g === undefined) { g = { rgb: [r, gr, b], remap: new Map(), pts: [], idx: [] }; byColor.set(key, g); }
    for (let k = 0; k < 3; k++) {
      const v = m.indices[t + k]!;
      let n = g.remap.get(v);
      if (n === undefined) {
        n = g.remap.size;
        g.remap.set(v, n);
        const y = num(m.positions[v * 3 + 1]!);
        minY = Math.min(minY, +y);
        g.pts.push(`(${num(m.positions[v * 3]!)}, ${y}, ${num(m.positions[v * 3 + 2]!)})`);
      }
      g.idx.push(n);
    }
  }
  const groups = [...byColor.values()];
  if (!Number.isFinite(minY)) minY = 0;
  const L: string[] = [
    "#usda 1.0",
    "(",
    '    defaultPrim = "Solide"',
    `    metersPerUnit = ${USDZ_METERS_PER_UNIT}`,
    '    upAxis = "Y"',
    ")",
    "",
    'def Xform "Solide"',
    "{",
    `    double3 xformOp:translate = (0, ${num(-minY)}, 0)`,
    '    uniform token[] xformOpOrder = ["xformOp:translate"]',
    "",
    "    # Pas d'arêtes : la visionneuse refuse les courbes.",
  ];
  groups.forEach((g, i) => {
    // La visionneuse ne dessine que l'avant des triangles (doubleSided ignoré) : chaque triangle est aussi écrit retourné, sur une
    // copie de ses sommets (normales propres à chaque côté). Une face ouverte (patron, moitié de boule, pièce éclatée) se voit
    // ainsi des deux côtés, et un rond dont les triangles regardent vers l'intérieur reste plein.
    const np = g.remap.size;
    const back: number[] = [];
    for (let t = 0; t < g.idx.length; t += 3) back.push(g.idx[t]! + np, g.idx[t + 2]! + np, g.idx[t + 1]! + np);
    L.push(
      `    def Mesh "P${i}" (`,
      '        prepend apiSchemas = ["MaterialBindingAPI"]',
      "    )",
      "    {",
      `        int[] faceVertexCounts = [${Array<string>((2 * g.idx.length) / 3).fill("3").join(", ")}]`,
      `        int[] faceVertexIndices = [${g.idx.join(", ")}, ${back.join(", ")}]`,
      `        point3f[] points = [${g.pts.join(", ")}, ${g.pts.join(", ")}]`,
      '        uniform token subdivisionScheme = "none"',
      `        rel material:binding = </Solide/Materiaux/M${i}>`,
      "    }",
    );
  });
  L.push('    def Scope "Materiaux"', "    {");
  groups.forEach((g, i) => {
    L.push(
      `        def Material "M${i}"`,
      "        {",
      `            token outputs:surface.connect = </Solide/Materiaux/M${i}/Surface.outputs:surface>`,
      '            def Shader "Surface"',
      "            {",
      '                uniform token info:id = "UsdPreviewSurface"',
      `                color3f inputs:diffuseColor = (${g.rgb.map((b) => num(linear(b))).join(", ")})`,
      "                float inputs:roughness = 0.6",
      "                float inputs:metallic = 0",
      "                token outputs:surface",
      "            }",
      "        }",
    );
  });
  L.push("    }", "}", "");
  return L.join("\n");
}

/** Le solide en USDZ : un zip dont le premier et seul fichier est la scène. */
export function solidUsdz(s: SolidSpec): Uint8Array {
  return storedZip([{ name: "solide.usda", data: new TextEncoder().encode(solidUsda(s)) }]);
}
