// QR code écrit à la main (ISO/IEC 18004) : mode octet, niveau de correction M, versions 1 à 10, masque choisi par la
// pénalité de la norme (règles N1 à N4). Aucune dépendance. `qrMatrix` rend la matrice sans zone de silence.

/** Octets de données les plus longs : version 10, niveau M (216 mots − 4 bits de mode − 16 bits de longueur). */
export const QR_MAX_BYTES = 213;

// [mots de correction par bloc, blocs du groupe 1, mots de données par bloc du groupe 1, blocs du groupe 2, mots du groupe 2], niveau M.
const BLOCKS: readonly (readonly [number, number, number, number, number])[] = [
  [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0],
  [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44],
];
const ALIGN: readonly (readonly number[])[] = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const dataWords = (v: number): number => {
  const [, n1, d1, n2, d2] = BLOCKS[v - 1]!;
  return n1 * d1 + n2 * d2;
};

// Corps de Galois GF(256), polynôme 0x11d.
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]!;
const mul = (a: number, b: number): number => (a === 0 || b === 0 ? 0 : EXP[LOG[a]! + LOG[b]!]!);

function ecWords(data: readonly number[], n: number): number[] {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array<number>(gen.length + 1).fill(0);
    gen.forEach((c, j) => {
      next[j] = next[j]! ^ c;
      next[j + 1] = next[j + 1]! ^ mul(c, EXP[i]!);
    });
    gen = next;
  }
  const rem = new Array<number>(n).fill(0);
  for (const d of data) {
    const f = d ^ rem.shift()!;
    rem.push(0);
    for (let j = 0; j < n; j++) rem[j] = rem[j]! ^ mul(gen[j + 1]!, f);
  }
  return rem;
}

function codewords(bytes: Uint8Array, v: number): number[] {
  const bits: number[] = [];
  const put = (val: number, len: number): void => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  const cap = dataWords(v) * 8;
  put(0b0100, 4);
  put(bytes.length, v < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  put(0, Math.min(4, cap - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const [ec, n1, d1, n2, d2] = BLOCKS[v - 1]!;
  const blocks: number[][] = [];
  let at = 0;
  for (let b = 0; b < n1 + n2; b++) {
    const len = b < n1 ? d1 : d2;
    blocks.push(data.slice(at, at + len));
    at += len;
  }
  const ecs = blocks.map((b) => ecWords(b, ec));
  const out: number[] = [];
  const longest = Math.max(d1, d2);
  for (let i = 0; i < longest; i++) for (const b of blocks) if (i < b.length) out.push(b[i]!);
  for (let i = 0; i < ec; i++) for (const e of ecs) out.push(e[i]!);
  return out;
}

const MASKS: readonly ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** Format 15 bits, niveau M (00) et masque `mask` : BCH(15,5) puis masque 0x5412. */
export function formatBits(mask: number): number {
  const data = mask; // 00 (M) puis 3 bits de masque
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
function versionBits(v: number): number {
  let rem = v;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
  return (v << 12) | rem;
}

interface Grid {
  readonly size: number;
  readonly dark: boolean[][];
  readonly fixed: boolean[][];
}

function frame(v: number): Grid {
  const size = 17 + 4 * v;
  const dark = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (r: number, c: number, d: boolean): void => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    dark[r]![c] = d;
    fixed[r]![c] = true;
  };
  const finder = (r0: number, c0: number): void => {
    for (let dr = -1; dr <= 7; dr++)
      for (let dc = -1; dc <= 7; dc++) {
        const ring = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        set(r0 + dr, c0 + dc, ring !== 4 && ring !== 2 && dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6);
      }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  const al = ALIGN[v - 1]!;
  for (const r of al)
    for (const c of al) {
      if ((r === 6 && c === 6) || (r === 6 && c === al[al.length - 1]) || (c === 6 && r === al[al.length - 1])) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
  set(size - 8, 8, true); // module sombre fixe
  for (let i = 0; i < 9; i++) {
    set(8, i, false);
    set(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    set(8, size - 1 - i, false);
    set(size - 1 - i, 8, false);
  }
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  set(size - 8, 8, true);
  if (v >= 7) {
    const vb = versionBits(v);
    for (let i = 0; i < 18; i++) {
      const bit = ((vb >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      set(a, b, bit);
      set(b, a, bit);
    }
  }
  return { size, dark, fixed };
}

function place(g: Grid, words: readonly number[], v: number): void {
  const bits: boolean[] = [];
  for (const w of words) for (let i = 7; i >= 0; i--) bits.push(((w >> i) & 1) === 1);
  const rest = v === 1 ? 0 : v <= 6 ? 7 : 0;
  for (let i = 0; i < rest; i++) bits.push(false);
  let k = 0;
  for (let right = g.size - 1, up = true; right >= 1; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let n = 0; n < g.size; n++) {
      const r = up ? g.size - 1 - n : n;
      for (const c of [right, right - 1]) {
        if (g.fixed[r]![c]) continue;
        g.dark[r]![c] = bits[k++] ?? false;
      }
    }
  }
}

function writeFormat(dark: boolean[][], size: number, mask: number): void {
  const f = formatBits(mask);
  const bit = (i: number): boolean => ((f >> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) dark[i]![8] = bit(i);
  dark[7]![8] = bit(6);
  dark[8]![8] = bit(7);
  dark[8]![7] = bit(8);
  for (let i = 9; i < 15; i++) dark[8]![14 - i] = bit(i);
  for (let i = 0; i < 8; i++) dark[8]![size - 1 - i] = bit(i);
  for (let i = 8; i < 15; i++) dark[size - 15 + i]![8] = bit(i);
  dark[size - 8]![8] = true;
}

/** Pénalité N1 à N4 de la norme. */
export function penalty(m: readonly (readonly boolean[])[]): number {
  const n = m.length;
  let p = 0;
  const line = (get: (i: number) => boolean): void => {
    let run = 1;
    for (let i = 1; i < n; i++) {
      if (get(i) === get(i - 1)) run++;
      else {
        if (run >= 5) p += run - 2;
        run = 1;
      }
    }
    if (run >= 5) p += run - 2;
    // N3 : 1011101 précédé ou suivi de 4 modules clairs
    for (let i = 0; i + 7 <= n; i++) {
      if (!(get(i) && !get(i + 1) && get(i + 2) && get(i + 3) && get(i + 4) && !get(i + 5) && get(i + 6))) continue;
      const before = i >= 4 && [1, 2, 3, 4].every((d) => !get(i - d));
      const after = i + 11 <= n && [7, 8, 9, 10].every((d) => !get(i + d));
      if (before) p += 40;
      if (after) p += 40;
    }
  };
  for (let a = 0; a < n; a++) {
    line((i) => m[a]![i]!);
    line((i) => m[i]![a]!);
  }
  for (let r = 0; r + 1 < n; r++)
    for (let c = 0; c + 1 < n; c++) if (m[r]![c] === m[r]![c + 1] && m[r]![c] === m[r + 1]![c] && m[r]![c] === m[r + 1]![c + 1]) p += 3;
  let dark = 0;
  for (const row of m) for (const d of row) if (d) dark++;
  p += Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
  return p;
}

/** Matrice du QR (vrai = module sombre), sans zone de silence ; null au-delà de 213 octets UTF-8. */
export function qrMatrix(text: string): boolean[][] | null {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > QR_MAX_BYTES) return null;
  let v = 1;
  while (v <= 10) {
    const bitsNeeded = 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
    if (bitsNeeded <= dataWords(v) * 8) break;
    v++;
  }
  if (v > 10) return null;
  const words = codewords(bytes, v);
  let best: boolean[][] | null = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const g = frame(v);
    place(g, words, v);
    for (let r = 0; r < g.size; r++) for (let c = 0; c < g.size; c++) if (!g.fixed[r]![c] && MASKS[mask]!(r, c)) g.dark[r]![c] = !g.dark[r]![c];
    writeFormat(g.dark, g.size, mask);
    const score = penalty(g.dark);
    if (score < bestScore) {
      bestScore = score;
      best = g.dark;
    }
  }
  return best;
}
