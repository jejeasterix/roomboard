#!/usr/bin/env node
// OR91 : tableau de N traits « manuscrits » (24 points par trait, pression variable), rangés en lignes sur la page
// 1920 × 1080 : opérations de la CLI, une par ligne. Toujours le même tableau pour un même N.
// Seul : node traits.mjs 1500 | node apps/cli/dist/roomboard.mjs run --new --out n1500.roomboard --ops -
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function operationsTraits(n) {
  const cols = 60;
  const rows = Math.max(1, Math.ceil(n / cols));
  const dy = Math.min(40, 1000 / rows);
  let s = 12345;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = 30 + (i % cols) * 31;
    const y = 30 + Math.floor(i / cols) * dy;
    const points = [];
    for (let k = 0; k < 24; k++) {
      const t = k / 23;
      points.push(+(x + t * 22 + Math.sin(t * 9 + i) * 3).toFixed(2), +(y + Math.abs(Math.sin(t * Math.PI * 2 + i * 0.7)) * dy * 0.6 + rnd()).toFixed(2), +(0.35 + 0.3 * Math.sin(t * Math.PI)).toFixed(3));
    }
    out.push(JSON.stringify({ type: "CommitStroke", page: "$page:0", points, style: { color: "#1e3a8a", width: 4 } }));
  }
  return out.join("\n") + "\n";
}

/** Octets du fichier `.roomboard` de N traits, écrit par la CLI construite du dépôt `racine`. */
export function tableauTraits(n, racine) {
  const dir = mkdtempSync(join(tmpdir(), "roomboard-traits-"));
  try {
    const out = join(dir, "traits.roomboard");
    execFileSync(process.execPath, [join(racine, "apps", "cli", "dist", "roomboard.mjs"), "run", "--new", "--out", out, "--ops", "-"], { input: operationsTraits(n), stdio: ["pipe", "ignore", "inherit"] });
    return readFileSync(out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.stdout.write(operationsTraits(Number(process.argv[2] ?? 300)));
