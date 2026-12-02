# OI81 · Une porte unique du pont Wasm, et les tests du moteur sur le vrai Wasm

Étude du 2 décembre 2026, sur `main` 16cb7664. Candidats 1 et 3 du bilan du 30/11, retenus par le canal RoomBoard.
Aucun code ni essai n'est changé par cette étude.

## Verdict

- **Le cœur Rust doit être le seul juge, mais pas par une entrée unique décodée par serde.** Cette entrée coûte
  au moins 77 976 o au module principal (mesuré), deux fois la marge. Le transport reste en fonctions positionnelles ;
  ce qui devient unique, c'est le jugement.
- **Les tests du moteur peuvent passer au vrai Wasm presque tels quels** : 2 261 tests sur 2 311 passent sans
  changement (mesuré). Le temps de la suite monte d'environ 3 % (130 s au lieu de 126 s). Une fois la bascule faite, la fausse liaison (3 921 lignes) peut
  disparaître : aucun test n'utilise d'elle un temps, une taille de chargement ou une mesure.
- **Recommandation : faire avant le chapitre 16**, en quatre lots, dont le premier ne coûte qu'une demi-journée. Effet
  sur la marge Wasm : nul pour les lots de tests ; faible pour le lot du pont (estimé à quelques centaines d'octets au plus, non mesuré).

Prémisse : la décision D36 du socle n'a jamais dit qu'il fallait une fausse liaison pour toujours. Elle disait que le
lot 3 pouvait avancer sur une fausse liaison **jusqu'au merge du lot 2**. C'est la règle « fausse liaison suivie à
chaque commande » qui a rendu le faux permanent : d'abord le plan du lot 4 (`docs/plans/socle-lot4-PLAN.md:17`, tâche T46),
puis `docs/plans/usage-cadrage.md:132` (19/11).

---

## 1. Constat chiffré

### Ce que coûte une commande aujourd'hui

Trois commandes récentes, de trois chantiers. Lignes ajoutées : `git show --numstat` des commits du cœur et du pont TS
(pas du merge), fichiers de code seulement, tests en ligne des fichiers Rust non retranchés ; ordre de grandeur, pas
un compte exact :

| Commande | Chantier, PR | Fichiers de code | Fichiers de test | Lignes de code |
|---|---|---|---|---|
| `SetNameLists` | OH15, #130 | 8 | 4 + 3 blocs en ligne | ≈ 379 |
| `SetCurtain` et `SetSpotlight` | OH13, #137 | 10 | 6 + tests d'interface | ≈ 624 |
| `ApplyGrid` | OG72, #93 | 8 | 3 | ≈ 240 |

Les écritures obligatoires, pour chaque commande :

1. `crates/roomboard-core/src/commands.rs` : variante de `Command` (52 variantes, `:37-432`), branche de `apply`,
   variante de `CommandError` et son message.
2. `crates/roomboard-wasm/src/lib.rs` : fonction positionnelle du pont et son `_inner` (exemples :
   `set_name_lists` `:2044`, `set_cover` `:1157`, `apply_grid` `:1215`).
3. `apps/web/src/core/api.ts` : type de la commande et, souvent, copie des bornes et du message
   (`BAD_NAMES_MESSAGE` `:836`, `BAD_COVER_MESSAGE` `:105`).
4. `apps/web/src/core/wasm-core.ts` : `case` de `apply` (52 `case`, `:662-933`).
5. `apps/web/src/core/fake-core.ts` : `case` de `apply` (52 `case`, `:1703-3007`), plus état, copie, enregistrement,
   lecture et règle de refus (`SetNameLists` touche 10 endroits du faux, de `:86` à `:3807`).
6. `apps/cli/src/ops.ts:12-19` (`COMMAND_TYPES`) et le compte en dur `apps/cli/src/ops.test.ts:46` (`toBe(52)`).

La liste des commandes existe donc six fois : l'enum Rust, l'union `Command` d'`api.ts`, les deux `switch` TS,
`COMMAND_TYPES` et le compte du test.

### Les règles de refus écrites plusieurs fois

| Règle | Cœur | Faux | Autres copies |
|---|---|---|---|
| listes de noms (20 listes, titre 60, 200 noms, nom 80, sans saut de ligne) | `name_lists.rs:72-85` | `fake-core.ts:3793-3800` | constantes `api.ts:831-835` |
| rideau et projecteur (bords finis, w et h > 0, ombre 0,3 à 1, forme) | `cover.rs:96-110` | `fake-core.ts:1339-1344` | `wasm-core.ts:799-812` (pré-contrôle) |
| grille (pas, épaisseur 1 à 8, 16 niveaux, pages) | `grid.rs:194-210`, `page_look.rs:189-208` | `fake-core.ts:3815-3827`, `:2536-2542` | `api.ts:780-787` |
| aspect de case, import de tableau | cœur (`check`, `BadTable`) | faux | `wasm-core.ts:887`, `:899` (pré-contrôle) |
| rang de page | cœur | faux | `wasm-core.ts:216-219` (`checkedRank`) |

Chaque règle existe deux à quatre fois. **Aucune borne ni aucun message ne diverge aujourd'hui** (vérifié pour les
trois commandes), car le contrat `describe.each` les compare. Une divergence de structure existe déjà :

- Le pont lit `NaN` comme « bord absent » (`roomboard-wasm/src/lib.rs:105-117`). Le cœur, lui, refuse un bord non fini
  (`cover.rs:97`). Seul le pré-contrôle de `wasm-core.ts:801` empêche un `NaN` d'être accepté comme « absent ». La règle
  vit donc dans le TS, et le cœur ne la voit jamais par cette porte.
- `ImportTable` (`wasm-core.ts:898-899`) suit le même schéma : le pont code « aucun » par `""`, donc le TS doit
  refuser `""` avant l'appel.

Ces pré-contrôles ont trois causes, toutes liées au codage positionnel du pont :

| Cause | Pré-contrôles | Ce que dit le code |
|---|---|---|
| valeur de sens « absent » ou « aucun » | rideau (`wasm-core.ts:799-801`), `ImportTable` (`:899`) | `NaN` = bord absent ; `""` = aucun |
| conversion silencieuse de wasm-bindgen | rang (`:216-219`, appelé `:676`, `:679`), projecteur (`:810-812`) | « wasm-bindgen tronquerait sans erreur : 0,5 → 0 » (`:214`) ; `Float64Array` convertirait un texte en nombre (`:805-806`) |
| union aplatie en arguments | `SetTableLook` (`:887`) | la clé choisit quel argument positionnel est rempli (`:883-885`) |

Dans les trois cas, le TS juge parce que le pont ne transmet pas la valeur telle quelle.

Le contrat `apps/web/src/core/wasm-core.contract.test.ts` (6 999 lignes) compte 41 blocs `describe.each` joués par les
deux cœurs (318 `it`), 13 blocs `skipIf` du vrai module (dont deux comparent en fait les deux cœurs, `:4372`, `:6983`)
et 6 blocs du faux seul. L'aide partagée `oi68Contrat` (`:6906`, 4 `it`) est jouée une fois par chaque côté. La fausse liaison déclare
cinq écarts (`fake-core.ts:4-7`, `:16-19`, `:23`, `:39`, `:2898`).

L'audit du 21/11 a déjà relevé l'ajout d'une commande (`docs/audits/2026-11-21-audit-architecture.md:130`) et une
règle écrite trois fois (D38, `:105`). Il l'avait laissé de côté : « pas rouvert sans friction nommée ». La friction est
nommée ici.

## 2. Porte unique : le cœur seul juge

### Ce qui a été mesuré et écarté

L'idée la plus directe : une seule fonction `apply(cmd)` dans le pont, qui décode `Command` par serde. Le TS n'aurait
plus qu'à transmettre l'objet. Essai jetable, module principal après `wasm-opt -Oz` (budget 1 572 864 o) :

| Variante | Taille | Écart | Marge |
|---|---|---|---|
| `main` 16cb7664 | 1 537 550 o | — | 35 314 o |
| serde, forme externe, 52 fonctions gardées | 1 734 850 o | +197 300 o | −161 986 o |
| serde, forme interne `tag = "type"` | 1 965 068 o | +427 518 o | −392 204 o |
| serde, forme externe, fonctions positionnelles retirées | 1 615 526 o | +77 976 o | −42 662 o |

Il a fallu un `derive(Deserialize)` sur 33 types. Même dans le meilleur cas, le module dépasse le budget de 42 662 o.
Le pont avait déjà évité `#[serde(untagged)]` pour la même raison (`roomboard-wasm/src/lib.rs:423-426`). **Rejeté.**

### Proposition

Le transport reste positionnel : c'est le plus économe en octets. Ce qui change, c'est **qui juge**.

1. **Pont sans perte**, une réponse par cause (tableau du § 1) :
   - « absent » ou « aucun » : `Option<f64>`, `Option<String>` ou un masque de présence, au lieu de `NaN` ou `""`.
     Le cœur refuse alors lui-même un `NaN` ou une chaîne vide (rideau, `ImportTable`).
   - conversion silencieuse : le rang passe en `f64`, et le cœur refuse un rang non entier ou hors bornes (`BadIndex`).
   - projecteur et `SetTableLook` : un contrôle de **type** reste en TS (un texte là où il faut un nombre, une clé
     inconnue). C'est de la forme, pas une règle de domaine : il ne dit rien des bornes et ne recopie aucune règle du cœur.
     L'autre voie, décoder un `JsValue` dans le pont, n'est pas chiffrée ici.
2. **`wasm-core.ts` ne fait que transmettre.** Quatre des six pré-contrôles disparaissent (bords du rideau
   `:801`, `ImportTable`, rang deux fois). Restent la conversion de forme et les contrôles de type (objet du rideau
   `:799`, projecteur, `SetTableLook`). Les messages
   viennent déjà du `Display` du cœur (`js_message`, `lib.rs:81`) : `api.ts` ne garde que les constantes dont l'interface
   a besoin (bouton grisé à 20 listes, par exemple).
3. **Plus de fausse liaison** (point 3). La règle de refus n'est alors écrite qu'une fois, en Rust.

```mermaid
flowchart LR
  subgraph Avant
    UI1[interface] --> W1[wasm-core.ts<br/>pré-contrôles]
    W1 --> P1[pont positionnel<br/>NaN = absent]
    P1 --> C1[cœur Rust<br/>règles]
    UI1 -.tests.-> F1[fake-core.ts<br/>règles recopiées]
  end
  subgraph Après
    UI2[interface] --> W2[wasm-core.ts<br/>transmet]
    W2 --> P2[pont positionnel<br/>sans perte]
    P2 --> C2[cœur Rust<br/>seul juge]
    UI2 -.tests.-> C2
  end
```

Coût d'une commande après la proposition : `commands.rs`, une fonction du pont, un `case` de `wasm-core.ts`, un type
dans `api.ts`, et un test de contrat. La règle de refus est écrite une fois au lieu de deux à quatre. `fake-core.ts`
n'est plus touché.

### D36 : ce qu'elle dit, et ce qui a changé

> | D36 | Découpage en lots | 5 lots (ci-dessous). Le lot 1 est prêt pour l'après-midi et ne dépend que du squelette
> web. Les lots 2 et 3 peuvent avancer en parallèle (le 3 sur une fausse liaison jusqu'au merge du 2). | …

`docs/plans/socle-cadrage.md:63` (16/11). La fausse liaison y est un échafaudage, borné au merge du lot 2.

Ce qui l'a rendue permanente : le plan du lot 4 (`docs/plans/socle-lot4-PLAN.md:17`, tâche T46), puis
`docs/plans/usage-cadrage.md:132` (19/11), « fausse liaison suivie à chaque commande
ajoutée (contrat `describe.each` fake / vrai cœur) ». Depuis, la référence « D36 » est citée dans le code pour tout
écart du faux (`fake-core.ts:1`, `:2898`, `wasm-core.contract.test.ts:206`).

Ce qui a changé depuis le 16/11 :

- Le vrai module existe, et les tests le chargent déjà, dans 11 fichiers (`initSync`, environ 15 ms par fichier).
- `scripts/verifier.sh:76` construit le Wasm et exige sa présence (`ROOMBOARD_WASM_REQUIRED=1`) avant les tests.
- Le faux a grandi jusqu'à 3 921 lignes et cinq écarts déclarés. Il est devenu le deuxième cœur à tenir.

**Sort de D36 :** elle est tenue et close (le lot 2 est fusionné depuis le 16/11). Ce qui est rouvert, c'est la règle de
`usage-cadrage.md:132`. Proposition : elle est remplacée par « le cœur seul juge ; les tests jouent le vrai module ».

## 3. Les tests du moteur sur le vrai Wasm

Essai jetable : les imports de `fake-core` de `engine`, `app` et `ui` remplacés par le vrai module (alias vitest).

| Périmètre | Tests | Échecs | Durée faux → vrai |
|---|---|---|---|
| `src/engine` | 2 216 | 5 | 28 s → 30 s (+7 %) |
| `src/app` et `src/ui` | 2 993 | 45 | 98 s → 100 s (+2 %) |

61 fichiers de ces trois dossiers importent `fakeCore`, pour 2 311 tests. Les 50 échecs tiennent dans 7 fichiers :

| Fichier | Échecs | Cause |
|---|---|---|
| `app/workspace.test.ts` | 38 | ouvre des octets de `fakeCore.save()`, pas un vrai conteneur (cause supposée) |
| `app/container-io.test.ts` | 4 | même cause |
| `app/fragments.test.ts` | 1 | même cause (« manifeste illisible ») |
| `app/board-session.test.ts` | 2 | lit un document après `free()` (`:1334`, `:1406`) : à creuser, peut-être un vrai défaut |
| `engine/tools/pen.test.ts` | 2 | attend la géométrie grossière du faux (`:115`, `:126`) |
| `engine/tools/select.test.ts` | 2 | média et modèle 3D avec `files: []`, refusés par le vrai (`:585-586`) |
| `engine/fill-target.test.ts` | 1 | document écrit à la main en JSON (`:281`) |

**Le petit faux, réduit aux cas que le Wasm ne peut pas servir.** Le brief cite le temps, la taille de chargement et la
mesure. Aucun des trois n'est servi par le faux aujourd'hui :

- Temps : le cœur n'a pas d'horloge ; `save` reçoit la date en paramètre.
- Faute injectée, comptage d'appels : `vi.spyOn` sur le vrai document fonctionne (`engine.test.ts:4222`,
  `select.test.ts:973`, `open-export.test.ts:70`).
- Chargement lent ou raté : aucun test ne le simule par le faux.

Choix : **pas de module de faux.** Un test qui a besoin d'un chargement lent ou raté enveloppe la fabrique réelle
(`{...core, load}`), comme `board-io.test.ts:462` enveloppe déjà la fabrique pour remplacer `blank`. Les quatre fichiers qui testent le faux lui-même
(`fake-core.test.ts`, `fake-formes.test.ts`, `fake-lines.test.ts`, `fake-geometry-parity.test.ts`) partent avec lui.

Ce qu'il faut :

1. Un seul chargeur, `apps/web/src/test-support/real-core.ts`, à la place des 11 copies du chargement du module
   principal (`git grep -l initSync -- apps/web/src` : 14 fichiers, dont 3 ne chargent que le module `formats`).
2. Un échec clair si le `.wasm` manque (« construis le module : … »), au lieu d'un saut silencieux. Le build des tests
   n'a pas besoin de `wasm-opt` : `cargo build` et `wasm-bindgen` suffisent (1 min 08 s à froid sur la VM).
3. Les 7 fichiers en échec (tableau ci-dessus) corrigés : octets produits par le vrai `save()`, données valides, et une enquête sur
   `free()`.

## 4. Coût et ordre

| Lot | Contenu | Taille | Risque | Essais touchés | Marge Wasm |
|---|---|---|---|---|---|
| L1 | chargeur partagé, échec clair sans `.wasm` | ½ jour | faible | 11 fichiers de test | 0 |
| L2 | `engine`, `app`, `ui` sur le vrai module ; 50 tests corrigés ; enquête `free()` | 1 à 2 jours | moyen (38 tests de `workspace`) | 61 fichiers de test | 0 |
| L3 | pont sans perte, quatre pré-contrôles retirés de `wasm-core.ts` | ½ à 1 jour | faible | contrat (refus `NaN`, `""`, rang) | quelques centaines d'o au plus (estimé, non mesuré) |
| L4 | contrat sur le vrai seul ; `fake-core.ts` et ses 4 fichiers de test retirés ; copies de `api.ts` réduites | ½ jour | faible après L2 | contrat, `core/`, `platform/` (2), `reconnaissance/` (1), `apps/cli/src/pdf-node.test.ts` | 0 |

Ordre : L1, puis L2 et L3 en parallèle, puis L4. Le gain sur chaque commande neuve n'arrive qu'avec L4 : avant, le
`switch` du faux n'a pas de `default` et `tsc` (`strict`) exige un `case`. Si L4 tarde, poser dès L2 un
`default: throw new Error("non joué par le faux")` dans `fake-core.ts`.

**Recommandation : avant le chapitre 16.** Chaque commande du chapitre coûterait sinon un `case` du faux, une copie
de règle et un test de parité. Le gain grandit avec le nombre de commandes ajoutées. L1 et L3 peuvent passer en
premier, même si L2 attend.

Point de vigilance, hors de cette étude : la marge Wasm est de 35 314 o, soit 2 546 o au-dessus de l'alerte
(`MARGE_MIN_PRINCIPAL = 32 768`, `scripts/essais/commun.mjs:17`). Cette proposition ne la consomme pas. Le chapitre 16, lui,
la consommera.

## Ce qui reste supposé

- La cause des 43 échecs « format de fichier » (`workspace`, `container-io`, `fragments`) n'est pas prouvée.
- Les deux accès après `free()` de `board-session.test.ts` peuvent révéler un défaut du produit.
- Le coût en octets de L3 n'est pas mesuré.
- `platform/`, `reconnaissance/` et `apps/cli/src/pdf-node.test.ts` n'ont pas été passés au vrai module.
