// QG : carnet d'idées. Tout reste dans le téléphone (localStorage).
const CLE = 'qg-idees-v1';
const TYPES = { jeu: 'Jeu', projet: 'Projet', tache: 'Tâche' };
const $ = s => document.querySelector(s);

let idees = charger();
let filtre = 'tout';
let ouverte = null;       // id de l'idée en cours d'édition
let typeSaisie = 'jeu';

function charger() {
  try { return JSON.parse(localStorage.getItem(CLE)) || []; } catch { return []; }
}
function sauver() { localStorage.setItem(CLE, JSON.stringify(idees)); }
const nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- Affichage ----------
function quand(ts) {
  const min = Math.round((Date.now() - ts) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  if (j < 7) return `il y a ${j} j`;
  return new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function esc(s) { return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function carte(i) {
  const li = document.createElement('li');
  li.className = 'idee' + (ouverte === i.id ? ' ouverte' : '');
  li.dataset.type = i.type;
  li.dataset.id = i.id;
  const pc = i.envoye ? '<span class="pc envoye">au PC</span>' : i.menu ? '<span class="pc">→ PC</span>' : '';
  li.innerHTML = `
    <button class="idee-tete" aria-expanded="${ouverte === i.id}">
      <span class="idee-corps">
        <span class="idee-meta"><span class="t">${TYPES[i.type]}</span><span>${quand(i.cree)}</span>${pc}</span>
        <span class="idee-titre">${esc(i.titre)}</span>
        ${i.details ? `<span class="idee-details">${esc(i.details)}</span>` : ''}
      </span>
    </button>
    ${ouverte === i.id ? edition(i) : ''}`;
  return li;
}

function edition(i) {
  const types = Object.entries(TYPES).map(([k, v]) =>
    `<button type="button" role="radio" class="type" data-type="${k}" aria-checked="${i.type === k}">${v}</button>`).join('');
  return `
    <div class="edition">
      <input class="e-titre" value="${esc(i.titre)}" maxlength="140" aria-label="Titre">
      <textarea class="e-details" rows="3" placeholder="Détails, ou ce que Claude devra faire" aria-label="Détails">${esc(i.details || '')}</textarea>
      <div class="types" role="radiogroup" aria-label="Type">${types}</div>
      ${i.fait ? '' : `<label class="bascule"><input type="checkbox" class="e-menu" ${i.menu && !i.envoye ? 'checked' : ''}> Mettre au menu du matin</label>`}
      <div class="actions">
        <button class="fait">${i.fait ? 'Rouvrir' : 'Fait'}</button>
        <button class="suppr">Supprimer</button>
      </div>
    </div>`;
}

function rendre() {
  const actives = idees.filter(i => !i.fait);
  const faites = idees.filter(i => i.fait);
  const visibles = actives.filter(i => filtre === 'tout' || i.type === filtre);
  const aEnvoyer = actives.filter(i => i.menu && !i.envoye);

  const ul = $('#liste'); ul.replaceChildren(...visibles.map(carte));
  $('#vide').hidden = visibles.length > 0;
  $('#faites').hidden = faites.length === 0;
  $('#nb-faites').textContent = `· ${faites.length}`;
  $('#liste-faites').replaceChildren(...faites.slice(0, 30).map(carte));

  $('#statut').innerHTML = actives.length
    ? `<b>${actives.length}</b> en attente${aEnvoyer.length ? ` · <b>${aEnvoyer.length}</b> pour le PC` : ''}`
    : 'Carnet vide';
  $('#envoyer').disabled = aEnvoyer.length === 0;
  $('#compte').textContent = aEnvoyer.length;
}

// ---------- Saisie ----------
const capture = $('#capture');
const titre = $('#titre');
function majCapture() { capture.classList.toggle('ouvert', titre.value.trim().length > 0 || $('#details').value.trim().length > 0); }
titre.addEventListener('input', majCapture);

capture.querySelectorAll('.type').forEach(b => b.addEventListener('click', () => {
  typeSaisie = b.dataset.type;
  capture.querySelectorAll('.type').forEach(x => x.setAttribute('aria-checked', x === b));
}));

capture.addEventListener('submit', e => {
  e.preventDefault();
  const t = titre.value.trim();
  if (!t) { titre.focus(); return; }
  idees.unshift({ id: nouvelId(), type: typeSaisie, titre: t, details: $('#details').value.trim(), cree: Date.now(), menu: true, envoye: null, fait: null });
  sauver();
  capture.reset();
  majCapture();
  titre.blur();
  if (filtre !== 'tout' && filtre !== typeSaisie) choisirFiltre('tout');
  rendre();
  if (navigator.vibrate) navigator.vibrate(10);
});

// ---------- Filtres ----------
function choisirFiltre(f) {
  filtre = f;
  document.querySelectorAll('.filtre').forEach(b => b.setAttribute('aria-pressed', b.dataset.filtre === f));
}
document.querySelectorAll('.filtre').forEach(b => b.addEventListener('click', () => { choisirFiltre(b.dataset.filtre); rendre(); }));

// ---------- Cartes : ouvrir, modifier, finir, supprimer ----------
const trouver = el => idees.find(i => i.id === el.closest('.idee')?.dataset.id);

document.addEventListener('click', e => {
  const tete = e.target.closest('.idee-tete');
  if (tete) {
    const i = trouver(tete);
    ouverte = ouverte === i.id ? null : i.id;
    rendre();
    return;
  }
  const typeBtn = e.target.closest('.edition .type');
  if (typeBtn) { const i = trouver(typeBtn); i.type = typeBtn.dataset.type; sauver(); rendre(); return; }

  const fait = e.target.closest('.edition .fait');
  if (fait) {
    const i = trouver(fait);
    i.fait = i.fait ? null : Date.now();
    ouverte = null; sauver(); rendre();
    if (i.fait) toast('Terminée. Bien joué.', 'Annuler', () => { i.fait = null; sauver(); rendre(); });
    return;
  }
  const suppr = e.target.closest('.edition .suppr');
  if (suppr) {
    const i = trouver(suppr);
    const pos = idees.indexOf(i);
    idees.splice(pos, 1); ouverte = null; sauver(); rendre();
    toast('Idée supprimée.', 'Annuler', () => { idees.splice(pos, 0, i); sauver(); rendre(); });
  }
});

document.addEventListener('change', e => {
  if (!e.target.matches('.e-menu')) return;
  const i = trouver(e.target);
  i.menu = e.target.checked;
  if (i.menu) i.envoye = null;
  sauver(); rendre();
});

document.addEventListener('input', e => {
  if (!e.target.matches('.e-titre, .e-details')) return;
  const i = trouver(e.target);
  if (e.target.matches('.e-titre')) { if (e.target.value.trim()) i.titre = e.target.value.trim(); }
  else i.details = e.target.value.trim();
  if (i.envoye) { i.envoye = null; i.menu = true; }   // modifiée : à renvoyer
  sauver();
  // pas de rendu complet ici, pour ne pas perdre le curseur
  const carteEl = e.target.closest('.idee');
  carteEl.querySelector('.idee-titre').textContent = i.titre;
});
document.addEventListener('focusout', e => { if (e.target.matches('.e-titre, .e-details')) rendre(); });

// ---------- Envoi vers le PC (format de a-faire.txt : « Titre | ce que Claude doit faire ») ----------
function ligne(i) {
  const propre = s => s.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  const t = propre(i.titre).replace(/\|/g, '/');
  const consigne = i.details
    ? propre(i.details).replace(/\|/g, '/')
    : `Nouvelle idée (${TYPES[i.type].toLowerCase()}) notée sur mon téléphone : « ${t} ». Aide-moi à la développer, puis propose-moi par quoi commencer.`;
  return `${t} | ${consigne}`;
}

// ---------- Liaison directe avec le PC ----------
// Boîte aux lettres = dépôt GitHub privé : chaque idée y devient une issue au contenu chiffré
// (AES-GCM, clé connue seulement du téléphone et du PC). Le PC relève la boîte et la vide.
const CLE_LIAISON = 'qg-liaison-v2';
localStorage.removeItem('qg-liaison-v1');
const liaison = () => { try { return JSON.parse(localStorage.getItem(CLE_LIAISON)); } catch { return null; } };
// Cherche le code n'importe où dans le texte collé (texte autour, espaces, retours à la ligne…)
// (les espaces et retours à la ligne sont tolérés au milieu du code, mais la clé doit faire 43 caractères pile)
const nettoyer = t => t.normalize('NFKC').replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]+/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\uFF1A\uFE55]/g, ':');
function lireCode(code) {
  const m = nettoyer(code).match(/QG2\s*:\s*([A-Za-z0-9-]+)\s*\/\s*([A-Za-z0-9._-]+?)\s*:\s*((?:[A-Za-z0-9_-]\s*){42}[A-Za-z0-9_-])(?![A-Za-z0-9_-])/i);
  return m && { repo: `${m[1]}/${m[2]}`, cle: m[3].replace(/\s+/g, '') };
}
const b64url = {
  dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0)),
  enc: b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
};
async function chiffrer(objet, cle) {
  const k = await crypto.subtle.importKey('raw', b64url.dec(cle), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(objet))));
  const tout = new Uint8Array(12 + c.length); tout.set(iv); tout.set(c, 12);
  return b64url.enc(tout);
}
async function envoyerDirect(lot, l) {
  for (const i of lot) {
    const idee = { v: 1, id: i.id, ts: Date.now(), type: i.type, titre: i.titre, details: i.details || '', ligne: ligne(i) };
    const r = await fetch(`https://api.github.com/repos/${l.repo}/issues`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${l.jeton}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'qg', body: await chiffrer(idee, l.cle) }),
    });
    if (r.status !== 201) throw new Error(r.status === 401 || r.status === 403 || r.status === 404 ? 'jeton' : 'relais');
    i.envoye = Date.now(); sauver();
  }
}

$('#envoyer').addEventListener('click', async () => {
  const lot = idees.filter(i => !i.fait && i.menu && !i.envoye);
  if (!lot.length) return;
  const l = liaison();
  if (l) {
    const btn = $('#envoyer'); btn.disabled = true;
    try {
      await envoyerDirect(lot, l);
      rendre();
      toast(`${lot.length > 1 ? lot.length + ' idées envoyées' : 'Idée envoyée'} au PC.`);
      if (navigator.vibrate) navigator.vibrate([10, 40, 10]);
      return;
    } catch (err) {
      rendre();
      const msg = err.message === 'jeton' ? 'GitHub refuse le jeton (expiré ?). Recrée-le, ou partage à la main.' : 'Pas de réseau ? Réessaie, ou partage à la main.';
      toast(msg, 'Partager', () => partager(lot.filter(i => !i.envoye)));
      return;
    }
  }
  partager(lot);
});

async function partager(lot) {
  if (!lot.length) return;
  const texte = `# QG ${new Date().toLocaleDateString('fr-FR')}\n` + lot.map(ligne).join('\n') + '\n';
  let ok = false;
  if (navigator.share) {
    try { await navigator.share({ title: 'QG : idées pour le PC', text: texte }); ok = true; }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  if (!ok) {
    try { await navigator.clipboard.writeText(texte); ok = true; } catch {}
  }
  if (!ok) { toast("Impossible de partager ou copier sur ce navigateur."); return; }
  const t = Date.now();
  lot.forEach(i => { i.envoye = t; });
  sauver(); rendre();
  toast(`${lot.length} idée${lot.length > 1 ? 's' : ''} en route. Sur le PC : copie le texte, puis tape i au menu.`);
}

function majLiaison() {
  const l = liaison();
  $('#liaison-erreur').hidden = true;
  $('#liaison-etat').textContent = l ? 'Relié : tes idées arrivent directement sur le PC.' : 'Pas relié : l\'envoi passe par le partage.';
  $('#liaison-etat').classList.toggle('ok', !!l);
  $('#liaison-form').hidden = !!l;
  $('#delier').hidden = !l;
}
const REPO_BOITE = 'Kosuruu/qg-boite';
const pause = ms => new Promise(r => setTimeout(r, ms));
function erreurLiaison(t) { $('#liaison-erreur').textContent = t; $('#liaison-erreur').hidden = false; }

// Appairage : le téléphone crée la clé et la dépose dans la boîte ; le PC (fenêtre ouverte par
// « node pc/liaison.mjs --appairer ») l'enregistre puis supprime le message = confirmation.
async function appairer(jeton) {
  const api = (chemin, options = {}) => fetch('https://api.github.com/repos/' + REPO_BOITE + chemin, {
    ...options, cache: 'no-store',
    headers: { Authorization: `Bearer ${jeton}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
  });
  const cle = b64url.enc(crypto.getRandomValues(new Uint8Array(32)));
  const r = await api('/issues', { method: 'POST', body: JSON.stringify({ title: 'qg-appairage', body: JSON.stringify({ v: 1, cle }) }) });
  if ([401, 403, 404].includes(r.status)) throw new Error('GitHub refuse ce jeton. Vérifie qu\'il donne accès à qg-boite avec Issues en Read and write.');
  if (r.status !== 201) throw new Error(`GitHub a répondu ${r.status}. Réessaie dans un instant.`);
  const { number } = await r.json();
  for (let k = 0; k < 30; k++) {          // ~90 s : le PC relève la boîte toutes les 20 s
    await pause(3000);
    const v = await api(`/issues/${number}`);
    if (v.status === 404 || v.status === 410) return { repo: REPO_BOITE, cle, jeton };
    if (v.ok && (await v.json()).state === 'closed') throw new Error('Le PC a refusé : lance d\'abord l\'appairage sur le PC, puis réessaie.');
  }
  await api(`/issues/${number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', body: '' }) });
  throw new Error('Le PC n\'a pas répondu. Vérifie qu\'il est allumé et que l\'appairage est lancé, puis réessaie.');
}

$('#liaison-form').addEventListener('submit', async e => {
  e.preventDefault();
  const texte = $('#liaison-jeton').value;
  const mj = nettoyer(texte).match(/github_pat_[A-Za-z0-9_]{20,}(?![A-Za-z0-9_])/);
  if (!mj) { erreurLiaison('Jeton introuvable : il doit commencer par github_pat_ (copie-le en entier).'); return; }
  $('#liaison-erreur').hidden = true;
  const bouton = $('#liaison-form button'), etat = $('#liaison-etat');
  bouton.disabled = true; bouton.textContent = 'Patiente…';
  etat.textContent = 'Appairage avec le PC… (jusqu\'à 1 min 30)';
  try {
    // Un ancien code QG2:… collé avec le jeton marche toujours ; sinon, appairage automatique
    const code = lireCode(texte);
    const l = code ? { ...code, jeton: mj[0] } : await appairer(mj[0]);
    localStorage.setItem(CLE_LIAISON, JSON.stringify(l));
    $('#liaison-jeton').value = '';
    majLiaison();
    toast('Téléphone relié au PC.');
  } catch (err) {
    majLiaison();
    erreurLiaison(err.message || 'Pas de réseau ? Réessaie.');
  } finally {
    bouton.disabled = false; bouton.textContent = 'Relier';
  }
});
$('#delier').addEventListener('click', () => { localStorage.removeItem(CLE_LIAISON); majLiaison(); });

// ---------- Toast ----------
let minuteur;
function toast(msg, action, fn) {
  const el = $('#toast'), btn = $('#toast-action');
  $('#toast-texte').textContent = msg;
  btn.hidden = !action;
  btn.textContent = action || '';
  btn.onclick = () => { el.hidden = true; fn && fn(); };
  el.hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { el.hidden = true; }, action ? 5000 : 4000);
}

// ---------- Sauvegarde ----------
$('#ouvrir-reglages').addEventListener('click', () => { majLiaison(); $('#reglages').showModal(); });
$('#sauver').addEventListener('click', async () => {
  const nom = `qg-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  const fichier = new File([JSON.stringify({ app: 'qg', version: 1, idees }, null, 2)], nom, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(fichier), download: nom });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#restaurer').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.app !== 'qg' || !Array.isArray(d.idees)) throw 0;
    const connus = new Set(idees.map(i => i.id));
    const nouvelles = d.idees.filter(i => i && i.id && i.titre && TYPES[i.type] && !connus.has(i.id));
    idees = [...nouvelles, ...idees].sort((a, b) => b.cree - a.cree);
    sauver(); rendre(); $('#reglages').close();
    toast(`${nouvelles.length} idée${nouvelles.length > 1 ? 's' : ''} restaurée${nouvelles.length > 1 ? 's' : ''}.`);
  } catch { toast("Ce fichier n'est pas une sauvegarde du QG."); }
  e.target.value = '';
});

// ---------- Démarrage ----------
$('#date').textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
rendre();
setInterval(() => { if (!document.activeElement?.closest('.edition')) rendre(); }, 60000);   // rafraîchit les « il y a … »
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
