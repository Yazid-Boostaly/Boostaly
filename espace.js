/* Espace membre Boostaly : comptes, annuaire et messagerie privée.
   1. Outils   2. Accès aux données (Supabase ou démo)   3. Connexion   4. Application */
(() => {
'use strict';

/* ================= 1. OUTILS ================= */
const $ = (id) => document.getElementById(id);
const DOMAINES = ['Business / marque', 'Création de contenu', 'Développement web', 'Design / graphisme', 'Projet étudiant / lancement', 'Autre'];

// Crée un élément. Les textes passent toujours par textContent : un message ne peut jamais injecter de code.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const ICONS = {
  messages: 'M21 11.5a8.4 8.4 0 0 1-12 7.6L3 21l1.9-6A8.4 8.4 0 1 1 21 11.5z',
  membres: 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8',
  profil: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  admin: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  send: 'M12 19V5M5 12l7-7 7 7',
  back: 'M15 18l-6-6 6-6',
  more: 'M12 5.5v.01M12 12v.01M12 18.5v.01'
};
function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICONS[name]);
  if (name === 'more') p.setAttribute('stroke-width', '3.5');
  s.append(p); return s;
}
function avatar(m) {
  const c = ['#6C47FF', '#1E63D6', '#0B7D55', '#B03A7E', '#A8501B', '#3A2A7A'];
  const n = [...String(m.id)].reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 7);
  return h('div', { class: 'av', style: `background:${c[n % c.length]}`, 'aria-hidden': 'true' }, (m.prenom || '?').slice(0, 1).toUpperCase());
}
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const hour = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function day(d) {
  if (sameDay(d, Date.now())) return 'Aujourd’hui';
  if (sameDay(d, Date.now() - 864e5)) return 'Hier';
  return new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
const shortDate = (d) => sameDay(d, Date.now()) ? hour(d) : new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
function linkify(text) {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((t, i) => i % 2
    ? h('a', { href: t, target: '_blank', rel: 'noopener noreferrer nofollow' }, t) : t);
}
let toastTimer;
function toast(t) {
  $('toast').textContent = t; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}
function errorText(e) {
  const m = String((e && (e.code + ' ' + e.message)) || e);
  console.error('Boostaly :', e);
  if (/invalid.*credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/already.*(registered|exists)/i.test(m)) return 'Un compte existe déjà avec cet e-mail. Connecte-toi.';
  if (/email.*not.*confirmed/i.test(m)) return 'Confirme d’abord ton adresse avec le lien reçu par e-mail.';
  if (/not.*authorized|sending.*(email|recovery|confirmation)/i.test(m)) return 'L’e-mail n’a pas pu partir. Contacte Boostaly pour retrouver ton accès.';
  if (/weak.?password|password should/i.test(m)) return 'Choisis un mot de passe plus solide (8 caractères minimum).';
  if (/rate.?limit|TROP_DE/i.test(m)) return 'Tu vas un peu vite. Réessaie dans une minute.';
  if (/ENVOI_IMPOSSIBLE/.test(m)) return 'Ce membre ne peut pas recevoir ton message.';
  if (/fetch|network/i.test(m)) return 'Connexion impossible. Vérifie ta connexion internet.';
  return 'Une erreur est survenue. Réessaie dans un instant.';
}
// Fenêtre de confirmation. Renvoie null si on annule, sinon le texte saisi (ou "").
function ask({ title, text, ok, danger, input }) {
  return new Promise((res) => {
    const d = $('dlg');
    const area = input && h('textarea', { rows: 4, maxlength: 1000, required: true });
    let out = null;
    d.replaceChildren(h('form', { onsubmit: (e) => { e.preventDefault(); out = area ? area.value.trim() : ''; if (area && !out) return; d.close(); } },
      h('h2', {}, title), h('p', {}, text),
      area && h('div', { class: 'field' }, h('label', {}, input, area)),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn soft', onclick: () => d.close() }, 'Annuler'),
        h('button', { type: 'submit', class: 'btn' + (danger ? ' danger' : '') }, ok))));
    d.onclose = () => res(out);
    d.showModal();
  });
}

/* ================= 2. ACCÈS AUX DONNÉES ================= */
const cfg = window.BOOSTALY_CONFIG || {};
const DEMO = !cfg.url || !cfg.key;

function supabaseApi() {
  const sb = window.supabase.createClient(cfg.url, cfg.key);
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const page = () => location.origin + location.pathname;
  let uid = null, channel = null;
  return {
    async start(onRecovery) {
      sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') setTimeout(onRecovery, 0); });
      const s = ok(await sb.auth.getSession()).session; uid = s && s.user.id; return !!s;
    },
    async signUp(f) {
      const d = ok(await sb.auth.signUp({ email: f.email, password: f.password, options: {
        emailRedirectTo: page(), data: { prenom: f.prenom, domaine: f.domaine, projet: f.projet, besoin: f.besoin } } }));
      uid = d.session && d.user.id; return !!d.session;
    },
    async signIn(f) { uid = ok(await sb.auth.signInWithPassword({ email: f.email, password: f.password })).user.id; },
    async signOut() { if (channel) sb.removeChannel(channel); channel = null; await sb.auth.signOut({ scope: 'local' }); },
    async forgot(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: page() })); },
    async newPassword(password) { uid = ok(await sb.auth.updateUser({ password })).user.id; },
    async me() { return ok(await sb.from('profils').select('*').eq('id', uid).maybeSingle()); },
    async members() { return ok(await sb.from('profils').select('id,prenom,domaine,projet,besoin').eq('statut', 'valide').neq('id', uid).order('created_at', { ascending: false }).limit(1000)); },
    async saveMe(p) { ok(await sb.from('profils').update(p).eq('id', uid)); },
    async convs() { return ok(await sb.rpc('mes_conversations')); },
    async messages(peer, before) {
      let q = sb.from('messages').select('*')
        .or(`and(expediteur.eq.${uid},destinataire.eq.${peer}),and(expediteur.eq.${peer},destinataire.eq.${uid})`)
        .order('id', { ascending: false }).limit(50);
      if (before) q = q.lt('id', before);
      return ok(await q).reverse();
    },
    async send(peer, contenu) { return ok(await sb.from('messages').insert({ destinataire: peer, contenu }).select().single()); },
    async read(peer) { ok(await sb.rpc('marquer_lu', { de: peer })); },
    async blocks() { return ok(await sb.from('blocages').select('bloque')).map((b) => b.bloque); },
    async block(id, on) {
      ok(on ? await sb.from('blocages').insert({ bloque: id }) : await sb.from('blocages').delete().eq('bloque', id));
    },
    async report(qui, pourquoi) { ok(await sb.rpc('signaler', { qui, pourquoi })); },
    async deleteMe() { ok(await sb.rpc('supprimer_mon_compte')); await this.signOut(); },
    async adminMembers() { return ok(await sb.rpc('admin_membres')); },
    async adminStatus(qui, nouveau) { ok(await sb.rpc('admin_statut', { qui, nouveau })); },
    async adminReports() { return ok(await sb.rpc('admin_signalements')); },
    async adminDone(signalement) { ok(await sb.rpc('admin_traiter', { signalement })); },
    // onReady se déclenche aussi après une coupure réseau : on recharge alors ce qui a été manqué.
    listen(onMsg, onReady) {
      if (channel) sb.removeChannel(channel);
      channel = sb.channel('messages')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => onMsg('new', p.new))
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (p) => onMsg('read', p.new))
        .subscribe((s) => { if (s === 'SUBSCRIBED') onReady(); });
    }
  };
}

function demoApi() {
  const ago = (min) => new Date(Date.now() - min * 6e4).toISOString();
  const me = { id: 'moi', prenom: 'Yazid', domaine: 'Business / marque', projet: 'Boostaly, l’entraide entre porteurs de projets.', besoin: 'Des retours sur la messagerie.', statut: 'valide', est_admin: true, created_at: ago(9e4) };
  const P = (id, prenom, domaine, projet, besoin, statut = 'valide') => ({ id, prenom, domaine, projet, besoin, statut, email: prenom.toLowerCase() + '@exemple.fr', est_admin: false, created_at: ago(5e3) });
  const all = [
    P('ines', 'Inès', 'Design / graphisme', 'Une marque de papeterie pour étudiants.', 'Je ne sais pas comment fixer mes prix.'),
    P('karim', 'Karim', 'Développement web', 'Une appli de covoiturage entre campus.', 'Je cherche des testeurs.'),
    P('lea', 'Léa', 'Création de contenu', 'Une chaîne sur la reconversion.', 'Tenir le rythme d’une vidéo par semaine.'),
    P('hugo', 'Hugo', 'Business / marque', 'Des bougies artisanales vendues en ligne.', 'Trouver mes premiers clients.'),
    P('nora', 'Nora', 'Projet étudiant / lancement', 'Un festival de courts métrages.', 'Monter un dossier de financement.', 'en_attente')
  ];
  let id = 0, notify = () => {};
  const M = (a, b, contenu, min, lu = true) => ({ id: ++id, expediteur: a, destinataire: b, contenu, created_at: ago(min), lu_le: lu ? ago(min - 1) : null });
  let msgs = [
    M('moi', 'karim', 'Salut Karim ! Ton appli avance ?', 1600), M('karim', 'moi', 'Oui, la première version tourne. Il me manque 5 testeurs.', 1590),
    M('ines', 'moi', 'Hello ! J’ai vu ton projet, j’adore l’idée.', 64), M('moi', 'ines', 'Merci ! Et toi, tu bloques sur quoi en ce moment ?', 58),
    M('ines', 'moi', 'Mes prix. J’ai peur d’être trop chère pour des étudiants.', 12, false), M('ines', 'moi', 'Tu aurais 10 minutes pour en parler ?', 11, false)
  ];
  const blocked = new Set();
  let reports = [{ id: 1, auteur_nom: 'Léa', vise: 'hugo', vise_nom: 'Hugo', motif: 'Il m’envoie de la pub tous les jours.', extrait: [{ de_la_personne_signalee: true, contenu: 'Promo sur mes bougies, -20 % !', date: ago(300) }], created_at: ago(200) }];
  const between = (p) => msgs.filter((m) => (m.expediteur === p || m.destinataire === p));
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 60));
  return {
    start: () => wait(true), signUp: () => wait(true), signIn: () => wait(), signOut: () => wait(), forgot: () => wait(), newPassword: () => wait(),
    me: () => wait({ ...me }), saveMe: (p) => wait(Object.assign(me, p)),
    members: () => wait(all.filter((m) => m.statut === 'valide').map((m) => ({ ...m }))),
    convs: () => wait([...new Set([...msgs].reverse().map((m) => m.expediteur === 'moi' ? m.destinataire : m.expediteur))].map((autre) => {
      const t = between(autre), l = t[t.length - 1];
      return { autre, contenu: l.contenu, created_at: l.created_at, de_moi: l.expediteur === 'moi', non_lus: t.filter((m) => m.expediteur === autre && !m.lu_le).length };
    })),
    messages: (p, before) => wait(before ? [] : between(p).map((m) => ({ ...m }))),
    send(p, contenu) {
      const m = M('moi', p, contenu, 0, false); msgs.push(m);
      setTimeout(() => { if (blocked.has(p)) return; m.lu_le = ago(0); notify('read', { ...m }); }, 1200);
      setTimeout(() => { if (blocked.has(p)) return; const r = M(p, 'moi', 'Bien reçu ! (réponse automatique de la démo)', 0, false); msgs.push(r); notify('new', { ...r }); }, 2600);
      return wait({ ...m });
    },
    read: (p) => { between(p).forEach((m) => { if (m.expediteur === p) m.lu_le = m.lu_le || ago(0); }); return wait(); },
    blocks: () => wait([...blocked]), block: (p, on) => wait(on ? blocked.add(p) : blocked.delete(p)),
    report: () => wait(), deleteMe: () => wait(),
    adminMembers: () => wait([{ ...me, email: 'toi@exemple.fr' }, ...all.map((m) => ({ ...m }))]),
    adminStatus: (q, s) => wait(all.find((m) => m.id === q).statut = s),
    adminReports: () => wait(reports), adminDone: (n) => wait(reports = reports.filter((r) => r.id !== n)),
    listen(cb, ready) { notify = cb; ready(); }
  };
}

/* ================= 3. CONNEXION ================= */
let api;
const field = (label, el, hint) => h('div', { class: 'field' }, h('label', {}, label, hint && h('span', { class: 'hint' }, ' ' + hint), el));
const select = (name, value) => h('select', { name }, DOMAINES.map((d) => h('option', { value: d, selected: d === value }, d)));
const pwd = (auto) => h('input', { type: 'password', name: 'password', required: true, minlength: auto === 'new-password' ? 8 : 1, autocomplete: auto });
const mail = () => h('input', { type: 'email', name: 'email', required: true, autocomplete: 'email' });

function showGate(...kids) {
  document.body.className = ''; $('app').hidden = true; $('gate').hidden = false;
  $('panel').replaceChildren(...kids); window.scrollTo(0, 0);
}
function form(button, fields, action) {
  const note = h('div', { class: 'msg err', role: 'alert', hidden: true });
  const btn = h('button', { type: 'submit', class: 'btn' }, button);
  return h('form', { onsubmit: async (e) => {
    e.preventDefault(); btn.disabled = true; note.hidden = true;
    const f = Object.fromEntries(new FormData(e.target)); if (f.email) f.email = f.email.trim();
    try { await action(f); } catch (err) { note.textContent = errorText(err); note.hidden = false; }
    btn.disabled = false;
  } }, note, fields, btn);
}
const swap = (text, label, to) => h('p', { class: 'alt' }, text, h('button', { type: 'button', class: 'link', onclick: to }, label));

function login() {
  showGate(h('h1', {}, 'Content de te revoir'), h('p', {}, 'Connecte-toi pour retrouver tes messages.'),
    form('Me connecter', [field('Adresse e-mail', mail()), field('Mot de passe', pwd('current-password'))], async (f) => { await api.signIn(f); await enter(); }),
    swap('', 'Mot de passe oublié ?', forgot), swap('Pas encore de compte ? ', 'Créer mon compte', signup));
}
function signup() {
  showGate(h('h1', {}, 'Rejoins l’espace membre'), h('p', {}, 'Chaque compte est validé par Boostaly avant d’accéder aux membres.'),
    form('Créer mon compte', [
      field('Prénom', h('input', { name: 'prenom', required: true, maxlength: 40, autocomplete: 'given-name' })),
      field('Adresse e-mail', mail(), '(jamais montrée aux membres)'), field('Mot de passe', pwd('new-password'), '(8 caractères minimum)'),
      field('Domaine', select('domaine')),
      field('Ton projet en une phrase', h('textarea', { name: 'projet', rows: 2, maxlength: 400, required: true })),
      field('Ce qui te bloque', h('textarea', { name: 'besoin', rows: 2, maxlength: 400 }), '(optionnel)'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', required: true }), h('span', {}, 'J’ai 18 ans ou plus.')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', required: true }), h('span', {}, 'J’accepte que mon profil soit visible par les membres et que mes messages soient conservés pour faire fonctionner la messagerie. Je peux supprimer mon compte à tout moment.'))
    ], async (f) => {
      if (await api.signUp(f)) return enter();
      showGate(h('h1', {}, 'Vérifie ta boîte mail'), h('p', {}, 'Clique sur le lien envoyé à ' + f.email + ', puis reviens te connecter.'), swap('', 'Me connecter', login));
    }), swap('Déjà un compte ? ', 'Me connecter', login));
}
function forgot() {
  showGate(h('h1', {}, 'Mot de passe oublié'), h('p', {}, 'Tu vas recevoir un lien pour en choisir un nouveau.'),
    form('Recevoir le lien', [field('Adresse e-mail', mail())], async (f) => {
      await api.forgot(f.email);
      showGate(h('h1', {}, 'C’est envoyé'), h('p', {}, 'Si un compte existe avec cet e-mail, le lien arrive dans quelques minutes.'), swap('', 'Retour à la connexion', login));
    }), swap('', 'Retour à la connexion', login));
}
function recovery() {
  recovering = true;
  showGate(h('h1', {}, 'Nouveau mot de passe'),
    form('Enregistrer', [field('Mot de passe', pwd('new-password'), '(8 caractères minimum)')], async (f) => { await api.newPassword(f.password); recovering = false; await enter(); }));
}
function waiting(p) {
  const off = p.statut === 'suspendu';
  showGate(h('h1', {}, off ? 'Compte suspendu' : `Merci ${p.prenom}, c’est noté`),
    h('p', {}, off ? 'Ton accès à l’espace membre est suspendu. Contacte Boostaly pour en parler.'
      : 'Ton compte est en cours de validation, sous 24 h en général. Reviens ici ensuite : tu pourras écrire aux autres membres.'),
    h('div', { class: 'row' },
      !off && h('button', { class: 'btn', onclick: async () => { await enter(); if (S.me.statut !== 'valide') toast('Pas encore validé, encore un peu de patience.'); } }, 'Vérifier maintenant'),
      h('button', { class: 'btn soft', onclick: leave }, 'Me déconnecter')),
    h('p', { class: 'alt' }, h('button', { class: 'link', onclick: removeAccount }, 'Supprimer mon compte')));
}
async function leave() { await api.signOut(); location.reload(); }
async function removeAccount() {
  const r = await ask({ title: 'Supprimer ton compte ?', text: 'Ton profil et toutes tes conversations seront effacés, pour toi et pour les personnes avec qui tu as parlé. C’est définitif.', ok: 'Supprimer définitivement', danger: true });
  if (r === null) return;
  try { await api.deleteMe(); location.href = 'index.html'; } catch (e) { toast(errorText(e)); }
}

/* ================= 4. APPLICATION ================= */
const S = { me: null, view: 'messages', peer: null, members: [], convs: [], msgs: [], blocks: [], more: false, todo: 0, drafts: {} };
let recovering = false, refs = {};
const member = (id) => S.members.find((m) => m.id === id) || { id, prenom: 'Ancien membre', domaine: '', gone: true };

async function enter() {
  S.me = await api.me();
  if (!S.me) { await api.signOut(); return login(); }
  if (S.me.statut !== 'valide') return waiting(S.me);
  $('gate').hidden = true; $('app').hidden = false; document.body.className = 'in';
  [S.members, S.convs, S.blocks] = await Promise.all([api.members(), api.convs(), api.blocks()]);
  if (S.me.est_admin) await countTodo();
  go('messages', null, true);
  api.listen(onMessage, resync);
}
async function countTodo() {
  try {
    const [m, r] = await Promise.all([api.adminMembers(), api.adminReports()]);
    S.adm = m; S.rep = r; S.todo = m.filter((x) => x.statut === 'en_attente').length + r.length;
  } catch (e) { console.error(e); }
}

function drawNav() {
  const unread = S.convs.reduce((a, c) => a + Number(c.non_lus), 0);
  document.title = (unread ? `(${unread}) ` : '') + 'Espace membre Boostaly';
  const item = (v, label, n) => h('button', { 'aria-current': S.view === v && 'page', onclick: () => go(v) }, icon(v), h('span', {}, label),
    n > 0 && h('span', { class: 'n', 'aria-label': `${n} à voir` }, String(n)));
  const logo = document.querySelector('#gate .brand').cloneNode(true);
  $('nav').replaceChildren(logo, item('messages', 'Messages', unread), item('membres', 'Membres'), item('profil', 'Profil'),
    ...(S.me.est_admin ? [item('admin', 'Admin', S.todo)] : []),
    h('button', { class: 'out', onclick: leave }, icon('out'), h('span', {}, 'Quitter')));
}
// Le bouton « retour » du téléphone revient à l'écran précédent au lieu de quitter le site.
function go(view, peer = null, replace = false) {
  try { history[replace ? 'replaceState' : 'pushState']({ view, peer }, ''); } catch (e) { /* aperçu isolé */ }
  show(view, peer);
}
addEventListener('popstate', (e) => { if (S.me && e.state && !$('app').hidden) show(e.state.view, e.state.peer); });

function show(view, peer) {
  S.view = view; S.peer = peer; refs = {};
  document.body.classList.toggle('talk', view === 'messages' && !!peer);
  drawNav();
  $('view').replaceChildren({ messages: viewChat, membres: viewMembers, profil: viewProfile, admin: viewAdmin }[view]());
  $('view').scrollTop = 0;
  if (view === 'messages' && peer) openThread(peer);
}

/* ----- Messagerie ----- */
function viewChat() {
  refs.list = h('div', {}); drawList();
  const right = S.peer ? threadShell(member(S.peer)) : h('div', { class: 'thread' }, h('div', { class: 'empty' },
    h('h2', {}, 'Choisis une conversation'), h('p', {}, 'Ou écris à un membre qui avance sur un projet proche du tien.'),
    h('button', { class: 'btn', onclick: () => go('membres') }, 'Voir les membres')));
  return h('div', { class: 'chat' + (S.peer ? ' open' : '') }, h('section', { class: 'list', 'aria-label': 'Conversations' }, h('h1', {}, 'Messages'), refs.list), right);
}
function drawList() {
  if (!refs.list) return;
  refs.list.replaceChildren(...(S.convs.length ? S.convs.map((c) => {
    const m = member(c.autre), n = Number(c.non_lus);
    return h('button', { class: 'conv' + (c.autre === S.peer ? ' on' : '') + (n ? ' new' : ''), onclick: () => go('messages', c.autre) },
      avatar(m), h('div', { class: 't' }, h('div', {}, h('strong', {}, m.prenom), h('small', {}, shortDate(c.created_at))), h('p', {}, (c.de_moi ? 'Toi : ' : '') + c.contenu)),
      n > 0 && h('span', { class: 'n', 'aria-label': `${n} non lus` }, String(n)));
  }) : [h('div', { class: 'empty' }, h('p', {}, 'Aucun message pour l’instant.'), h('button', { class: 'btn', onclick: () => go('membres') }, 'Écrire à un membre'))]));
}
function threadShell(m) {
  const isBlocked = S.blocks.includes(m.id);
  refs.flow = h('div', { class: 'flow', role: 'log', 'aria-label': 'Conversation avec ' + m.prenom });
  const pop = h('div', { hidden: true },
    h('button', { onclick: () => toggleBlock(m) }, isBlocked ? 'Débloquer' : 'Bloquer'),
    !m.gone && h('button', { onclick: () => report(m) }, 'Signaler'));
  const more = h('button', { class: 'ic', 'aria-label': 'Options', 'aria-expanded': 'false', onclick: (e) => {
    e.stopPropagation(); pop.hidden = !pop.hidden; more.setAttribute('aria-expanded', String(!pop.hidden));
    if (!pop.hidden) addEventListener('click', () => { pop.hidden = true; more.setAttribute('aria-expanded', 'false'); }, { once: true });
  } }, icon('more'));
  const area = h('textarea', { rows: 1, maxlength: 2000, placeholder: 'Ton message', 'aria-label': 'Ton message', value: S.drafts[m.id] || '',
    oninput: () => { S.drafts[m.id] = area.value; area.style.height = 'auto'; area.style.height = area.scrollHeight + 2 + 'px'; },
    onkeydown: (e) => { // Entrée envoie sur ordinateur ; sur téléphone, Entrée va à la ligne
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); submit(); }
    } });
  const submit = () => { const t = area.value.trim(); if (!t) return; area.value = ''; delete S.drafts[m.id]; area.style.height = 'auto'; area.focus(); send(m.id, t); };
  refs.area = area;
  return h('section', { class: 'thread' },
    h('header', {}, h('button', { class: 'ic back', 'aria-label': 'Retour aux conversations', onclick: () => go('messages') }, icon('back')),
      avatar(m), h('div', {}, h('h2', {}, m.prenom), h('p', {}, m.projet || m.domaine || '')), h('div', { class: 'menu' }, more, pop)),
    refs.flow,
    isBlocked || m.gone
      ? h('div', { class: 'send' }, h('p', { class: 'hint' }, m.gone ? 'Ce membre n’est plus disponible.' : `Tu as bloqué ${m.prenom}. Débloque ce membre pour lui écrire.`))
      : h('form', { class: 'send', onsubmit: (e) => { e.preventDefault(); submit(); } }, area, h('button', { class: 'btn', type: 'submit', 'aria-label': 'Envoyer' }, icon('send'))));
}
async function openThread(peer) {
  S.msgs = []; S.more = false;
  try {
    const list = await api.messages(peer);
    if (S.peer !== peer) return;
    // garde un message envoyé ou reçu pendant le chargement
    S.msgs = [...list, ...S.msgs.filter((m) => !list.some((x) => x.id === m.id))]; S.more = list.length === 50;
    drawFlow(true); if (refs.area && matchMedia('(hover:hover)').matches) refs.area.focus();
    await markRead(peer);
  } catch (e) { toast(errorText(e)); }
}
function drawFlow(bottom) {
  const f = refs.flow; if (!f) return;
  const stick = bottom || f.scrollHeight - f.scrollTop - f.clientHeight < 80;
  const out = [];
  if (S.more) out.push(h('button', { class: 'link', onclick: older }, 'Voir les messages plus anciens'));
  if (!S.msgs.length) out.push(h('div', { class: 'empty' }, h('p', {}, 'Dis bonjour, parle de ton projet ou propose ton aide.')));
  const mine = (m) => m.expediteur === S.me.id;
  const lastRead = S.msgs.filter((m) => mine(m) && m.lu_le).pop();
  S.msgs.forEach((m, i) => {
    const p = S.msgs[i - 1], n = S.msgs[i + 1];
    if (!p || !sameDay(p.created_at, m.created_at)) out.push(h('div', { class: 'day' }, day(m.created_at)));
    out.push(h('div', { class: 'b' + (mine(m) ? ' me' : '') + (p && mine(p) !== mine(m) ? ' sw' : '') + (m.wait ? ' wait' : '') }, linkify(m.contenu)));
    if (m.failed) out.push(h('div', { class: 'meta me' }, m.failed + ' ', h('button', { onclick: () => { S.msgs = S.msgs.filter((x) => x !== m); send(S.peer, m.contenu); } }, 'Réessayer')));
    else if (m === lastRead || !n || mine(n) !== mine(m) || !sameDay(n.created_at, m.created_at))
      out.push(h('div', { class: 'meta' + (mine(m) ? ' me' : '') }, (m.wait ? 'Envoi…' : hour(m.created_at)) + (m === lastRead ? ' · Vu' : '')));
  });
  f.replaceChildren(...out);
  if (stick) f.scrollTop = f.scrollHeight;
}
async function older() {
  const peer = S.peer, f = refs.flow, from = f.scrollHeight - f.scrollTop;
  try {
    const list = await api.messages(peer, S.msgs[0].id);
    if (S.peer !== peer) return;
    S.msgs = [...list, ...S.msgs]; S.more = list.length === 50; drawFlow(); f.scrollTop = f.scrollHeight - from;
  } catch (e) { toast(errorText(e)); }
}
async function send(peer, contenu) {
  const tmp = { id: 'tmp' + Math.random(), expediteur: S.me.id, destinataire: peer, contenu, created_at: new Date().toISOString(), wait: true };
  S.msgs.push(tmp); drawFlow(true);
  try {
    const m = await api.send(peer, contenu);
    if (S.peer === peer) {
      if (S.msgs.some((x) => x.id === m.id)) S.msgs = S.msgs.filter((x) => x !== tmp);
      else S.msgs = S.msgs.map((x) => x === tmp ? m : x);
    }
    refreshConvs();
  } catch (e) { tmp.wait = false; tmp.failed = errorText(e); if (S.peer !== peer) { S.drafts[peer] = contenu; toast(tmp.failed); } }
  if (S.peer === peer) drawFlow();
}
async function onMessage(type, m) {
  const other = m.expediteur === S.me.id ? m.destinataire : m.expediteur;
  if (S.view === 'messages' && other === S.peer) {
    const i = S.msgs.findIndex((x) => x.id === m.id);
    if (i >= 0) S.msgs[i] = m;
    else if (type === 'new' && !S.msgs.some((x) => x.wait && x.contenu === m.contenu && m.expediteur === S.me.id)) S.msgs.push(m);
    drawFlow();
    if (type === 'new' && other === m.expediteur) return markRead(other);
  }
  if (type === 'new') refreshConvs();
}
async function markRead(peer) {
  try { if (!document.hidden && S.peer === peer) await api.read(peer); } catch (e) { console.error(e); }
  await refreshConvs();
}
async function refreshConvs() {
  try {
    S.convs = await api.convs();
    if (S.convs.some((c) => member(c.autre).gone)) S.members = await api.members();
    drawList(); drawNav();
  } catch (e) { console.error(e); }
}
// Au retour sur l'onglet ou après une coupure : on rattrape les messages manqués.
async function resync() {
  if (!S.me || $('app').hidden) return;
  const peer = S.view === 'messages' && S.peer;
  if (!peer) return refreshConvs();
  try {
    const list = await api.messages(peer);
    if (S.peer !== peer) return;
    const first = list.length ? list[0].id : Infinity;
    S.msgs = [...S.msgs.filter((x) => typeof x.id === 'number' && x.id < first), ...list, ...S.msgs.filter((x) => typeof x.id !== 'number')];
    drawFlow(); await markRead(peer);
  } catch (e) { console.error(e); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) resync(); });

async function toggleBlock(m) {
  const on = !S.blocks.includes(m.id);
  if (on && await ask({ title: `Bloquer ${m.prenom} ?`, text: 'Vous ne pourrez plus vous écrire. Ce membre n’est pas prévenu.', ok: 'Bloquer', danger: true }) === null) return;
  try { await api.block(m.id, on); S.blocks = await api.blocks(); show('messages', m.id); toast(on ? 'Membre bloqué.' : 'Membre débloqué.'); } catch (e) { toast(errorText(e)); }
}
async function report(m) {
  const why = await ask({ title: `Signaler ${m.prenom}`, text: 'Boostaly recevra ton explication et les 20 derniers messages de cette conversation.', input: 'Que s’est-il passé ?', ok: 'Envoyer le signalement' });
  if (why === null) return;
  try { await api.report(m.id, why); toast('Signalement envoyé. Merci.'); } catch (e) { toast(errorText(e)); }
}

/* ----- Membres ----- */
function info(m) {
  return h('dl', {}, m.projet && [h('dt', {}, 'Projet'), h('dd', {}, m.projet)], m.besoin && [h('dt', {}, 'Ce qui bloque'), h('dd', {}, m.besoin)]);
}
const head = (m, sub) => h('div', { class: 'top' }, avatar(m), h('div', {}, h('h3', {}, m.prenom), h('span', { class: 'hint' }, sub || m.domaine)));
function viewMembers() {
  const grid = h('div', { class: 'grid' });
  const q = h('input', { class: 'search', type: 'search', placeholder: 'Rechercher un prénom, un projet…', 'aria-label': 'Rechercher un membre', oninput: draw });
  const dom = h('select', { 'aria-label': 'Domaine', onchange: draw }, h('option', { value: '' }, 'Tous les domaines'), DOMAINES.map((d) => h('option', { value: d }, d)));
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function draw() {
    const list = S.members.filter((m) => (!dom.value || m.domaine === dom.value) && norm([m.prenom, m.projet, m.besoin, m.domaine].join(' ')).includes(norm(q.value.trim())));
    grid.replaceChildren(...(list.length ? list.map((m) => h('article', { class: 'card' }, head(m), info(m),
      h('div', { class: 'row' }, h('button', { class: 'btn soft', onclick: () => go('messages', m.id) }, 'Écrire à ' + m.prenom))))
      : [h('p', { class: 'hint' }, S.members.length ? 'Aucun membre ne correspond.' : 'Les premiers membres arrivent bientôt.')]));
  }
  draw();
  api.members().then((l) => { S.members = l; draw(); }).catch(console.error);
  return h('div', { class: 'page' }, h('h1', {}, 'Membres'), h('p', { class: 'sub' }, 'Trouve quelqu’un à aider, ou quelqu’un qui peut t’aider.'), h('div', { class: 'tools' }, q, dom), grid);
}

/* ----- Profil ----- */
function viewProfile() {
  const m = S.me;
  return h('div', { class: 'page slim' }, h('h1', {}, 'Ton profil'), h('p', { class: 'sub' }, 'Voilà ce que les autres membres voient.'),
    form('Enregistrer', [
      field('Prénom', h('input', { name: 'prenom', required: true, maxlength: 40, value: m.prenom })), field('Domaine', select('domaine', m.domaine)),
      field('Ton projet en une phrase', h('textarea', { name: 'projet', rows: 3, maxlength: 400, value: m.projet })),
      field('Ce qui te bloque', h('textarea', { name: 'besoin', rows: 3, maxlength: 400, value: m.besoin }))
    ], async (f) => { f.prenom = f.prenom.trim(); await api.saveMe(f); Object.assign(S.me, f); toast('Profil enregistré.'); }),
    h('div', { class: 'sect' }, h('p', { class: 'hint' }, 'Supprimer ton compte efface aussi tes conversations.'), h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn danger', onclick: removeAccount }, 'Supprimer mon compte'))));
}

/* ----- Admin ----- */
function viewAdmin() {
  const box = h('div', {});
  const act = (fn) => async () => { try { await fn(); await load(); } catch (e) { toast(errorText(e)); } };
  const set = (m, s) => act(() => api.adminStatus(m.id, s));
  const mailto = (m) => h('a', { href: 'mailto:' + encodeURIComponent(m.email) + '?subject=' + encodeURIComponent('Ton accès Boostaly est ouvert') }, m.email);
  async function load() {
    await countTodo(); drawNav();
    const all = S.adm || [], wait = all.filter((m) => m.statut === 'en_attente'), rest = all.filter((m) => m.statut !== 'en_attente');
    box.replaceChildren(
      h('h2', {}, `À valider (${wait.length})`),
      wait.length ? h('div', { class: 'grid' }, wait.map((m) => h('article', { class: 'card' }, head(m), h('div', {}, mailto(m)), info(m),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: set(m, 'valide') }, 'Valider'), h('button', { class: 'btn danger', onclick: set(m, 'suspendu') }, 'Refuser'))))) : h('p', { class: 'hint' }, 'Personne en attente.'),
      h('h2', {}, `Signalements (${(S.rep || []).length})`),
      (S.rep || []).length ? h('div', { class: 'grid' }, S.rep.map((r) => h('article', { class: 'card' }, h('h3', {}, `${r.auteur_nom} signale ${r.vise_nom}`), h('p', {}, r.motif),
        h('div', { class: 'quote' }, r.extrait.length ? r.extrait.map((x) => h('p', {}, h('strong', {}, (x.de_la_personne_signalee ? r.vise_nom : r.auteur_nom) + ' : '), x.contenu)) : 'Aucun message échangé.'),
        h('div', { class: 'row' }, h('button', { class: 'btn soft', onclick: act(() => api.adminDone(r.id)) }, 'Classer'),
          r.vise && h('button', { class: 'btn danger', onclick: act(async () => {
            if (await ask({ title: `Suspendre ${r.vise_nom} ?`, text: 'Ce membre n’aura plus accès à l’espace, jusqu’à ce que tu le réactives.', ok: 'Suspendre', danger: true }) === null) return;
            await api.adminStatus(r.vise, 'suspendu'); await api.adminDone(r.id);
          }) }, 'Suspendre'))))) : h('p', { class: 'hint' }, 'Aucun signalement.'),
      h('h2', {}, `Tous les membres (${rest.length})`),
      h('div', { class: 'grid' }, rest.map((m) => h('article', { class: 'card' }, head(m, m.est_admin ? 'Admin' : m.statut === 'valide' ? 'Actif' : 'Suspendu'), h('div', {}, mailto(m)),
        m.id !== S.me.id && h('div', { class: 'row' }, m.statut === 'valide' ? h('button', { class: 'btn danger', onclick: set(m, 'suspendu') }, 'Suspendre') : h('button', { class: 'btn soft', onclick: set(m, 'valide') }, 'Réactiver'))))));
  }
  load();
  return h('div', { class: 'page' }, h('h1', {}, 'Admin'), h('p', { class: 'sub' }, 'Visible par toi seul. Pense à prévenir par mail les membres que tu valides.'), box);
}

/* ================= DÉMARRAGE ================= */
async function start() {
  try {
    if (DEMO) { $('demo').hidden = false; api = demoApi(); }
    else api = supabaseApi();
    const logged = await api.start(recovery);
    if (recovering) return;
    if (logged) await enter(); else if (location.hash === '#inscription') signup(); else login();
  } catch (e) {
    showGate(h('h1', {}, 'Connexion impossible'), h('p', {}, errorText(e)), h('button', { class: 'btn', onclick: () => location.reload() }, 'Réessayer'));
  }
}
if (DEMO) start();
else {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
  s.integrity = 'sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p';
  s.crossOrigin = 'anonymous';
  s.onload = start;
  s.onerror = () => showGate(h('h1', {}, 'Connexion impossible'), h('p', {}, 'Vérifie ta connexion internet, puis recharge la page.'));
  document.head.append(s);
}
})();
