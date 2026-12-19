# QG

Carnet d'idées perso (jeux, projets, tâches) en PWA statique, pour iPhone. En ligne : https://kosuruu.github.io/qg/

- Aucune donnée en ligne : les idées vivent dans le localStorage du téléphone (clé `qg-idees-v1`). Sauvegarde/restauration JSON dans le menu « ⋯ ».
- « Envoyer au PC » partage (ou copie) des lignes au format du menu du matin : `# QG <date>` puis `Titre | consigne pour Claude`. Sur le PC, l'option `i` du menu du matin (Documents\PowerShell\demarrage.ps1) lit le presse-papiers et ajoute les lignes nouvelles à a-faire.txt.
- Fichiers : index.html, style.css, app.js, sw.js (réseau d'abord, cache hors ligne : monter VERSION à chaque changement), manifest.webmanifest, icons/ (générées par `node scripts/icones.mjs`), fonts/ (Chakra Petch, OFL, fontsource).
- Style : fond acier #0B0E12, une seule couleur vive (ambre #FF9A3C), titres Chakra Petch en capitales espacées, texte système. Minimaliste.
- Prochaine étape prévue : synchro téléphone ↔ PC et état du PC (audit), seulement une fois le PC réinstallé et sûr. Rien de sensible en public.
