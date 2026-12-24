#!/usr/bin/env node
// OJ48 : la passe ci.yml de la PR vaut-elle l'e2e de la tête intégrée ? Lu par scripts/verifier.sh --e2e.
//   node scripts/ci-couvre-e2e.mjs [--tete <sha>]      (sans option : la tête est HEAD, l'arbre doit être propre)
// Code 0 et une ligne « PR #N, run <id> <url> … » : couverte, verifier.sh ne rejoue pas ce que la CI a joué.
// Code 1 et une ligne qui dit pourquoi : non prouvée, verifier.sh joue tout l'e2e. Jamais d'autre code ; le doute rejoue.
//
// Couverte, seulement si les faits suivants sont lus :
//   1. la tête contient la pointe de main (`git merge-base --is-ancestor`) : la fusion que GitHub a jouée (refs/pull/N/merge, tête + main du
//      moment) a alors l'arbre de la tête, même si main a avancé depuis, et la fusion locale sur main aura ce même arbre. Sans cela, la CI
//      a joué une fusion que la tête seule ne montre pas ;
//   2. une passe ci.yml `pull_request` existe pour ce commit exact ; la plus récente fait foi (une verte suivie d'une rouge rejoue) ;
//   3. elle est terminée, verte, à sa première tentative (un « Re-run failed jobs » cache le rouge de la tentative d'avant) ;
//   4. sa tâche `e2e` est verte (sautée ou absente, par exemple dépôt privé : rejeu) ;
//   5. aucun essai n'a été rejoué par la CI (ROOMBOARD_E2E_REJOUER, « REJOUÉ » dans le journal) : la VM ne rejoue jamais un rouge ;
//      et ce journal est entier : il finit par « e2e OK » et saute exactement les essais prévus (E2E_SAUTES_PAR_CI de verifier.sh) ;
//   6. l'arbre n'a aucune modification non validée (avec --tete, ce fait est sans objet).
// La passe de GitHub saute des essais (ROOMBOARD_SANS_ESSAIS_TEMPS, ROOMBOARD_E2E_SAUTER de ci.yml) : verifier.sh les joue toujours.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

class Refus extends Error {}
const refus = (raison) => {
  throw new Refus(raison);
};
const lancer = (commande, args) => spawnSync(commande, args, { encoding: "utf8", timeout: 120_000, maxBuffer: 256 * 1024 * 1024 });
const lire = (commande, args) => {
  const r = lancer(commande, args);
  if (r.status !== 0) throw new Error(`${commande} ${args.slice(0, 3).join(" ")} : ${(r.stderr || r.error?.message || `code ${r.status}`).split("\n")[0]}`);
  return r.stdout.trim();
};
const json = (commande, args) => JSON.parse(lire(commande, args));
const court = (sha) => sha.slice(0, 8);

/** Vrai si `ancetre` est dans l'histoire de `tete` ; un objet inconnu est d'abord rapatrié (git fetch), puis relu. */
function contient(tete, ancetre) {
  let r = lancer("git", ["merge-base", "--is-ancestor", ancetre, tete]);
  if (r.status === 128) {
    lancer("git", ["fetch", "--quiet", "origin", "main"]);
    r = lancer("git", ["merge-base", "--is-ancestor", ancetre, tete]);
  }
  if (r.status !== 0 && r.status !== 1) throw new Error(`git merge-base : code ${r.status}`);
  return r.status === 0;
}

function verifier(teteDemandee) {
  if (!teteDemandee && lire("git", ["status", "--porcelain", "--untracked-files=no"])) refus("modifications non validées dans l'arbre");
  const tete = teteDemandee || lire("git", ["rev-parse", "HEAD"]);

  const main = lire("git", ["ls-remote", "origin", "refs/heads/main"]).split(/\s/)[0];
  if (!main) refus("pointe de main illisible (git ls-remote)");
  if (!contient(tete, main)) refus(`la tête ${court(tete)} ne contient pas la pointe de main ${court(main)} : intégrer origin/main, pousser, attendre la passe de la PR`);

  const passe = json("gh", ["run", "list", "--workflow", "ci.yml", "--event", "pull_request", "--commit", tete, "--limit", "20", "--json", "databaseId,status,conclusion,attempt,createdAt,headSha,url"])
    .filter((r) => r.headSha === tete)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!passe) refus(`aucune passe ci.yml de PR pour ${court(tete)}`);
  if (passe.status !== "completed") refus(`passe ${passe.databaseId} de ${court(tete)} pas terminée (${passe.status}) : l'attendre (gh run watch ${passe.databaseId}) évite le rejeu`);
  if (passe.conclusion !== "success") refus(`passe ${passe.databaseId} de ${court(tete)} : ${passe.conclusion || "sans verdict"}`);
  if (passe.attempt > 1) refus(`passe ${passe.databaseId} relancée (tentative ${passe.attempt}) : le rouge de la première tentative n'est plus lu`);

  const { jobs } = json("gh", ["run", "view", String(passe.databaseId), "--json", "jobs"]);
  const e2e = jobs.find((j) => /^e2e\b/.test(j.name));
  if (!e2e || e2e.conclusion !== "success") refus(`passe ${passe.databaseId} : tâche e2e ${e2e ? e2e.conclusion : "absente"}`);
  const journal = lire("gh", ["run", "view", String(passe.databaseId), "--log", "--job", String(e2e.databaseId)]);
  const rejoues = journal.match(/REJOUÉ \(ROOMBOARD_E2E_REJOUER=1\) : \S+/g);
  if (rejoues) refus(`la CI a rejoué ${rejoues.length} essai(s) rouge(s) (${[...new Set(rejoues.map((l) => l.split(" : ")[1]))].join(", ")}) : la VM ne rejoue jamais un rouge`);
  // T1-3 (OS8) : une preuve positive. Un journal vide ou coupé (gh rend 0) ne dit pas « rejoué » non plus.
  if (!/verifier\.sh : e2e OK$/m.test(journal)) refus(`passe ${passe.databaseId} : journal de la tâche e2e sans « e2e OK » (vide ou coupé)`);
  const sautes = new Set([...journal.matchAll(/verifier\.sh : SAUTÉ \([^)]*\) : (?:\S*\/)?(\S+)/g)].map((m) => m[1]));
  const prevus = /^E2E_SAUTES_PAR_CI="(.*)"$/m.exec(readFileSync(new URL("./verifier.sh", import.meta.url), "utf8"))[1].split(" ");
  const enTrop = [...sautes].filter((n) => !prevus.includes(n));
  if (enTrop.length > 0) refus(`la CI a sauté ${enTrop.join(", ")}, que verifier.sh ne rejouerait pas ici`);
  if (sautes.size < prevus.length) refus(`passe ${passe.databaseId} : journal de la tâche e2e incomplet (${sautes.size} essais sautés lus, ${prevus.length} attendus)`);

  let numero = "PR ?";
  try {
    const pr = json("gh", ["api", `repos/{owner}/{repo}/actions/runs/${passe.databaseId}`]).pull_requests?.[0]?.number;
    if (pr) numero = `PR #${pr}`;
  } catch {
    // le numéro n'est qu'une citation : la preuve est le run
  }
  const reposes = journal.match(/REPOSÉ — .*/g)?.length ?? 0; // toucher perdu, reposé par l'essai : ni un rejeu ni un silence
  return `${numero}, run ${passe.databaseId} ${passe.url} (tête ${court(tete)} contient main ${court(main)}${reposes > 0 ? ` ; ${reposes} toucher(s) reposé(s) par un essai` : ""})`;
}

export { verifier };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf("--tete");
  try {
    console.log(verifier(i > 0 ? process.argv[i + 1] : ""));
  } catch (e) {
    console.log(e instanceof Refus ? e.message : `vérification impossible : ${String(e.message).split("\n")[0]}`);
    process.exitCode = 1;
  }
}
