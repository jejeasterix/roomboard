// OH6 (décision 0340) : aucun terme technique dans les textes visibles de RoomBoard.
// L'essai lit seulement les textes (chaînes, gabarits, texte JSX, index.html, tauri.conf.json), jamais les commentaires.
// Une chaîne jamais montrée (identifiant, journal, type MIME) se dispense par `// vocabulaire : <raison>` sur la ligne d'avant.
// Les violations déjà présentes sont dans `vocabulaire-dette.json` : la dette ne fait que diminuer.
// OH21 : l'essai lit aussi les chaînes Rust montrées (`crates/*/src`, `apps/desktop/src-tauri/src`), voir `vocabulaire-rust.ts` ;
// il saute `tests/`, `#[cfg(test)]`, `#[test]`, les commentaires, les attributs, les journaux, `panic!`, `assert!`, `.expect(…)` et les octets.
// Limite connue : une dispense couvre toute la ligne suivante, pour tous les mots.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { Window } from "happy-dom";
import { beforeAll, describe, expect, it } from "vitest";
import { extraireTextesRust, fichiersRust, normaliser, type Texte } from "./vocabulaire-rust";

export interface Mot {
  readonly mot: string;
  readonly forme: string;
  readonly raison: string;
  readonly proposition: string;
}
export interface Violation {
  readonly fichier: string;
  readonly texte: string;
  readonly mot: string;
}

const DISPENSE = /^\s*(?:\/\/|\{?\s*\/\*)\s*vocabulaire\s*:(.*?)\s*(?:\*\/\s*\}?\s*)?$/;

/** Chaînes, gabarits et texte JSX d'un source, sans les commentaires ni les chaînes qui ne sont pas des textes (import, type, clé). */
export function extraireTextes(source: string, fichier: string): Texte[] {
  const jsx = fichier.endsWith(".tsx");
  const arbre = ts.createSourceFile(fichier, source, ts.ScriptTarget.ES2022, true, jsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lignes = source.split("\n");
  const textes: Texte[] = [];
  const ajouter = (valeur: string, position: number): void => {
    const texte = normaliser(valeur);
    if (texte === "") return;
    const ligne = arbre.getLineAndCharacterOfPosition(position).line;
    const avant = ligne > 0 ? DISPENSE.exec(lignes[ligne - 1] ?? "") : null;
    textes.push({ fichier, texte, ligne: ligne + 1, dispense: avant === null ? null : (avant[1] ?? "").trim() });
  };
  const visiter = (noeud: ts.Node): void => {
    if (ts.isImportDeclaration(noeud) || ts.isExportDeclaration(noeud) || ts.isExternalModuleReference(noeud)) return;
    if (ts.isLiteralTypeNode(noeud) || ts.isTemplateLiteralTypeNode(noeud) || ts.isImportTypeNode(noeud)) return;
    if (ts.isCallExpression(noeud) && noeud.expression.kind === ts.SyntaxKind.ImportKeyword) return;
    if (ts.isElementAccessExpression(noeud)) {
      visiter(noeud.expression);
      return;
    }
    if (ts.isStringLiteral(noeud) || ts.isNoSubstitutionTemplateLiteral(noeud)) {
      const parent = noeud.parent;
      const estUnNom = "name" in parent && (parent as { name?: ts.Node }).name === noeud;
      if (!estUnNom) ajouter(noeud.text, noeud.getStart(arbre));
      return;
    }
    if (ts.isTemplateExpression(noeud)) {
      ajouter(noeud.head.text, noeud.head.getStart(arbre));
      for (const part of noeud.templateSpans) {
        visiter(part.expression);
        ajouter(part.literal.text, part.literal.getStart(arbre));
      }
      return;
    }
    if (ts.isJsxText(noeud)) {
      const brut = noeud.getText(arbre);
      ajouter(brut, noeud.getStart(arbre) + Math.max(0, brut.search(/\S/)));
      return;
    }
    ts.forEachChild(noeud, visiter);
  };
  visiter(arbre);
  return textes;
}

const ATTRIBUTS_HTML = ["title", "aria-label", "placeholder", "alt"] as const;

/** Texte et attributs visibles d'une page HTML (pas les scripts ni les styles). */
export function extraireTextesHtml(html: string, fichier: string): Texte[] {
  const fenetre = new Window();
  const doc = new fenetre.DOMParser().parseFromString(html, "text/html") as unknown as Document;
  const textes: Texte[] = [];
  const ajouter = (valeur: string): void => {
    const texte = normaliser(valeur);
    if (texte !== "") textes.push({ fichier, texte, ligne: 0, dispense: null });
  };
  const visiter = (noeud: Node): void => {
    if (noeud.nodeType === 3) ajouter(noeud.textContent ?? "");
    if (noeud.nodeType !== 1) {
      noeud.childNodes.forEach(visiter);
      return;
    }
    const el = noeud as Element;
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
    for (const nom of ATTRIBUTS_HTML) ajouter(el.getAttribute(nom) ?? "");
    el.childNodes.forEach(visiter);
  };
  visiter(doc.documentElement);
  void fenetre.happyDOM.close();
  return textes;
}

const CLES_TAURI: ReadonlySet<string> = new Set(["productName", "name", "description", "title", "shortDescription", "longDescription"]);

/** Champs visibles de `tauri.conf.json` : nom du produit, titre de fenêtre, nom et description des types de fichier. */
export function extraireTextesTauri(json: string, fichier: string): Texte[] {
  const textes: Texte[] = [];
  const visiter = (valeur: unknown): void => {
    if (Array.isArray(valeur)) {
      valeur.forEach(visiter);
    } else if (valeur !== null && typeof valeur === "object") {
      for (const [cle, v] of Object.entries(valeur)) {
        if (typeof v === "string" && CLES_TAURI.has(cle)) {
          const texte = normaliser(v);
          if (texte !== "") textes.push({ fichier, texte, ligne: 0, dispense: null });
        } else visiter(v);
      }
    }
  };
  visiter(JSON.parse(json));
  return textes;
}

const cle = (v: Violation): string => JSON.stringify([v.fichier, v.texte, v.mot]);

function motEntier(forme: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${forme})(?![\\p{L}\\p{N}_])`, "iu");
}

/** Violations (sans doublon) et dispenses sans raison. Une dispense avec raison écarte le texte. */
export function trouverViolations(textes: readonly Texte[], mots: readonly Mot[]): { violations: Violation[]; dispensesSansRaison: Texte[] } {
  const formes = mots.map((m) => ({ mot: m.mot, re: motEntier(m.forme) }));
  const trouvees = new Map<string, Violation>();
  const dispensesSansRaison: Texte[] = [];
  for (const t of textes) {
    if (t.dispense === "") dispensesSansRaison.push(t);
    if (t.dispense !== null) continue;
    for (const f of formes) {
      if (!f.re.test(t.texte)) continue;
      const v = { fichier: t.fichier, texte: t.texte, mot: f.mot };
      trouvees.set(cle(v), v);
    }
  }
  return { violations: [...trouvees.values()], dispensesSansRaison };
}

/** Nouvelles : violations absentes de la dette. Périmées : entrées de la dette sans violation. */
export function comparerDette(violations: readonly Violation[], dette: readonly Violation[]): { nouvelles: Violation[]; perimees: Violation[] } {
  const connues = new Set(dette.map(cle));
  const presentes = new Set(violations.map(cle));
  return { nouvelles: violations.filter((v) => !connues.has(cle(v))), perimees: dette.filter((v) => !presentes.has(cle(v))) };
}


const MOTS: readonly Mot[] = [
  { mot: "objet", forme: "objets?", raison: "r", proposition: "p" },
  { mot: "OCR", forme: "ocr", raison: "r", proposition: "p" },
];
const verifier = (source: string, fichier = "x.ts") => trouverViolations(extraireTextes(source, fichier), MOTS);

describe("l'essai du vocabulaire : outil", () => {
  it("refuse une chaîne qui contient un mot interdit (pluriel, casse, accents compris)", () => {
    expect(verifier(`const a = "Objet 3D"; const b = 'des objets';`).violations).toEqual([
      { fichier: "x.ts", texte: "Objet 3D", mot: "objet" },
      { fichier: "x.ts", texte: "des objets", mot: "objet" },
    ]);
  });

  it("lit les gabarits, avec ou sans expression", () => {
    const v = verifier("const a = `objet 3D`; const b = `${n} objets hors cadre`;").violations;
    expect(v.map((x) => x.mot)).toEqual(["objet", "objet"]);
  });

  it("lit le texte et les attributs d'un fichier JSX", () => {
    const v = verifier(`const a = () => <button title="Un objet">Objet 3D</button>;`, "x.tsx").violations;
    expect(v.map((x) => x.texte)).toEqual(["Un objet", "Objet 3D"]);
  });

  it("ignore les commentaires", () => {
    expect(verifier(`// un objet\n/* des objets */\nconst a = 1; /** objet */`).violations).toEqual([]);
  });

  it("ne coupe pas un mot plus long, ni un identifiant", () => {
    expect(verifier(`const a = "objectif"; const b = "ocrage"; const c = "objet_3d";`).violations).toEqual([]);
  });

  it("ignore les chaînes qui ne sont pas des textes : import, type littéral, clé de propriété", () => {
    const src = `import x from "objet.js"; type T = "objet"; const o = { "objet": 1 }; const v = o["objet"]; import("objet.js");`;
    expect(verifier(src).violations).toEqual([]);
  });

  it("accepte une chaîne dispensée avec une raison", () => {
    const r = verifier(`// vocabulaire : identifiant de stockage, jamais montré\nconst a = "objet";`);
    expect(r.violations).toEqual([]);
    expect(r.dispensesSansRaison).toEqual([]);
  });

  it("refuse une dispense sans raison", () => {
    const r = verifier(`// vocabulaire :\nconst a = "objet";`);
    expect(r.dispensesSansRaison.map((t) => t.texte)).toEqual(["objet"]);
    const r2 = verifier(`// vocabulaire :   \nconst a = "rien";`);
    expect(r2.dispensesSansRaison.map((t) => t.texte)).toEqual(["rien"]);
  });

  it("ne dispense que la ligne suivante", () => {
    const r = verifier(`// vocabulaire : journal\nconst a = "x";\nconst b = "objet";`);
    expect(r.violations.map((v) => v.texte)).toEqual(["objet"]);
  });

  it("accepte la dispense en commentaire JSX", () => {
    const src = `const a = () => (\n  <p>\n    {/* vocabulaire : texte jamais montré */}\n    objet\n  </p>\n);`;
    expect(verifier(src, "x.tsx").violations).toEqual([]);
  });

  it("lit index.html : texte et attributs title, aria-label, placeholder, alt, pas les scripts", () => {
    const html = `<html><head><title>Mon objet</title><script>var objet = "objet";</script></head><body><p>Rien</p><img alt="un objet" src="objet.png"><input placeholder="OCR" aria-label="objets" title="ok"></body></html>`;
    const v = trouverViolations(extraireTextesHtml(html, "index.html"), MOTS).violations;
    expect(v.map((x) => x.texte).sort()).toEqual(["Mon objet", "OCR", "objets", "un objet"]);
  });

  it("lit tauri.conf.json : productName, name et description", () => {
    const json = JSON.stringify({ productName: "Objet", identifier: "objet.app", bundle: { fileAssociations: [{ ext: ["objet"], name: "Objet RoomBoard", description: "Un OCR", mimeType: "application/x-objet" }] } });
    const v = trouverViolations(extraireTextesTauri(json, "tauri.conf.json"), MOTS).violations;
    expect(v.map((x) => x.texte)).toEqual(["Objet", "Objet RoomBoard", "Un OCR"]);
  });

  it("dette : une entrée de la dette passe, une violation hors dette échoue", () => {
    const a: Violation = { fichier: "a.ts", texte: "Objet", mot: "objet" };
    const b: Violation = { fichier: "b.ts", texte: "Objet", mot: "objet" };
    expect(comparerDette([a], [a])).toEqual({ nouvelles: [], perimees: [] });
    expect(comparerDette([a, b], [a]).nouvelles).toEqual([b]);
  });

  it("dette : une entrée qui n'existe plus fait échouer", () => {
    const a: Violation = { fichier: "a.ts", texte: "Objet", mot: "objet" };
    expect(comparerDette([], [a]).perimees).toEqual([a]);
  });
});

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const lireJson = <T>(chemin: string): T => JSON.parse(readFileSync(join(RACINE, chemin), "utf8")) as T;

/** Sources de l'interface : tous les `.ts` et `.tsx` de `apps/web/src`, hors essais, déclarations et code généré. */
function fichiersSource(dossier: string): string[] {
  const out: string[] = [];
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) {
      if (entree.name !== "wasm" && entree.name !== "wasm-formats" && entree.name !== "node_modules") out.push(...fichiersSource(chemin));
    } else if (/\.tsx?$/.test(entree.name) && !/\.test\.tsx?$/.test(entree.name) && !entree.name.endsWith(".d.ts") && entree.name !== "vocabulaire-rust.ts") {
      out.push(chemin);
    }
  }
  return out.sort();
}

describe("le jeu des activités", () => {
  const faire = (): string => mkdtempSync(join(tmpdir(), "rb-jeu-"));

  it("fichiersJeu lit les .js du jeu des activités", () => {
    const d = faire();
    try {
      mkdirSync(join(d, "a", "1"), { recursive: true });
      writeFileSync(join(d, "a", "1", "a.js"), "");
      writeFileSync(join(d, "b.css"), "");
      expect(fichiersJeu(d)).toEqual([join(d, "a", "1", "a.js")]);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("fichiersJeu : dossier absent, liste vide ; ordre trié", () => {
    expect(fichiersJeu(join(tmpdir(), "rb-jeu-absent-xyz"))).toEqual([]);
    const d = faire();
    try {
      mkdirSync(join(d, "z"), { recursive: true });
      mkdirSync(join(d, "b"), { recursive: true });
      writeFileSync(join(d, "z", "z.js"), "");
      writeFileSync(join(d, "b", "b.js"), "");
      expect(fichiersJeu(d)).toEqual([join(d, "b", "b.js"), join(d, "z", "z.js")]);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("lit les textes de apps/web/public/activites", () => {
    const d = faire();
    try {
      writeFileSync(join(d, "x.js"), 'export const t = "Un widget";');
      const textes = fichiersJeu(d).flatMap((f) => extraireTextes(readFileSync(f, "utf8"), f));
      expect(trouverViolations(textes, lireJson<Mot[]>("apps/web/vocabulaire-interdit.json")).violations.map((v) => v.mot)).toEqual(["widget"]);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});

/** Les `.js` du jeu des activités (il montre des textes), triés ; dossier absent : liste vide. */
export function fichiersJeu(dossier: string): string[] {
  let entrees;
  try {
    entrees = readdirSync(dossier, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const entree of entrees) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) out.push(...fichiersJeu(chemin));
    else if (entree.name.endsWith(".js")) out.push(chemin);
  }
  return out.sort();
}

/** Une lecture : un fichier source, la page HTML ou `tauri.conf.json`. Chacune a son propre test, donc son propre délai. */
interface Unite {
  readonly nom: string;
  readonly lire: () => Texte[];
}

/** Les lectures, dans l'ordre historique : sources web, `.js` du jeu des activités, `index.html`, sources Rust, `tauri.conf.json`. */
function unitesDeLecture(): Unite[] {
  const nomRelatif = (chemin: string): string => relative(RACINE, chemin).replaceAll("\\", "/");
  const unites: Unite[] = fichiersSource(join(RACINE, "apps/web/src")).map((chemin) => {
    const nom = nomRelatif(chemin);
    return { nom, lire: () => extraireTextes(readFileSync(chemin, "utf8"), nom) };
  });
  for (const chemin of fichiersJeu(join(RACINE, "apps/web/public/activites"))) {
    const nom = nomRelatif(chemin);
    unites.push({ nom, lire: () => extraireTextes(readFileSync(chemin, "utf8"), nom) });
  }
  const html = "apps/web/index.html";
  unites.push({ nom: html, lire: () => extraireTextesHtml(readFileSync(join(RACINE, html), "utf8"), html) });
  const crates = readdirSync(join(RACINE, "crates"), { withFileTypes: true }).filter((c) => c.isDirectory());
  const dossiersRust = [...crates.map((c) => `crates/${c.name}/src`), "apps/desktop/src-tauri/src"];
  for (const chemin of fichiersRust(RACINE, dossiersRust)) {
    const nom = nomRelatif(chemin);
    unites.push({ nom, lire: () => extraireTextesRust(readFileSync(chemin, "utf8"), nom) });
  }
  const tauri = "apps/desktop/src-tauri/tauri.conf.json";
  unites.push({ nom: tauri, lire: () => extraireTextesTauri(readFileSync(join(RACINE, tauri), "utf8"), tauri) });
  return unites;
}

describe("textes visibles de RoomBoard (décision 0340)", () => {
  const mots = lireJson<Mot[]>("apps/web/vocabulaire-interdit.json");
  const dette = lireJson<Violation[]>("apps/web/vocabulaire-dette.json");
  const unites = unitesDeLecture();
  const lus = new Map<string, Texte[]>();
  const textesDe = (unite: Unite): Texte[] => {
    let textes = lus.get(unite.nom);
    if (textes === undefined) {
      textes = unite.lire();
      lus.set(unite.nom, textes);
    }
    return textes;
  };
  let calcule: ReturnType<typeof trouverViolations> | undefined;
  const resultat = (): ReturnType<typeof trouverViolations> => (calcule ??= trouverViolations(unites.flatMap(textesDe), mots));

  // Un test par lecture : aucun délai ne couvre toute l'analyse (plus de 290 fichiers). `%s` garde le chemin entier (`$nom` le coupe à 40 signes).
  it.each(unites.map((u) => [u.nom, u] as const))("lit les textes de %s", (_nom, unite) => {
    textesDe(unite);
  });

  it("le fichier de mots est complet et ses formes sont des expressions valides", () => {
    expect(mots.length).toBeGreaterThan(0);
    for (const m of mots) {
      expect(m.mot, "mot").not.toBe("");
      expect(m.raison, `raison de ${m.mot}`).not.toBe("");
      expect(m.proposition, `proposition pour ${m.mot}`).not.toBe("");
      expect(() => new RegExp(m.forme, "iu"), `forme de ${m.mot}`).not.toThrow();
    }
    expect(new Set(mots.map((m) => m.mot)).size).toBe(mots.length);
  });

  it("le fichier de mots garde les mots de départ de la décision 0340", () => {
    const depart = ["objet", "vectoriel", "vecteur", "matriciel", "raster", "métrique", "OCR", "métadonnée", "instance", "asset", "payload", "rendu", "pixel"];
    expect(mots.map((m) => m.mot)).toEqual(expect.arrayContaining(depart));
  });

  it("la dette ne cite que des mots connus, sans doublon", () => {
    const connus = new Set(mots.map((m) => m.mot));
    expect(dette.filter((d) => !connus.has(d.mot))).toEqual([]);
    expect(new Set(dette.map(cle)).size).toBe(dette.length);
  });

  // Les contrôles qui suivent reprennent les lectures ci-dessus. Lancés seuls, le crochet les fait lui-même, sous son propre délai.
  describe("contrôle de tous les textes", () => {
    beforeAll(() => {
      resultat();
    });

    it("aucune dispense « // vocabulaire : » sans raison", () => {
      expect(resultat().dispensesSansRaison.map((t) => `${t.fichier}:${t.ligne} « ${t.texte} »`)).toEqual([]);
    });

    it("aucun texte visible nouveau ne contient un terme technique (sinon : le réécrire en mots de tous les jours)", () => {
      const { nouvelles } = comparerDette(resultat().violations, dette);
      const propositions = new Map(mots.map((m) => [m.mot, m.proposition]));
      expect(nouvelles.map((v) => `${v.fichier} : « ${v.texte} » contient « ${v.mot} » → ${propositions.get(v.mot) ?? ""}`)).toEqual([]);
    });

    it("la dette ne fait que diminuer : une entrée corrigée doit être retirée de vocabulaire-dette.json", () => {
      const { perimees } = comparerDette(resultat().violations, dette);
      expect(perimees.map((v) => `${v.fichier} : « ${v.texte} » (${v.mot})`)).toEqual([]);
    });
  });
});
