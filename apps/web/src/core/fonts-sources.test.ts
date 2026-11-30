import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ttfFace } from "../../../../scripts/essais/fabriques/ttf.mjs";
import { SHIPPED_FACES } from "./fonts";

// OH1 (D7, D9, D30) : fichiers de police livrés, empreintes, licences, provenance unique.
interface FontSource {
  readonly family: string; readonly bold: boolean; readonly italic: boolean; readonly fichier: string; readonly url: string;
  readonly version: string; readonly sha256: string; readonly licence: string; readonly preuve: string; readonly lu_le: string;
}
const FONTS = fileURLToPath(new URL("../../public/fonts/", import.meta.url));
const raw = JSON.parse(readFileSync(new URL("../../fonts/SOURCES.json", import.meta.url), "utf8")) as { format: string; schema: number; faces: FontSource[] };
const NOTICE = readFileSync(new URL("../../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");
const FAMILIES = ["Carlito", "Caladea", "Liberation Sans", "Liberation Serif", "Liberation Mono", "Gelasio", "Comic Relief"];
const DIRS = ["carlito", "caladea", "liberation", "gelasio", "comic-relief"];
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]));

describe("polices livrées (OH1, D9, D30)", () => {
  it("SOURCES.json : 26 faces, format et schéma, fichiers uniques, 4 faces par famille sauf Comic Relief (2, sans italique)", () => {
    expect([raw.format, raw.schema, raw.faces.length]).toEqual(["roomboard-font-sources", 1, 26]);
    expect(new Set(raw.faces.map((f) => f.fichier)).size).toBe(26);
    expect([...new Set(raw.faces.map((f) => f.family))].sort()).toEqual([...FAMILIES].sort());
    for (const fam of FAMILIES) {
      const styles = raw.faces.filter((f) => f.family === fam).map((f) => `${f.bold}|${f.italic}`).sort();
      expect(styles, fam).toEqual(fam === "Comic Relief" ? ["false|false", "true|false"] : ["false|false", "false|true", "true|false", "true|true"]);
    }
  });
  it("chaque face : fichier présent, SHA-256 égal, licence OFL-1.1, adresse https, version, preuve et date de lecture", () => {
    for (const f of raw.faces) {
      expect(f.fichier, f.fichier).toMatch(/^(carlito|caladea|liberation|gelasio|comic-relief)\/[A-Za-z]+-(Regular|Bold|Italic|BoldItalic)\.ttf$/);
      const path = join(FONTS, f.fichier);
      expect(existsSync(path), f.fichier).toBe(true);
      expect(createHash("sha256").update(readFileSync(path)).digest("hex"), f.fichier).toBe(f.sha256);
      expect(f.licence, f.fichier).toBe("OFL-1.1");
      expect(f.url, f.fichier).toMatch(/^https:\/\//);
      expect(f.version.trim().length, f.fichier).toBeGreaterThan(0);
      expect(f.preuve, f.fichier).toMatch(/Open Font License/i);
      expect(f.lu_le, f.fichier).toMatch(/^2026-\d\d-\d\d$/);
    }
  });
  it("un OFL.txt par dossier, texte de l'OFL 1.1, aucune licence GNU", () => {
    for (const d of DIRS) {
      const t = readFileSync(join(FONTS, d, "OFL.txt"), "utf8");
      expect(t, d).toMatch(/SIL OPEN FONT LICENSE/i);
      expect(t, d).toMatch(/Version 1\.1/);
      expect(t, d).not.toMatch(/GNU (General|Lesser|Affero) Public License/i);
    }
  });
  it("public/fonts ne contient que les 26 TTF de SOURCES.json et les 5 OFL.txt", () => {
    expect(walk(FONTS).sort()).toEqual([...raw.faces.map((f) => f.fichier), ...DIRS.map((d) => `${d}/OFL.txt`)].sort());
  });
  it("taille livrée relevée : moins de 16 Mio au total (garde-fou, aucune police oubliée en double)", () => {
    const total = raw.faces.reduce((s, f) => s + readFileSync(join(FONTS, f.fichier)).byteLength, 0);
    expect(total).toBeLessThan(16 * 1024 * 1024);
  });
  it("THIRD_PARTY_NOTICES : section « Polices livrées (OH1) », SOURCES.json et chaque famille nommés", () => {
    expect(NOTICE).toContain("## Polices livrées (OH1)");
    expect(NOTICE).toContain("apps/web/fonts/SOURCES.json");
    for (const fam of ["Carlito", "Caladea", "Liberation", "Gelasio", "Comic Relief"]) expect(NOTICE, fam).toContain(fam);
  });
});

describe("faces livrées : table du code et fichiers (OH1, D30)", () => {
  it("SHIPPED_FACES de core/fonts.ts = projection de SOURCES.json (famille, gras, italique, fichier)", () => {
    const key = (f: { family: string; bold: boolean; italic: boolean; file: string }) => `${f.file}|${f.family}|${f.bold}|${f.italic}`;
    expect(SHIPPED_FACES.map(key).sort()).toEqual(raw.faces.map((f) => key({ ...f, file: f.fichier })).sort());
  });
  it("famille de la table name (ID 1) et bits gras/italique de head.macStyle de chaque fichier = SOURCES.json", () => {
    for (const f of raw.faces) {
      const t = ttfFace(new Uint8Array(readFileSync(join(FONTS, f.fichier))));
      expect([t.family, t.bold, t.italic], f.fichier).toEqual([f.family, f.bold, f.italic]);
    }
  });
});
