/** Écrivain GLB 2.0 partagé (OH49) : les tests de modèles et le module des solides fabriquent leurs fichiers ici.
 *  Pur : ni DOM, ni three (la CLI l'importe). */
const enc = new TextEncoder();

/** GLB 2.0 : bloc JSON (complété d'espaces) puis bloc BIN (complété de zéros). */
export function glb(json: object, bin: Uint8Array = new Uint8Array(0)): Uint8Array {
  const j = enc.encode(JSON.stringify(json));
  const jl = Math.ceil(j.length / 4) * 4;
  const bl = Math.ceil(bin.length / 4) * 4;
  const total = 20 + jl + (bl > 0 ? 8 + bl : 0);
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true);
  v.setUint32(4, 2, true);
  v.setUint32(8, total, true);
  v.setUint32(12, jl, true);
  v.setUint32(16, 0x4e4f534a, true);
  out.set(j, 20);
  out.fill(0x20, 20 + j.length, 20 + jl);
  if (bl > 0) {
    v.setUint32(20 + jl, bl, true);
    v.setUint32(24 + jl, 0x004e4942, true);
    out.set(bin, 28 + jl);
  }
  return out;
}
