// Essai de scripts/ci-couvre-e2e.mjs (OJ48) : node --test scripts/tests/ci-couvre-e2e.test.mjs
// `git` et `gh` sont simulés (un dossier de faux exécutables dans PATH) : aucun réseau, aucun vrai dépôt.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const SCRIPT = new URL("../ci-couvre-e2e.mjs", import.meta.url).pathname;
const TETE = "a".repeat(40);
const MAIN = "b".repeat(40);
const PASSE = { databaseId: 111, status: "completed", conclusion: "success", attempt: 1, createdAt: "2026-12-05T17:35:05Z", headSha: TETE, url: "https://gh/run/111" };

/** Les essais que la CI saute, lus dans verifier.sh (verifier-e2e.test.sh compare cette liste à ci.yml). */
const SAUTES = /^E2E_SAUTES_PAR_CI="(.*)"$/m.exec(readFileSync(new URL("../verifier.sh", import.meta.url), "utf8"))[1].split(" ");
const saute = (n) => `2026-12-05T17:50:01Z verifier.sh : SAUTÉ (ROOMBOARD_E2E_SAUTER) : scripts/essais/${n} ; il reste joué par l'e2e de la VM\n`;
const FIN = "2026-12-05T17:55:01Z verifier.sh : e2e OK\n";
const JOURNAL = SAUTES.map(saute).join("") + FIN;

/** Un état du monde ; `situation` remplace les valeurs par défaut (une PR verte, tête qui contient main, aucun essai rejoué). */
function monde(situation = {}) {
  const s = {
    sale: "",
    runsPr: [PASSE],
    jobs: [{ databaseId: 1, name: "suite (verifier.sh)", conclusion: "success" }, { databaseId: 2, name: "e2e (verifier.sh --e2e)", conclusion: "success" }],
    journal: JOURNAL,
    mainTip: MAIN,
    ancetre: 0, // code de `git merge-base --is-ancestor main tête` : 0 contient, 1 ne contient pas, 128 objet inconnu (puis 0 après le fetch)
    numeroPr: 195,
    ...situation,
  };
  const dossier = mkdtempSync(join(tmpdir(), "oj48-"));
  const ecrire = (nom, corps) => {
    writeFileSync(join(dossier, nom), `#!/usr/bin/env bash\n${corps}\n`);
    chmodSync(join(dossier, nom), 0o755);
  };
  const json = (v) => `cat <<'EOF'\n${JSON.stringify(v)}\nEOF`;
  ecrire(
    "git",
    `case "$*" in
  "status --porcelain --untracked-files=no") printf '%s' ${JSON.stringify(s.sale)} ;;
  "rev-parse HEAD") echo ${TETE} ;;
  "ls-remote origin refs/heads/main") ${s.mainTip ? `printf '%s\\trefs/heads/main\\n' ${s.mainTip}` : "true"} ;;
  "fetch --quiet origin main") touch "${dossier}/fetch" ;;
  "merge-base --is-ancestor ${MAIN} "*)
    if [ ${s.ancetre} = 128 ] && [ -f "${dossier}/fetch" ]; then exit 0; fi
    exit ${s.ancetre} ;;
  *) echo "git inattendu : $*" >&2; exit 9 ;;
esac`,
  );
  ecrire(
    "gh",
    `case "$*" in
  "run list --workflow ci.yml --event pull_request --commit "*) ${s.horsLigne ? "echo 'gh : pas de réseau' >&2; exit 1" : json(s.runsPr)}
  ;;
  "run view "*" --json jobs") ${json({ jobs: s.jobs })}
  ;;
  "run view "*" --log --job "*) cat <<'EOF'
${s.journal}EOF
  ;;
  "api repos/{owner}/{repo}/actions/runs/"*) ${json({ pull_requests: s.numeroPr ? [{ number: s.numeroPr }] : [] })}
  ;;
  *) echo "gh inattendu : $*" >&2; exit 9 ;;
esac`,
  );
  return dossier;
}

function lancer(situation, args = []) {
  const dossier = monde(situation);
  try {
    const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", env: { ...process.env, PATH: `${dossier}:${process.env.PATH}` } });
    return { code: r.status, sortie: r.stdout.trim() };
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}
const refuse = (r, motif) => {
  assert.equal(r.code, 1, r.sortie);
  assert.match(r.sortie, motif);
};

test("tête qui contient main, PR verte, e2e vert, rien rejoué : couverte, run cité", () => {
  const r = lancer();
  assert.equal(r.code, 0, r.sortie);
  assert.match(r.sortie, /PR #195/);
  assert.match(r.sortie, /run 111/);
  assert.match(r.sortie, /https:\/\/gh\/run\/111/);
});

test("tête qui ne contient pas la pointe de main : rejeu, même avec une passe verte (la CI a joué une autre fusion)", () => {
  refuse(lancer({ ancetre: 1 }), /ne contient pas la pointe de main/);
});

test("pointe de main inconnue de la copie locale : un fetch, puis la tête qui la contient est couverte", () => {
  const r = lancer({ ancetre: 128 });
  assert.equal(r.code, 0, r.sortie);
});

test("pointe de main illisible : rejeu", () => {
  refuse(lancer({ mainTip: "" }), /pointe de main illisible/);
});

test("passe de la PR rouge : rejeu", () => {
  refuse(lancer({ runsPr: [{ ...PASSE, conclusion: "failure" }] }), /failure/);
});

test("passe encore en cours : rejeu, et dit comment l'attendre", () => {
  refuse(lancer({ runsPr: [{ ...PASSE, status: "in_progress", conclusion: "" }] }), /pas terminée.*gh run watch 111/);
});

test("passe relancée (tentative 2) : rejeu", () => {
  refuse(lancer({ runsPr: [{ ...PASSE, attempt: 2 }] }), /tentative 2/);
});

test("aucune passe pour la tête (CI absente) : rejeu", () => {
  refuse(lancer({ runsPr: [] }), /aucune passe/);
});

test("passe d'une autre tête : rejeu", () => {
  refuse(lancer({ runsPr: [{ ...PASSE, headSha: "c".repeat(40) }] }), /aucune passe/);
});

test("la plus récente des passes de la tête fait foi : verte puis rouge, rejeu", () => {
  const rouge = { ...PASSE, databaseId: 112, conclusion: "failure", createdAt: "2026-12-05T17:45:00Z" };
  refuse(lancer({ runsPr: [PASSE, rouge] }), /failure/);
  refuse(lancer({ runsPr: [rouge, PASSE] }), /failure/);
});

test("tâche e2e sautée (dépôt privé) : rejeu", () => {
  refuse(lancer({ jobs: [{ databaseId: 1, name: "suite (verifier.sh)", conclusion: "success" }, { databaseId: 2, name: "e2e (verifier.sh --e2e)", conclusion: "skipped" }] }), /e2e skipped/);
});

test("tâche e2e absente : rejeu", () => {
  refuse(lancer({ jobs: [{ databaseId: 1, name: "suite (verifier.sh)", conclusion: "success" }] }), /e2e absente/);
});

test("un essai rejoué par la CI (rouge puis vert) : rejeu, l'essai est nommé", () => {
  const journal = "2026-12-05T17:50:01Z verifier.sh : REJOUÉ (ROOMBOARD_E2E_REJOUER=1) : scripts/essais/c3-groupes-navigateur.mjs a rendu 1 au premier passage\n" + JOURNAL;
  refuse(lancer({ journal }), /rejoué 1 essai.*c3-groupes-navigateur\.mjs.*ne rejoue jamais/);
});

// T1-3 (OS8) : la preuve est une marque positive, pas l'absence d'une chaîne.
test("journal vide ou coupé avant la fin (gh rend 0) : rejeu", () => {
  refuse(lancer({ journal: "" }), /journal.*sans « e2e OK »/);
  refuse(lancer({ journal: SAUTES.map(saute).join("") }), /journal.*sans « e2e OK »/);
});

test("la CI a sauté un essai de plus que prévu : rejeu, l'essai est nommé", () => {
  refuse(lancer({ journal: saute("c3-groupes-navigateur.mjs") + JOURNAL }), /sauté.*c3-groupes-navigateur\.mjs/);
});

test("un toucher reposé par un essai : couverte, et c'est dit", () => {
  const r = lancer({ journal: "2026-12-05T17:50:01Z REPOSÉ — toucher jamais arrivé à la page : x\n" + JOURNAL });
  assert.equal(r.code, 0, r.sortie);
  assert.match(r.sortie, /1 toucher\(s\) reposé/);
});

test("journal coupé au début (un saut attendu manque) : rejeu", () => {
  refuse(lancer({ journal: SAUTES.slice(1).map(saute).join("") + FIN }), /journal.*incomplet/);
});

test("modifications non validées dans l'arbre : rejeu", () => {
  refuse(lancer({ sale: " M scripts/verifier.sh\n" }), /non validées/);
});

test("gh en panne : rejeu, sans planter", () => {
  refuse(lancer({ horsLigne: true }), /vérification impossible/);
});

test("--tete lit un autre commit que HEAD et ne regarde pas l'arbre", () => {
  const autre = "d".repeat(40);
  const r = lancer({ sale: " M x\n", runsPr: [{ ...PASSE, databaseId: 7, headSha: autre, url: "u7" }] }, ["--tete", autre]);
  assert.equal(r.code, 0, r.sortie);
  assert.match(r.sortie, /run 7 u7 \(tête dddddddd contient main/);
});

test("numéro de PR introuvable : couverte quand même, le dit", () => {
  const r = lancer({ numeroPr: 0 });
  assert.equal(r.code, 0, r.sortie);
  assert.match(r.sortie, /PR \?/);
});
