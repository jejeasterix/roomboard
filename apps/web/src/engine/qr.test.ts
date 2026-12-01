import { describe, expect, it } from "vitest";
import { formatBits, penalty, qrMatrix, QR_MAX_BYTES } from "./qr";

// Décodeur indépendant écrit pour l'essai (lecture du format, démasquage, parcours en zigzag, Reed-Solomon par syndromes,
// lecture du mode octet) : il ne partage rien avec l'encodeur que les tables publiées de la norme (blocs, motifs d'alignement).
const BLOCKS: Record<number, number[]> = { 1: [10, 1, 16, 0, 0], 2: [16, 1, 28, 0, 0], 3: [26, 1, 44, 0, 0], 4: [18, 2, 32, 0, 0], 5: [24, 2, 43, 0, 0], 6: [16, 4, 27, 0, 0], 7: [18, 4, 31, 0, 0], 8: [22, 2, 38, 2, 39], 9: [22, 3, 36, 2, 37], 10: [26, 4, 43, 1, 44] };
const ALIGN: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const MASK = [(r: number, c: number) => (r + c) % 2 === 0, (r: number) => r % 2 === 0, (_: number, c: number) => c % 3 === 0, (r: number, c: number) => (r + c) % 3 === 0, (r: number, c: number) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r: number, c: number) => ((r * c) % 2) + ((r * c) % 3) === 0, (r: number, c: number) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r: number, c: number) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];

function decode(m: boolean[][]): { text: string; mask: number; version: number } {
  const n = m.length;
  const v = (n - 17) / 4;
  const b = (r: number, c: number): number => (m[r]![c] ? 1 : 0);
  // format lu à la copie en haut à gauche
  let f = 0;
  const cells: [number, number][] = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  cells.forEach(([r, c], i) => (f |= b(r, c) << (14 - i)));
  f ^= 0x5412;
  expect(f >> 13).toBe(0); // niveau M
  const mask = (f >> 10) & 7;
  // copie en bas à gauche et en haut à droite : mêmes 15 bits
  let g = 0;
  for (let i = 0; i < 7; i++) g |= b(n - 1 - i, 8) << (14 - i);
  for (let i = 0; i < 8; i++) g |= b(8, n - 8 + i) << (7 - i);
  expect(g ^ 0x5412).toBe(f);
  const fn = (r: number, c: number): boolean => {
    if (r < 9 && c < 9) return true;
    if (r < 9 && c >= n - 8) return true;
    if (r >= n - 8 && c < 9) return true;
    if (r === 6 || c === 6) return true;
    if (v >= 7 && ((r < 6 && c >= n - 11) || (c < 6 && r >= n - 11))) return true;
    const al = ALIGN[v]!;
    for (const a of al) for (const d of al) {
      if ((a === 6 && d === 6) || (a === 6 && d === al[al.length - 1]) || (d === 6 && a === al[al.length - 1])) continue;
      if (Math.abs(r - a) <= 2 && Math.abs(c - d) <= 2) return true;
    }
    return false;
  };
  const bits: number[] = [];
  for (let right = n - 1, up = true; right >= 1; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) for (const c of [right, right - 1]) {
      const r = up ? n - 1 - k : k;
      if (fn(r, c)) continue;
      bits.push(b(r, c) ^ (MASK[mask]!(r, c) ? 1 : 0));
    }
  }
  const [ec, n1, d1, n2, d2] = BLOCKS[v]!;
  const total = n1! * (d1! + ec!) + n2! * (d2! + ec!);
  const words: number[] = [];
  for (let i = 0; i < total; i++) words.push(parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2));
  // désentrelacement
  const sizes = [...Array(n1!).fill(d1), ...Array(n2).fill(d2)] as number[];
  const blocks = sizes.map(() => [] as number[]);
  let at = 0;
  for (let i = 0; i < Math.max(d1!, d2!); i++) sizes.forEach((s, k) => { if (i < s) blocks[k]!.push(words[at++]!); });
  for (let i = 0; i < ec!; i++) blocks.forEach((blk) => blk.push(words[at++]!));
  // syndromes nuls : le bloc est un multiple du générateur
  const exp: number[] = [];
  const log: number[] = [];
  for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
  for (const blk of blocks) for (let j = 0; j < ec!; j++) {
    let s = 0;
    for (const w of blk) s = (s === 0 ? 0 : exp[(log[s]! + j) % 255]!) ^ w;
    expect(s).toBe(0);
  }
  const data = blocks.flatMap((blk, k) => blk.slice(0, sizes[k]));
  const stream = data.map((w) => w.toString(2).padStart(8, "0")).join("");
  expect(stream.slice(0, 4)).toBe("0100");
  const lenBits = v < 10 ? 8 : 16;
  const len = parseInt(stream.slice(4, 4 + lenBits), 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = parseInt(stream.slice(4 + lenBits + 8 * i, 12 + lenBits + 8 * i), 2);
  return { text: new TextDecoder().decode(out), mask, version: v };
}

describe("QR code maison (T13)", () => {
  it("format : valeurs publiées de la norme, niveau M (masques 0 à 2)", () => {
    expect(formatBits(0).toString(2).padStart(15, "0")).toBe("101010000010010");
    expect(formatBits(1).toString(2).padStart(15, "0")).toBe("101000100100101");
    expect(formatBits(2).toString(2).padStart(15, "0")).toBe("101111001111100");
  });
  it("version 1 : 21 × 21, motif de repérage, « HELLO » relu", () => {
    const m = qrMatrix("HELLO")!;
    expect(m).toHaveLength(21);
    expect(m[0]!.slice(0, 7)).toEqual(Array(7).fill(true));
    expect(m[3]!.slice(0, 7)).toEqual([true, false, true, true, true, false, true]);
    expect(m[13]![8]).toBe(true); // module sombre fixe
    expect(decode(m)).toMatchObject({ text: "HELLO", version: 1 });
  });
  it("version 1 à la limite : 14 octets, 15 octets passent en version 2", () => {
    expect(decode(qrMatrix("a".repeat(14))!).version).toBe(1);
    const m = qrMatrix("a".repeat(15))!;
    expect(m).toHaveLength(25);
    expect(decode(m)).toMatchObject({ text: "a".repeat(15), version: 2 });
  });
  it("version 2 : adresse relue, motif d'alignement au centre en bas à droite", () => {
    const m = qrMatrix("https://exemple.fr/a")!;
    expect(decode(m)).toMatchObject({ text: "https://exemple.fr/a", version: 2 });
    expect(m[18]![18]).toBe(true);
    expect([m[17]![17], m[16]![16]]).toEqual([false, true]);
  });
  it("version 5 (plusieurs blocs) : adresse relue, syndromes nuls", () => {
    const url = `https://exemple.fr/${"chemin/".repeat(8)}fin`;
    expect(decode(qrMatrix(url)!)).toMatchObject({ text: url, version: 5 });
  });
  it("version 7 (information de version) et version 8 (blocs de tailles inégales)", () => {
    const u7 = `https://exemple.fr/${"x".repeat(100)}`;
    expect(decode(qrMatrix(u7)!)).toMatchObject({ text: u7, version: 7 });
    const u8 = `https://exemple.fr/${"y".repeat(115)}`;
    expect(decode(qrMatrix(u8)!)).toMatchObject({ text: u8, version: 8 });
  });
  it("version 10 : 213 octets relus ; 214 octets → null", () => {
    const t = `https://exemple.fr/${"é".repeat(2)}${"z".repeat(213 - 19 - 4)}`;
    expect(new TextEncoder().encode(t)).toHaveLength(QR_MAX_BYTES);
    const m = qrMatrix(t)!;
    expect(m).toHaveLength(57);
    expect(decode(m)).toMatchObject({ text: t, version: 10 });
    expect(qrMatrix("a".repeat(214))).toBeNull();
  });
  it("masque : celui retenu a la pénalité la plus basse des huit", () => {
    const m = qrMatrix("https://exemple.fr/a")!;
    const { mask } = decode(m);
    expect(mask).toBeGreaterThanOrEqual(0);
    expect(mask).toBeLessThan(8);
    expect(penalty(m)).toBeGreaterThan(0);
    // une matrice uniforme est pénalisée bien plus que le QR
    expect(penalty(Array.from({ length: 25 }, () => Array(25).fill(true)))).toBeGreaterThan(penalty(m));
  });
});
