/* Espace membre Boostaly : comptes, annuaire et messagerie privée.
   1. Outils   2. Accès aux données (Supabase ou démo)   3. Connexion   4. Application */
(() => {
'use strict';

/* ================= 1. OUTILS ================= */
const $ = (id) => document.getElementById(id);
const DOMAINES = ['Business / marque', 'Création de contenu', 'Développement web', 'Design / graphisme', 'Projet étudiant / lancement', 'Autre'];

// Thèmes de l'onglet Entraide. Pour en changer un, modifie simplement cette liste.
const THEMES = [
  ['Business & startup', 'Une marque, un service, une boîte à lancer.'],
  ['Création de contenu', 'Une chaîne, un compte, une audience à faire grandir.'],
  ['Développeur & designer', 'Un site, une appli, une identité visuelle.'],
  ['Projet étudiant', 'Un projet à mener à côté des études.'],
  ['Recherche de binôme', 'Trouver la personne qui te manque pour avancer.']
];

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
  entraide: 'M4 4h16v12H9l-5 4zM8 8.5h8M8 12h5',
  messages: 'M21 11.5a8.4 8.4 0 0 1-12 7.6L3 21l1.9-6A8.4 8.4 0 1 1 21 11.5z',
  membres: 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8',
  profil: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  admin: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  send: 'M12 19V5M5 12l7-7 7 7',
  back: 'M15 18l-6-6 6-6',
  more: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
  plus: 'M12 5v14M5 12h14',
  themes: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4'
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
const mots = (n, un, des) => n + ' ' + (n > 1 ? des : un);
function ago(d) {
  const min = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4));
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  if (min < 10080) return `il y a ${Math.round(min / 1440)} j`;
  return 'le ' + new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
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
    async posts(themes, before) {
      let q = sb.from('posts').select('*').in('theme', themes).order('actif_le', { ascending: false }).limit(30);
      if (before) q = q.lt('actif_le', before);
      return ok(await q);
    },
    async post(id) { return ok(await sb.from('posts').select('*').eq('id', id).maybeSingle()); },
    async replies(id) { return ok(await sb.from('reponses').select('*').eq('post_id', id).order('id', { ascending: true }).limit(500)); },
    async publish(p) { return ok(await sb.from('posts').insert({ theme: p.theme, titre: p.titre, contenu: p.contenu }).select().single()); },
    async reply(id, contenu) { return ok(await sb.from('reponses').insert({ post_id: id, contenu }).select().single()); },
    async solved(id, resolu) { ok(await sb.from('posts').update({ resolu }).eq('id', id)); },
    async removePost(id) { ok(await sb.from('posts').delete().eq('id', id)); },
    async removeReply(id) { ok(await sb.from('reponses').delete().eq('id', id)); },
    async seen(id) { ok(await sb.rpc('post_vu', { quel: id })); },
    async news() { return ok(await sb.from('posts').select('nouvelles').eq('auteur', uid).gt('nouvelles', 0)).reduce((a, x) => a + x.nouvelles, 0); },
    async reportPost(quel, rep, pourquoi) { ok(await sb.rpc('signaler_post', { quel, rep, pourquoi })); },
    // onReady se déclenche aussi après une coupure réseau : on recharge alors ce qui a été manqué.
    listen(onMsg, onReady, onHelp) {
      if (channel) sb.removeChannel(channel);
      channel = sb.channel('messages')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => onMsg('new', p.new))
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (p) => onMsg('read', p.new))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => onHelp())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reponses' }, () => onHelp())
        .subscribe((s) => { if (s === 'SUBSCRIBED') onReady(); });
    }
  };
}

function demoApi() {
  const ago = (min) => new Date(Date.now() - min * 6e4).toISOString();
  const me = { id: 'moi', prenom: 'Yazid', domaine: 'Business / marque', projet: 'Boostaly, l’entraide entre porteurs de projets.', besoin: 'Des retours sur la messagerie.', statut: 'valide', est_admin: true, alertes_mail: true, themes: [], created_at: ago(9e4) };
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
  let help = () => {};
  const Q = (auteur, theme, titre, contenu, min, n = 0, resolu = false) => ({ id: ++id, auteur, theme, titre, contenu, resolu, nb_reponses: n, nouvelles: 0, created_at: ago(min + 60), actif_le: ago(min) });
  let posts = [
    Q('ines', 'Business & startup', 'Comment fixer mes prix quand je vends à des étudiants ?', 'Je lance une marque de papeterie. À 12 € le carnet, on me dit que c’est trop cher. À 7 €, je ne gagne presque rien.\n\nVous feriez quoi à ma place ?', 35, 2),
    Q('karim', 'Développeur & designer', 'Je cherche 5 testeurs pour mon appli de covoiturage', 'La première version tourne. J’ai besoin de retours sur l’inscription.', 180),
    Q('lea', 'Création de contenu', 'Tenir une vidéo par semaine sans m’épuiser', 'Je tourne tout le dimanche et je n’ai plus envie. Comment vous vous organisez ?', 1500, 1, true)
  ];
  const R = (post_id, auteur, contenu, min) => ({ id: ++id, post_id, auteur, contenu, created_at: ago(min) });
  let reps = [R(posts[0].id, 'hugo', 'J’ai eu le même souci avec mes bougies. J’ai fait un lot de 3 et le panier moyen a doublé.', 50), R(posts[0].id, 'lea', 'Montre la fabrication en vidéo, ça aide à comprendre le prix.', 35), R(posts[2].id, 'karim', 'Je tourne 4 vidéos le même jour, une fois par mois.', 1500)];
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
    posts: (t, before) => wait(before ? [] : posts.filter((p) => t.includes(p.theme)).sort((a, b) => a.actif_le < b.actif_le ? 1 : -1).map((p) => ({ ...p }))),
    post: (n) => wait(posts.filter((p) => p.id === n).map((p) => ({ ...p }))[0] || null),
    replies: (n) => wait(reps.filter((r) => r.post_id === n)),
    publish(p) { const q = Q('moi', p.theme, p.titre, p.contenu, 0); q.created_at = ago(0); posts.push(q);
      setTimeout(() => { reps.push(R(q.id, 'ines', 'Bonne question ! (réponse automatique de la démo)', 0)); q.nb_reponses++; q.nouvelles++; help(); }, 2500); return wait({ ...q }); },
    reply(n, contenu) { const r = R(n, 'moi', contenu, 0), p = posts.find((x) => x.id === n); reps.push(r); p.nb_reponses++; p.actif_le = ago(0); return wait(r); },
    solved: (n, v) => wait(posts.find((p) => p.id === n).resolu = v),
    removePost: (n) => wait(posts = posts.filter((p) => p.id !== n)),
    removeReply(n) { const r = reps.find((x) => x.id === n); reps = reps.filter((x) => x !== r); posts.find((p) => p.id === r.post_id).nb_reponses--; return wait(); },
    seen: (n) => { const p = posts.find((x) => x.id === n); if (p && p.auteur === 'moi') p.nouvelles = 0; return wait(); },
    news: () => wait(posts.filter((p) => p.auteur === 'moi').reduce((a, p) => a + p.nouvelles, 0)),
    reportPost: () => wait(),
    listen(cb, ready, onHelp) { notify = cb; help = onHelp; ready(); }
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
      h('label', { class: 'check' }, h('input', { type: 'checkbox', required: true }), h('span', {}, 'J’accepte que mon profil et mes posts soient visibles par les membres, et que mes messages soient conservés pour faire fonctionner la messagerie. Je peux supprimer mon compte à tout moment.'))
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
  const r = await ask({ title: 'Supprimer ton compte ?', text: 'Ton profil, tes posts, tes réponses et toutes tes conversations seront effacés, pour toi et pour les personnes avec qui tu as parlé. C’est définitif.', ok: 'Supprimer définitivement', danger: true });
  if (r === null) return;
  try { await api.deleteMe(); location.href = 'index.html'; } catch (e) { toast(errorText(e)); }
}

/* ================= 4. APPLICATION ================= */
const S = { me: null, view: 'entraide', peer: null, theme: '', news: 0, newPost: {}, repDrafts: {}, members: [], convs: [], msgs: [], blocks: [], more: false, todo: 0, drafts: {} };
let recovering = false, refs = {};
const member = (id) => S.members.find((m) => m.id === id) || { id, prenom: 'Ancien membre', domaine: '', gone: true };

async function enter() {
  S.me = await api.me();
  if (!S.me) { await api.signOut(); return login(); }
  if (S.me.statut !== 'valide') return waiting(S.me);
  $('gate').hidden = true; $('app').hidden = false; document.body.className = 'in';
  [S.members, S.convs, S.blocks] = await Promise.all([api.members(), api.convs(), api.blocks()]);
  if (S.me.est_admin) await countTodo();
  S.news = await api.news();
  route(true);
  api.listen(onMessage, resync, onHelp);
}
// Liens reçus par mail : #post-12, #messages, #admin…
function route(first) {
  const [v, n] = location.hash.slice(1).split('-');
  if (v === 'post' && Number(n)) return go('entraide', Number(n), first);
  const views = ['entraide', 'messages', 'membres', 'profil', ...(S.me.est_admin ? ['admin'] : [])];
  go(views.includes(v) ? v : 'entraide', null, first);
}
addEventListener('hashchange', () => { if (S.me && !$('app').hidden && location.hash) route(true); });
async function countTodo() {
  try {
    const [m, r] = await Promise.all([api.adminMembers(), api.adminReports()]);
    S.adm = m; S.rep = r; S.todo = m.filter((x) => x.statut === 'en_attente').length + r.length;
  } catch (e) { console.error(e); }
}

// Barre du haut, sur téléphone seulement : titre de l'écran, retour et action.
function drawTop() {
  const v = S.view, p = S.peer, ready = (S.me.themes || []).length > 0, sub = v === 'entraide' && p && ready;
  const title = v === 'entraide' ? (!ready ? 'Tes thèmes' : p === 'themes' ? 'Tes thèmes' : p === 'nouveau' ? 'Nouveau post' : p ? 'Post' : 'Entraide')
    : { messages: 'Messages', membres: 'Membres', profil: 'Ton profil', admin: 'Admin' }[v];
  const logo = document.querySelector('#gate .brand img').cloneNode();
  $('top').replaceChildren(sub ? h('button', { class: 'ic', 'aria-label': 'Retour aux posts', onclick: () => go('entraide') }, icon('back')) : logo, h('h1', {}, title),
    ...(v === 'entraide' && !p && ready ? [h('button', { class: 'act', onclick: () => go('entraide', 'themes') }, icon('themes'), 'Thèmes')] : []));
}
function drawNav() {
  const unread = S.convs.reduce((a, c) => a + Number(c.non_lus), 0);
  const total = unread + S.news;
  document.title = (total ? `(${total}) ` : '') + 'Espace membre Boostaly';
  const item = (v, label, n) => h('button', { 'aria-current': S.view === v && 'page', onclick: () => go(v) }, icon(v), h('span', {}, label),
    n > 0 && h('span', { class: 'n', 'aria-label': `${n} à voir` }, String(n)));
  const logo = document.querySelector('#gate .brand').cloneNode(true);
  $('nav').replaceChildren(logo, item('entraide', 'Entraide', S.news), item('messages', 'Messages', unread), item('membres', 'Membres'), item('profil', 'Profil'),
    ...(S.me.est_admin ? [item('admin', 'Admin', S.todo)] : []),
    h('button', { class: 'out', onclick: leave }, icon('out'), h('span', {}, 'Quitter')));
}
// Le bouton « retour » du téléphone revient à l'écran précédent au lieu de quitter le site.
function go(view, peer = null, replace = false) {
  try { history[replace ? 'replaceState' : 'pushState']({ view, peer }, '', location.pathname + location.search); } catch (e) { /* aperçu isolé */ }
  show(view, peer);
}
addEventListener('popstate', (e) => { if (S.me && e.state && !$('app').hidden) show(e.state.view, e.state.peer); });

function show(view, peer) {
  S.view = view; S.peer = peer; refs = {};
  document.body.classList.toggle('talk', view === 'messages' && !!peer);
  drawNav(); drawTop();
  $('view').replaceChildren({ entraide: viewHelp, messages: viewChat, membres: viewMembers, profil: viewProfile, admin: viewAdmin }[view]());
  $('view').scrollTop = 0;
  if (view === 'messages' && peer) openThread(peer);
}

/* ----- Entraide : thèmes, posts, réponses ----- */
const who = (id) => id === S.me.id ? S.me : member(id);
const tag = (t) => h('span', { class: 'tag' }, t);
async function knowAuthors(list) { // un auteur inscrit depuis l'ouverture de la page n'est pas encore dans l'annuaire
  if (list.some((x) => who(x.auteur).gone)) S.members = await api.members();
}
function viewHelp() {
  if (S.peer === 'themes' || !(S.me.themes || []).length) return viewThemes();
  if (S.peer === 'nouveau') return viewNewPost();
  return S.peer ? viewPost(S.peer) : viewFeed();
}
function viewThemes() {
  const mine = S.me.themes || [];
  const note = h('p', { class: 'msg err', role: 'alert', hidden: true }, 'Choisis au moins un thème.');
  return h('div', { class: 'page slim' }, h('h1', {}, 'Choisis tes thèmes'), h('p', { class: 'sub' }, 'Tu verras les posts de ces thèmes. Tu peux en prendre plusieurs et changer quand tu veux.'),
    h('form', { onsubmit: async (e) => {
      e.preventDefault();
      const themes = new FormData(e.target).getAll('t'); note.hidden = themes.length > 0; if (!themes.length) return;
      try { await api.saveMe({ themes }); S.me.themes = themes; S.theme = ''; go('entraide'); } catch (err) { toast(errorText(err)); }
    } }, note, h('div', { class: 'pick' }, THEMES.map(([t, d]) => h('label', {}, h('input', { type: 'checkbox', name: 't', value: t, checked: mine.includes(t) }), h('span', {}, h('strong', {}, t), h('small', {}, d))))),
      h('button', { class: 'btn', type: 'submit' }, mine.length ? 'Enregistrer' : 'Entrer dans l’entraide')));
}
// Guide affiché en haut de l'entraide, jusqu'à ce que le membre le ferme (retenu sur son appareil).
function guide() {
  const KEY = 'boostaly-guide-ferme';
  let closed = false;
  try { closed = localStorage.getItem(KEY) === '1'; } catch (e) { /* stockage indisponible */ }
  const box = h('div', {});
  const set = (v) => { closed = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* idem */ } draw(); };
  const step = (n, title, text) => h('li', {}, h('span', { class: 'num', 'aria-hidden': 'true' }, String(n)), h('div', {}, h('strong', {}, title), h('p', {}, text)));
  function draw() {
    box.replaceChildren(closed ? h('button', { class: 'link', onclick: () => set(false) }, 'Comment ça marche ?')
      : h('section', { class: 'guide', 'aria-label': 'Comment demander de l’aide' }, h('h2', {}, 'Un problème sur ton projet ? Crée un post'),
        h('ol', {}, step(1, 'Clique sur « Nouveau post »', 'Un post par problème, c’est plus simple pour te répondre.'),
          step(2, 'Choisis le bon thème', 'Celui qui correspond à ton problème. Il n’est pas dans la liste ? Ajoute-le en changeant tes thèmes, en haut.'),
          step(3, 'Explique ce qui te bloque', 'Où tu en es, et ce que tu as déjà essayé. Tu reçois un mail quand on te répond.')),
        h('p', { class: 'hint' }, 'Tu n’as pas de question ? Réponds à un post, ton expérience peut débloquer quelqu’un.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => go('entraide', 'nouveau') }, 'Créer mon post'), h('button', { class: 'btn soft', onclick: () => set(true) }, 'J’ai compris'))));
  }
  draw(); return box;
}
function viewFeed() {
  const mine = S.me.themes;
  if (S.theme && !mine.includes(S.theme)) S.theme = '';
  refs.feed = h('div', { class: 'feed' }, h('p', { class: 'hint' }, 'Chargement…'));
  const chip = (v, label) => h('button', { class: 'chip', 'aria-pressed': String(S.theme === v), onclick: () => { S.theme = v; show('entraide', null); } }, label);
  loadFeed();
  return h('div', { class: 'page mid feedpage' }, h('button', { class: 'fab', onclick: () => go('entraide', 'nouveau') }, icon('plus'), 'Nouveau post'), h('div', { class: 'headrow' }, h('div', {}, h('h1', {}, 'Entraide'), h('p', { class: 'sub' }, 'Pose ta question, ou débloque quelqu’un.')),
    h('button', { class: 'btn', onclick: () => go('entraide', 'nouveau') }, 'Nouveau post')),
    guide(),
    h('div', { class: 'chips' }, mine.length > 1 && chip('', 'Tous mes thèmes'), mine.map((t) => mine.length > 1 ? chip(t, t) : tag(t)), h('button', { class: 'link changer', onclick: () => go('entraide', 'themes') }, 'Changer mes thèmes')), refs.feed);
}
async function loadFeed(before) {
  const box = refs.feed, themes = S.theme ? [S.theme] : S.me.themes;
  try {
    const list = await api.posts(themes, before); await knowAuthors(list);
    if (refs.feed !== box) return;
    S.feed = before ? [...S.feed, ...list.filter((p) => !S.feed.some((x) => x.id === p.id))] : list;
    const seen = S.feed.filter((p) => !S.blocks.includes(p.auteur));
    box.replaceChildren(...(seen.length ? seen.map((p) => h('button', { class: 'post', onclick: () => go('entraide', p.id) },
      h('div', { class: 'by' }, avatar(who(p.auteur)), h('span', {}, h('strong', {}, who(p.auteur).prenom), ' · ' + ago(p.created_at)), p.nouvelles > 0 && p.auteur === S.me.id && h('span', { class: 'n' }, mots(p.nouvelles, 'nouvelle', 'nouvelles'))),
      h('h2', {}, p.titre), h('p', {}, p.contenu),
      h('div', { class: 'foot' }, tag(p.theme), p.resolu && h('span', { class: 'tag ok' }, 'Résolu'), h('span', {}, p.nb_reponses ? mots(p.nb_reponses, 'réponse', 'réponses') : 'Aucune réponse'))))
      : [h('div', { class: 'empty' }, h('h2', {}, 'Rien ici pour l’instant'), h('p', {}, 'Lance la discussion : dis où tu en es et ce qui te bloque.'))]));
    if (list.length === 30) box.append(h('button', { class: 'btn soft', onclick: () => loadFeed(list[29].actif_le) }, 'Voir plus de posts'));
  } catch (e) { if (refs.feed === box) box.replaceChildren(h('p', { class: 'msg err' }, errorText(e))); }
}
const back = () => h('button', { class: 'link backlink', onclick: () => go('entraide') }, 'Retour aux posts');
function viewNewPost() {
  const d = S.newPost, keep = (k) => (e) => { d[k] = e.target.value; };
  const theme = d.theme || S.theme || S.me.themes[0];
  return h('div', { class: 'page slim' }, back(), h('h1', {}, 'Nouveau post'), h('p', { class: 'sub' }, 'Plus c’est concret, plus on pourra t’aider.'),
    form('Publier', [
      field('Thème', h('select', { name: 'theme', onchange: keep('theme') }, S.me.themes.map((t) => h('option', { value: t, selected: t === theme }, t)))),
      field('Ta question en une phrase', h('input', { name: 'titre', required: true, minlength: 3, maxlength: 120, value: d.titre || '', oninput: keep('titre') })),
      field('Les détails', h('textarea', { name: 'contenu', required: true, rows: 8, maxlength: 3000, value: d.contenu || '', oninput: keep('contenu'), placeholder: 'Où tu en es, ce qui te bloque, ce que tu as déjà essayé…' }))
    ], async (f) => { const p = await api.publish({ theme: f.theme, titre: f.titre.trim(), contenu: f.contenu.trim() }); S.newPost = {}; S.theme = ''; go('entraide', p.id, true); }));
}
function viewPost(id) {
  refs.post = h('div', {}, h('p', { class: 'hint' }, 'Chargement…')); refs.reps = h('div', { class: 'reps' });
  const area = h('textarea', { rows: 3, maxlength: 2000, required: true, 'aria-label': 'Ta réponse', placeholder: 'Ta réponse', value: S.repDrafts[id] || '', oninput: () => { S.repDrafts[id] = area.value; if (phone.matches) { area.style.height = 'auto'; area.style.height = area.scrollHeight + 2 + 'px'; } } });
  refs.repForm = h('div', { class: 'replybar', hidden: true }, form('Répondre', [h('div', { class: 'field' }, area)], async () => {
    const t = area.value.trim(); if (!t) return;
    await api.reply(id, t); area.value = ''; area.style.height = ''; delete S.repDrafts[id]; await loadPost(id); $('view').scrollTop = $('view').scrollHeight;
  }));
  loadPost(id);
  return h('div', { class: 'page mid postpage' }, back(), refs.post, refs.reps, refs.repForm);
}
async function loadPost(id) {
  const box = refs.post;
  try {
    const [p, reps] = await Promise.all([api.post(id), api.replies(id)]);
    if (p) await knowAuthors([p, ...reps]);
    if (refs.post !== box) return;
    if (!p) { refs.reps.replaceChildren(); refs.repForm.hidden = true; return box.replaceChildren(h('div', { class: 'empty' }, h('h2', {}, 'Ce post n’existe plus'))); }
    const mine = p.auteur === S.me.id, a = who(p.auteur);
    const act = (fn) => async () => { try { await fn(); } catch (e) { toast(errorText(e)); } };
    const del = (title, fn) => act(async () => { if (await ask({ title, text: 'C’est définitif.', ok: 'Supprimer', danger: true }) !== null) await fn(); });
    const flag = (rep) => act(async () => {
      const why = await ask({ title: rep ? 'Signaler cette réponse' : 'Signaler ce post', text: 'Boostaly recevra ton explication et le texte signalé.', input: 'Qu’est-ce qui ne va pas ?', ok: 'Envoyer le signalement' });
      if (why !== null) { await api.reportPost(id, rep, why); toast('Signalement envoyé. Merci.'); }
    });
    const by = (m, d) => h('div', { class: 'by' }, avatar(m), h('span', {}, h('strong', {}, m.prenom), ' · ' + ago(d)));
    box.replaceChildren(h('article', { class: 'full' }, by(a, p.created_at), h('h1', {}, p.titre), h('div', { class: 'foot' }, tag(p.theme), p.resolu && h('span', { class: 'tag ok' }, 'Résolu')),
      h('p', { class: 'text' }, linkify(p.contenu)),
      h('div', { class: 'acts' },
        mine && h('button', { class: 'link', onclick: act(async () => { await api.solved(id, !p.resolu); await loadPost(id); }) }, p.resolu ? 'Rouvrir' : 'Marquer comme résolu'),
        !mine && !a.gone && h('button', { class: 'link', onclick: () => go('messages', a.id) }, 'Écrire en privé'),
        !mine && h('button', { class: 'link', onclick: flag(null) }, 'Signaler'),
        (mine || S.me.est_admin) && h('button', { class: 'link red', onclick: del('Supprimer ce post et ses réponses ?', async () => { await api.removePost(id); toast('Post supprimé.'); go('entraide', null, true); }) }, 'Supprimer'))));
    const list = reps.filter((r) => !S.blocks.includes(r.auteur));
    refs.reps.replaceChildren(h('h2', {}, list.length ? mots(list.length, 'réponse', 'réponses') : 'Aucune réponse, sois la première personne à aider'),
      ...list.map((r) => h('article', { class: 'rep' }, by(who(r.auteur), r.created_at), h('p', { class: 'text' }, linkify(r.contenu)), h('div', { class: 'acts' },
        r.auteur !== S.me.id && h('button', { class: 'link', onclick: flag(r.id) }, 'Signaler'),
        (r.auteur === S.me.id || S.me.est_admin) && h('button', { class: 'link red', onclick: del('Supprimer cette réponse ?', async () => { await api.removeReply(r.id); await loadPost(id); }) }, 'Supprimer')))));
    refs.repForm.hidden = false;
    if (mine && p.nouvelles && !document.hidden) { await api.seen(id); }
    if (mine) { S.news = await api.news(); drawNav(); }
  } catch (e) { if (refs.post === box) toast(errorText(e)); }
}
// Un post ou une réponse vient d'arriver : on met à jour l'écran sans toucher à ce qui est en train d'être écrit.
let helpTimer;
function onHelp() {
  clearTimeout(helpTimer);
  helpTimer = setTimeout(async () => {
    try { S.news = await api.news(); drawNav(); } catch (e) { console.error(e); }
    if (S.view !== 'entraide') return;
    if (refs.post) loadPost(S.peer);
    else if (refs.feed && $('view').scrollTop < 200) loadFeed();
  }, 400);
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
  onHelp();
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
// Android propose l'installation lui-même ; sur iPhone, elle passe par le menu Partager.
let installer = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });
function installBox() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return h('div', { class: 'sect only-m' }, h('h2', {}, 'Installer Boostaly'), h('p', { class: 'hint' }, 'Ajoute Boostaly à ton écran d’accueil pour l’ouvrir comme une appli. '
    + (ios ? 'Dans Safari, touche Partager, puis « Sur l’écran d’accueil ».' : installer ? '' : 'Ouvre le menu de ton navigateur, puis « Ajouter à l’écran d’accueil ».')),
    installer && !ios && h('button', { class: 'btn soft', onclick: async (e) => { const b = e.currentTarget; await installer.prompt(); installer = null; b.remove(); } }, 'Installer'));
}
function viewProfile() {
  const m = S.me;
  return h('div', { class: 'page slim' }, h('h1', {}, 'Ton profil'), h('p', { class: 'sub' }, 'Voilà ce que les autres membres voient.'),
    form('Enregistrer', [
      field('Prénom', h('input', { name: 'prenom', required: true, maxlength: 40, value: m.prenom })), field('Domaine', select('domaine', m.domaine)),
      field('Ton projet en une phrase', h('textarea', { name: 'projet', rows: 3, maxlength: 400, value: m.projet })),
      field('Ce qui te bloque', h('textarea', { name: 'besoin', rows: 3, maxlength: 400, value: m.besoin })),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'alertes_mail', checked: m.alertes_mail }), h('span', {}, 'M’envoyer un mail quand on me répond ou qu’on m’écrit et que je ne suis pas sur le site.'))
    ], async (f) => { f.alertes_mail = !!f.alertes_mail; f.prenom = f.prenom.trim(); await api.saveMe(f); Object.assign(S.me, f); toast('Profil enregistré.'); }),
    installBox(),
    h('div', { class: 'sect only-m' }, h('button', { class: 'btn soft', onclick: leave }, 'Me déconnecter')),
    h('div', { class: 'sect' }, h('p', { class: 'hint' }, 'Supprimer ton compte efface aussi tes posts et tes conversations.'), h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn danger', onclick: removeAccount }, 'Supprimer mon compte'))));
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
  return h('div', { class: 'page' }, h('h1', {}, 'Admin'), h('p', { class: 'sub' }, 'Visible par les admins. Un membre validé est prévenu par mail automatiquement.'), box);
}

// Sur téléphone, l'écran suit la hauteur visible : le clavier ne cache pas ce qu'on écrit.
const phone = matchMedia('(max-width:800px)');
function fit() {
  const vv = window.visualViewport, on = phone.matches && document.body.classList.contains('in') && vv && vv.scale <= 1.01;
  const open = on && innerHeight - vv.height > 120;
  document.body.style.height = open ? vv.height + 'px' : '';
  document.body.classList.toggle('kb', !!open);
  if (open) { window.scrollTo(0, 0); if (refs.flow) refs.flow.scrollTop = refs.flow.scrollHeight; }
}
if (window.visualViewport) visualViewport.addEventListener('resize', fit);

/* ================= DÉMARRAGE ================= */
async function start() {
  // Retour depuis le mail « mot de passe oublié » : à lire avant que Supabase ne nettoie l'adresse.
  const fromMail = /type=recovery/.test(location.hash), dead = /error_code=|error=/.test(location.hash);
  try {
    if (DEMO) { $('demo').hidden = false; api = demoApi(); }
    else api = supabaseApi();
    const logged = await api.start(recovery);
    if (recovering) return;
    if (fromMail && logged) return recovery();
    if (dead) { forgot(); return toast('Ce lien a expiré ou a déjà servi. Demandes-en un nouveau.'); }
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
