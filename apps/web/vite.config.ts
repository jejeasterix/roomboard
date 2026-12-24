import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";

// D27 : chemins relatifs, l'application se sert de n'importe quel dossier (coque, file://, serveur local).
// vite-plugin-solid impose jsdom aux essais : on garde « node » par défaut, les essais de composants
// demandent happy-dom par leur première ligne `// @vitest-environment happy-dom`.
// C10b (DAB4) : le Worker des classeurs importe le module Wasm `formats` ; format ES exigé (même fichier `.wasm` émis).
// C12 (PF11) : ressources de pdf.js servies en local sous `./pdfjs/` (copiées au build, lues dans node_modules en
// développement) ; morceaux nommés `pdfjs-*.js` et `pdf-lib-*.js` (PC5), chargés seulement par import dynamique.
const PDFJS_DIR = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
const PDFJS_ASSETS: readonly string[] = ["cmaps", "standard_fonts", "wasm"];
// quickjs-eval (script des formulaires PDF) n'est pas copié : CSP sans eval, aucun besoin de C12.
const SKIPPED = /^quickjs|^LICENSE_(PDFJS_)?QUICKJS$/;

function pdfjsAssets(): Plugin {
  return {
    name: "roomboard-pdfjs-assets",
    configureServer(server) {
      server.middlewares.use("/pdfjs", (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? "").split("?")[0] ?? "").replace(/^\/+/, "");
        const [dir, file, ...rest] = rel.split("/");
        if (dir === undefined || file === undefined || rest.length > 0 || SKIPPED.test(file) || !PDFJS_ASSETS.includes(dir) || file.includes("..")) {
          next();
          return;
        }
        try {
          res.end(readFileSync(join(PDFJS_DIR, dir, file)));
        } catch {
          next();
        }
      });
    },
    generateBundle() {
      for (const dir of PDFJS_ASSETS) {
        for (const file of readdirSync(join(PDFJS_DIR, dir))) {
          if (SKIPPED.test(file)) continue;
          this.emitFile({ type: "asset", fileName: `pdfjs/${dir}/${file}`, source: readFileSync(join(PDFJS_DIR, dir, file)) });
        }
      }
    },
  };
}

// OH46 M4 (#31) : polices et feuilles de MathLive servies en local sous `./mathlive/` (copiées au build, lues dans
// node_modules en développement) ; le code dans le morceau `mathlive-*.js`, chargé seulement par `platform/mathlive-load.ts`.
// Les sons ne sont pas copiés (`soundsDirectory = null`). Chemin lu sous node_modules : `exports` du paquet ne donne pas
// `package.json` (lien de pnpm sous apps/web/node_modules).
const MATHLIVE_DIR = fileURLToPath(new URL("./node_modules/mathlive/", import.meta.url));
const MATHLIVE_FILES: readonly string[] = ["mathlive-static.css", "mathlive-fonts.css"];
const mathliveFonts = (): string[] => readdirSync(join(MATHLIVE_DIR, "fonts")).filter((f) => f.endsWith(".woff2"));

function mathliveAssets(): Plugin {
  return {
    name: "roomboard-mathlive-assets",
    configureServer(server) {
      server.middlewares.use("/mathlive", (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? "").split("?")[0] ?? "").replace(/^\/+/, "");
        const ok = MATHLIVE_FILES.includes(rel) || (rel.startsWith("fonts/") && mathliveFonts().includes(rel.slice(6)));
        if (!ok) {
          next();
          return;
        }
        res.end(readFileSync(join(MATHLIVE_DIR, rel)));
      });
    },
    generateBundle() {
      for (const f of MATHLIVE_FILES) this.emitFile({ type: "asset", fileName: `mathlive/${f}`, source: readFileSync(join(MATHLIVE_DIR, f)) });
      for (const f of mathliveFonts()) this.emitFile({ type: "asset", fileName: `mathlive/fonts/${f}`, source: readFileSync(join(MATHLIVE_DIR, "fonts", f)) });
    },
  };
}

// OI77 (D3) : ressources de la lecture du texte servies en local sous `./reconnaissance/` : le Worker de tesseract.js,
// les trois variantes du cœur que sa `getCore` peut demander (résolues DEPUIS tesseract.js, jamais un cœur déclaré à part)
// et les langues de `reconnaissance-langues/`. `worker.min.js.LICENSE.txt` n'est pas émis (avis dans THIRD_PARTY_NOTICES.md).
const TESSERACT_DIR = dirname(createRequire(import.meta.url).resolve("tesseract.js/package.json"));
const TESSERACT_CORE_DIR = dirname(createRequire(join(TESSERACT_DIR, "package.json")).resolve("tesseract.js-core/package.json"));
const LANGUES_DIR = join(dirname(fileURLToPath(import.meta.url)), "reconnaissance-langues");
const RECONNAISSANCE_ASSETS: ReadonlyMap<string, string> = new Map([
  ["worker.min.js", join(TESSERACT_DIR, "dist", "worker.min.js")],
  ...["relaxedsimd-lstm", "simd-lstm", "lstm"].map((v): [string, string] => [`tesseract-core-${v}.wasm.js`, join(TESSERACT_CORE_DIR, `tesseract-core-${v}.wasm.js`)]),
  ...readdirSync(LANGUES_DIR).filter((f) => f.endsWith(".traineddata.gz")).map((f): [string, string] => [f, join(LANGUES_DIR, f)]),
]);

function reconnaissanceAssets(): Plugin {
  return {
    name: "roomboard-reconnaissance-assets",
    configureServer(server) {
      server.middlewares.use("/reconnaissance", (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? "").split("?")[0] ?? "").replace(/^\/+/, "");
        const src = RECONNAISSANCE_ASSETS.get(rel);
        if (src === undefined) {
          next();
          return;
        }
        res.setHeader("Content-Type", rel.endsWith(".js") ? "application/javascript" : "application/gzip");
        res.end(readFileSync(src));
      });
    },
    generateBundle() {
      for (const [name, src] of RECONNAISSANCE_ASSETS) this.emitFile({ type: "asset", fileName: `reconnaissance/${name}`, source: readFileSync(src) });
    },
  };
}

const chunkOf = (id: string): string | undefined =>
  id.includes("/node_modules/pdfjs-dist/")
    ? "pdfjs"
    : /\/node_modules\/(?:pdf-lib|@pdf-lib\/[^/]+|pako)\//.test(id)
      ? "pdf-lib"
      : id.includes("/node_modules/three/")
        ? "three"
        : id.includes("/node_modules/mathlive/")
          ? "mathlive"
          : undefined;

// OS6 (F1-1) : `vite preview` en https, pour l'essai sur iPad (`crypto.subtle` n'existe qu'en contexte sûr) : dossier de
// `cle.pem` et `cert.pem` (docs/essais/formule-mac-pc.md § 2). Sans la variable, rien ne change.
const CERT = process.env["ROOMBOARD_CERT"];

export default defineConfig({
  ...(CERT === undefined ? {} : { preview: { https: { key: readFileSync(join(CERT, "cle.pem")), cert: readFileSync(join(CERT, "cert.pem")) } } }),
  base: "./",
  plugins: [solid(), pdfjsAssets(), reconnaissanceAssets(), mathliveAssets()],
  worker: { format: "es" },
  build: { rollupOptions: { output: { manualChunks: chunkOf } } },
  test: { environment: "node" },
});
