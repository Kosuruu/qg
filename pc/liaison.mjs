// Crée la liaison téléphone → PC : une clé de chiffrement partagée + la boîte aux lettres
// GitHub privée (dépôt qg-boite). Le code affiché se colle une fois dans l'appli
// (⋯ → Liaison PC), avec un jeton GitHub limité à la boîte. Rien de secret dans le dépôt public.
// node pc/liaison.mjs            → affiche le code existant (ou en crée un)
// node pc/liaison.mjs --nouveau  → nouvelle clé (l'ancien code ne marche plus)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { execSync } from 'node:child_process';

const DOSSIER = process.env.QG_DOSSIER || 'C:/Users/Rub/Documents/PowerShell/qg';
const REPO = process.env.QG_REPO || 'Kosuruu/qg-boite';
const f = join(DOSSIER, 'liaison.json');
mkdirSync(DOSSIER, { recursive: true });

let l = existsSync(f) && !process.argv.includes('--nouveau') ? JSON.parse(readFileSync(f, 'utf8')) : null;
if (!l || !l.repo) {
  l = { repo: REPO, cle: randomBytes(32).toString('base64url') };
  writeFileSync(f, JSON.stringify(l, null, 2));
  writeFileSync(join(DOSSIER, 'etat.json'), JSON.stringify({ vus: [] }));
}
const code = `QG2:${l.repo}:${l.cle}`;
if (!process.env.QG_DOSSIER) { try { execSync('clip', { input: code }); } catch {} }
console.log(code);
