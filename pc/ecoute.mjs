// Écoute du QG sur le PC : relève toutes les 20 s la boîte aux lettres GitHub privée
// (issues du dépôt qg-boite) où le téléphone dépose ses idées chiffrées (AES-GCM, clé connue
// seulement du téléphone et du PC). Chaque idée valide est ajoutée au menu du matin et montrée
// dans un onglet de terminal ; chaque message relevé est ensuite supprimé de la boîte.
// Lancé à l'ouverture de session (Démarrage → « QG - écoute.vbs »). Une seule instance.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import net from 'node:net';

const ICI = dirname(fileURLToPath(import.meta.url));
const DOSSIER = process.env.QG_DOSSIER || 'C:/Users/Rub/Documents/PowerShell/qg';
const LISTE = process.env.QG_LISTE || 'C:/Users/Rub/Documents/PowerShell/a-faire.txt';
const SANS_FENETRE = !!process.env.QG_SANS_FENETRE;   // pour les tests
const PORT_VERROU = Number(process.env.QG_PORT || 47813);
const INTERVALLE = Number(process.env.QG_INTERVALLE || 20000);
const GH = 'C:/Program Files/GitHub CLI/gh.exe';
mkdirSync(DOSSIER, { recursive: true });

const journal = msg => {
  const l = `${new Date().toISOString()} ${msg}\n`;
  try { appendFileSync(join(DOSSIER, 'ecoute.log'), l); } catch {}
  if (SANS_FENETRE) process.stdout.write(l);
};

// Une seule écoute à la fois : le port local sert de verrou
await new Promise(ok => {
  const v = net.createServer().once('error', () => { journal('déjà lancée, je quitte'); process.exit(0); });
  v.listen(PORT_VERROU, '127.0.0.1', ok);
});

const fichierLiaison = join(DOSSIER, 'liaison.json');
const { repo } = JSON.parse(readFileSync(fichierLiaison, 'utf8'));
let cleAes = null;
async function chargerCle() {
  const { cle } = JSON.parse(readFileSync(fichierLiaison, 'utf8'));
  cleAes = cle ? await crypto.subtle.importKey('raw', Buffer.from(cle, 'base64url'), 'AES-GCM', false, ['decrypt']) : null;
}
await chargerCle();

// Appairage : le téléphone dépose sa propre clé (issue « qg-appairage »). Acceptée seulement
// pendant la fenêtre ouverte par « node pc/liaison.mjs --appairer » (15 min) ; sinon refusée.
const fichierAppairage = join(DOSSIER, 'appairage.json');
async function appairer(issue) {
  let fenetre = 0;
  try { fenetre = JSON.parse(readFileSync(fichierAppairage, 'utf8')).jusqua; } catch {}
  let cle = null;
  try { cle = JSON.parse(issue.body).cle; } catch {}
  if (Date.now() > fenetre || typeof cle !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(cle)) {
    journal(`appairage #${issue.number} refusé (${Date.now() > fenetre ? 'fenêtre fermée' : 'clé invalide'})`);
    // refus = issue fermée et vidée (le téléphone voit « fermée » ; acceptée = supprimée)
    await gh(`/repos/${repo}/issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', body: '' }) });
    return false;
  }
  writeFileSync(fichierLiaison, JSON.stringify({ repo, cle }, null, 2));
  try { writeFileSync(fichierAppairage, JSON.stringify({ jusqua: 0 })); } catch {}
  await chargerCle();
  journal('téléphone appairé, nouvelle clé enregistrée');
  return true;
}
const fichierEtat = join(DOSSIER, 'etat.json');
let etat = existsSync(fichierEtat) ? JSON.parse(readFileSync(fichierEtat, 'utf8')) : { vus: [] };
etat.vus ||= [];
const garder = () => writeFileSync(fichierEtat, JSON.stringify(etat));

// Jeton du compte GitHub déjà connecté sur ce PC (gh), relu si GitHub le refuse
let jeton = null;
const lireJeton = () => { jeton = execFileSync(GH, ['auth', 'token'], { encoding: 'utf8', windowsHide: true }).trim(); };
async function gh(chemin, options = {}) {
  if (!jeton) lireJeton();
  const r = await fetch('https://api.github.com' + chemin, {
    ...options,
    headers: { Authorization: `Bearer ${jeton}`, Accept: 'application/vnd.github+json', 'User-Agent': 'qg-ecoute', ...(options.headers || {}) },
  });
  if (r.status === 401) jeton = null;
  return r;
}

async function dechiffrer(texte) {
  if (!cleAes) throw new Error('pas de clé');
  const brut = Buffer.from(String(texte).trim(), 'base64url');
  if (brut.length < 29) throw new Error('trop court');
  const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: brut.subarray(0, 12) }, cleAes, brut.subarray(12));
  return JSON.parse(new TextDecoder().decode(clair));
}

function ajouterAuMenu(ligne) {
  const contenu = existsSync(LISTE) ? readFileSync(LISTE, 'utf8') : '';
  if (contenu.split(/\r?\n/).some(l => l.trim() === ligne)) return false;
  appendFileSync(LISTE, (contenu && !contenu.endsWith('\n') ? '\r\n' : '') + ligne + '\r\n');
  return true;
}

function montrer(lot) {
  if (!lot.length) return;
  const f = join(DOSSIER, `recu-${Date.now()}.json`);
  writeFileSync(f, JSON.stringify(lot));
  if (SANS_FENETRE) { journal(`(test) onglet non ouvert pour ${lot.length} idée(s)`); return; }
  spawn('wt.exe', ['-w', '0', 'nt', '--title', 'QG', 'pwsh.exe', '-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(ICI, 'recu.ps1'), f],
    { detached: true, stdio: 'ignore' }).on('error', e => journal('terminal : ' + e.message)).unref();
}

// Supprime le message de la boîte (il ne reste rien sur GitHub une fois relevé)
async function effacer(issue) {
  const r = await gh('/graphql', { method: 'POST', body: JSON.stringify({ query: 'mutation($id:ID!){deleteIssue(input:{issueId:$id}){clientMutationId}}', variables: { id: issue.node_id } }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.errors) {
    journal(`suppression #${issue.number} impossible, je le ferme`);
    await gh(`/repos/${repo}/issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', body: '' }) });
  }
}

async function traiter(issue) {
  let idee = null;
  try { idee = await dechiffrer(issue.body || ''); } catch {}
  if (!idee || idee.v !== 1 || typeof idee.ligne !== 'string' || typeof idee.titre !== 'string') {
    journal(`message #${issue.number} rejeté (pas chiffré avec notre clé)`);
    return null;
  }
  const cleVu = `${idee.id}:${idee.ts}`;
  if (etat.vus.includes(cleVu)) return null;
  etat.vus = [...etat.vus, cleVu].slice(-300); garder();
  const ligne = idee.ligne.replace(/[\r\n]+/g, ' ').trim();
  const ajoutee = ajouterAuMenu(ligne);
  journal(`reçu « ${idee.titre} »${ajoutee ? ' → ajoutée au menu' : ' (déjà au menu)'}`);
  return { type: idee.type, titre: idee.titre, details: idee.details || '', ligne, ajoutee };
}

let etag = null, enLigne = null;
for (;;) {
  try {
    const r = await gh(`/repos/${repo}/issues?state=open&per_page=50&direction=asc`, { headers: etag ? { 'If-None-Match': etag } : {} });
    if (r.status !== 304) {
      if (!r.ok) throw new Error('GitHub ' + r.status);
      etag = r.headers.get('etag');
      const issues = (await r.json()).filter(i => !i.pull_request);
      const lot = [];
      for (const issue of issues) {
        if (issue.title === 'qg-appairage') { if (await appairer(issue)) await effacer(issue); continue; }
        const idee = await traiter(issue);
        if (idee) lot.push(idee);
        await effacer(issue);
      }
      montrer(lot);
      if (issues.length) etag = null;
    }
    if (enLigne !== true) { journal('à l\'écoute'); enLigne = true; }
  } catch (e) {
    if (enLigne !== false) { journal('coupure : ' + e.message); enLigne = false; }
  }
  await new Promise(r => setTimeout(r, INTERVALLE));
}
