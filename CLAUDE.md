# QG

Carnet d'idées perso (jeux, projets, tâches) en PWA statique, pour iPhone. En ligne : https://kosuruu.github.io/qg/

- Aucune donnée en ligne : les idées vivent dans le localStorage du téléphone (clé `qg-idees-v1`). Sauvegarde/restauration JSON dans le menu « ⋯ ».
- « Envoyer au PC » : si le téléphone est relié (⋯ → Liaison PC : code `QG2:<owner/repo>:<clé>` + jeton GitHub fine-grained limité au dépôt privé Kosuruu/qg-boite, droit Issues lecture/écriture), chaque idée part chiffrée (AES-GCM) comme issue dans qg-boite. Sinon, partage de lignes `# QG <date>` / `Titre | consigne` à coller sur le PC (option `i` du menu du matin).
- Appairage (sans copier de code) : `node pc/liaison.mjs --appairer` ouvre 15 min ; le téléphone (jeton seul) crée la clé et la dépose dans une issue « qg-appairage » ; le PC l'enregistre puis supprime l'issue (= acceptée) ou la ferme vidée (= refusée).
- PC : `pc/ecoute.mjs` (lancé au démarrage par Startup\QG - écoute.vbs, une instance via port 47813) relève qg-boite toutes les 20 s avec le jeton de `gh`, déchiffre, ajoute à Documents\PowerShell\a-faire.txt, supprime l'issue, ouvre un onglet Windows Terminal (`pc/recu.ps1`, choix d'un numéro = lance Claude dessus). Clé et état dans Documents\PowerShell\qg (liaison.json = secret, jamais dans le dépôt). `node pc/liaison.mjs` réaffiche le code (et le copie) ; `--nouveau` change la clé. Variables QG_DOSSIER, QG_LISTE, QG_SANS_FENETRE, QG_PORT, QG_INTERVALLE pour tester sans fenêtre. ntfy.sh testé et abandonné : il bloque les envois depuis une page web.
- Fichiers : index.html, style.css, app.js, sw.js (réseau d'abord, cache hors ligne : monter VERSION à chaque changement), manifest.webmanifest, icons/ (générées par `node scripts/icones.mjs`), fonts/ (Chakra Petch, OFL, fontsource).
- Style : fond acier #0B0E12, une seule couleur vive (ambre #FF9A3C), titres Chakra Petch en capitales espacées, texte système. Minimaliste.
- Prochaine étape possible : état du PC (audit) dans l'appli. Rien de sensible en public.
