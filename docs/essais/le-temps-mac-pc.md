# Essais de plateforme — le temps (OH14)

Joués à la main sur le PC (WebView2, Windows) et le Mac (WKWebView, macOS), hors des tests de la VM (profil ; cadrage #38).
Chaque ligne : le geste, l'attendu, puis le résultat lu et la date, à remplir pendant l'essai.

| # | essai | geste | attendu | PC | Mac |
|---|---|---|---|---|---|
| P1 | Son de fin | Minuteur « 1 min », « Son » coché, « Démarrer », attendre la fin | trois notes douces, environ 2 s, aucun message d'erreur | | |
| P2 | Son au clavier | Recharger, Ctrl+Maj+O, ↓, Entrée, 1, Entrée, attendre la fin | trois notes (Entrée compte comme un geste) | | |
| P3 | Mise en veille | Minuteur « 3 min », « Démarrer », mettre le poste en veille 1 min, le réveiller | le reste a baissé d'au moins 1 min, ou la fin est arrivée ; noter l'écart lu (H2-1) | | |
| P4 | Plein écran de présentation | Minuteur lancé, Ctrl+Maj+Entrée dans l'application | fenêtre visible au-dessus de la page, onglets montrés ; toucher la fenêtre, Espace : pause | | |
| P5 | Fin en présentation | « Passer à la page suivante » coché, fin du minuteur en plein écran | la page suivante ; sur la dernière page, aucune page ajoutée | | |
| P6 | Écran tactile | Glisser la poignée et le coin, tirer une aiguille de l'horloge en exercice | la fenêtre suit le doigt, la page ne défile pas, aucun menu du navigateur au doigt tenu | | |

Hypothèses vérifiées ici : H2-1 (le temps compté pendant une mise en veille), H2-11 (le son après « Démarrer » dans
WebView2 et WKWebView).
