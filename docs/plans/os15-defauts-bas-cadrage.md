# OS15 — défauts bas du web (revue OR90) — cadrage

Demande : chaque défaut bas des zones W, P, E, X de la revue OR90 est corrigé, ou écarté avec sa raison ; restes d'OS4, OS11, OS8.

Sources : ordre du canal (24/12) ; notes de zone `~/rapports/or90-revue-annexes/zones/` (chemin, déclencheur, test proposé).

Décisions (tranchées par l'agent, aucune question possible) :
- D1 : la correction proposée par la note est le défaut ; vérifiée d'abord dans le code d'aujourd'hui ; la plus simple.
- D2 : abandon motivé si le point est faux, voulu par une décision du projet, ou plus risqué que son gain.
- D3 : un défaut hors liste se cite, ne se corrige pas.

Scénarios : S1 chaque correction a son test rouge puis vert (ou dit pourquoi il n'y en a pas) ; S2 `verifier.sh --e2e` vert par PR.
