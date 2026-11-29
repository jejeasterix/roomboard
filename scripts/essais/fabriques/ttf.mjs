// Lecteur minimal des fichiers TrueType (OH1, D39) : tables name, head, hhea, hmtx, cmap (format 4). Aucune dépendance.
// Lu par pdfPolicesLargeurs (largeurs), le contrôle des fichiers livrés (D30) et l'essai OH1. Ni TTC, ni CFF.

/** Tables du fichier : étiquette → début. */
function tables(dv) {
  const out = new Map();
  if (dv.byteLength < 12) return out;
  const n = dv.getUint16(4);
  for (let i = 0; i < n; i++) {
    const at = 12 + 16 * i;
    const tag = String.fromCharCode(dv.getUint8(at), dv.getUint8(at + 1), dv.getUint8(at + 2), dv.getUint8(at + 3));
    out.set(tag, dv.getUint32(at + 8));
  }
  return out;
}

function need(t, tag) {
  const at = t.get(tag);
  if (at === undefined) throw new Error(`police : table ${tag} absente`);
  return at;
}

/** Nom `id` de la table name : Windows Unicode (3, 1 ou 10) d'abord, sinon Mac Roman (1, 0). */
function nameOf(dv, base, id) {
  const count = dv.getUint16(base + 2);
  const strings = base + dv.getUint16(base + 4);
  let mac = null;
  for (let i = 0; i < count; i++) {
    const r = base + 6 + 12 * i;
    const [platform, encoding, , nameId, length, offset] = [0, 2, 4, 6, 8, 10].map((k) => dv.getUint16(r + k));
    if (nameId !== id) continue;
    const at = strings + offset;
    if (platform === 3 && (encoding === 1 || encoding === 10)) {
      let s = "";
      for (let k = 0; k + 1 < length; k += 2) s += String.fromCharCode(dv.getUint16(at + k));
      return s;
    }
    if (platform === 1 && encoding === 0 && mac === null) {
      let s = "";
      for (let k = 0; k < length; k++) s += String.fromCharCode(dv.getUint8(at + k));
      mac = s;
    }
  }
  if (mac === null) throw new Error(`police : nom ${id} absent`);
  return mac;
}

/** Glyphe d'un point de code par la sous-table cmap format 4 (3, 1) ou (0, *) ; 0 si absent. */
function cmap4(dv, base) {
  const n = dv.getUint16(base + 2);
  let sub = -1;
  for (let i = 0; i < n && sub < 0; i++) {
    const r = base + 4 + 8 * i;
    const platform = dv.getUint16(r);
    const encoding = dv.getUint16(r + 2);
    const at = base + dv.getUint32(r + 4);
    if (dv.getUint16(at) === 4 && ((platform === 3 && encoding === 1) || platform === 0)) sub = at;
  }
  if (sub < 0) throw new Error("police : cmap format 4 absente");
  const segX2 = dv.getUint16(sub + 6);
  const ends = sub + 14;
  const starts = ends + segX2 + 2;
  const deltas = starts + segX2;
  const ranges = deltas + segX2;
  return (cp) => {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0xffff) return 0;
    for (let s = 0; s < segX2; s += 2) {
      if (dv.getUint16(ends + s) < cp) continue;
      const start = dv.getUint16(starts + s);
      if (start > cp) return 0;
      const delta = dv.getInt16(deltas + s);
      const range = dv.getUint16(ranges + s);
      if (range === 0) return (cp + delta) & 0xffff;
      const g = dv.getUint16(ranges + s + range + 2 * (cp - start));
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  };
}

/** Face lue : famille (name ID 1), unités par em, bits gras et italique (head.macStyle), glyphe et avance (hmtx). */
export function ttfFace(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const t = tables(dv);
  const head = need(t, "head");
  const unitsPerEm = dv.getUint16(head + 18);
  const macStyle = dv.getUint16(head + 44);
  const metrics = dv.getUint16(need(t, "hhea") + 34);
  const hmtx = need(t, "hmtx");
  const glyph = cmap4(dv, need(t, "cmap"));
  const family = nameOf(dv, need(t, "name"), 1);
  const advanceOf = (g) => dv.getUint16(hmtx + 4 * Math.min(g, metrics - 1));
  return { family, unitsPerEm, bold: (macStyle & 1) !== 0, italic: (macStyle & 2) !== 0, glyph, advance: (cp) => advanceOf(glyph(cp)) };
}
