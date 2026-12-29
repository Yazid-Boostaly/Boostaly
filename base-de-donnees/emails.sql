-- BOOSTALY : e-mails automatiques, envoyés par Brevo.
-- À lancer après supabase.sql et entraide.sql. Peut être relancé sans danger.
-- La clé Brevo ne s'écrit JAMAIS ici : elle va dans Supabase > Vault, sous le nom brevo_api_key.
-- Tant qu'elle n'y est pas, aucun mail ne part et le site continue de marcher.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

alter table public.profils add column if not exists alertes_mail boolean not null default true;
grant update (alertes_mail) on public.profils to authenticated;

-- ---------- 1. RÉGLAGES ET JOURNAL (invisibles depuis le site) ----------
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;

create table if not exists prive.reglages (cle text primary key, valeur text not null);
insert into prive.reglages values
  ('site', 'https://yazid-boostaly.github.io/Boostaly/espace.html'),
  ('projet', 'https://ogygttivttayedybanys.supabase.co'),
  ('expediteur', '')            -- adresse validée dans Brevo
on conflict (cle) do nothing;

create table if not exists prive.envois (
  id bigint generated always as identity primary key,
  genre text not null, destinataire text not null, requete bigint, le timestamptz not null default now()
);
create index if not exists envois_le on prive.envois (le);

-- Ce qui a déjà été annoncé par mail à un membre et qu'il n'a pas encore vu.
create table if not exists prive.annonces (
  membre uuid not null references public.profils(id) on delete cascade,
  genre text not null, ref text not null, le timestamptz not null default now(),
  primary key (membre, genre, ref)
);
alter table prive.reglages enable row level security;
alter table prive.envois   enable row level security;
alter table prive.annonces enable row level security;

create or replace function prive.reglage(c text) returns text
language sql stable set search_path = '' as $$ select valeur from prive.reglages where cle = c $$;

create or replace function prive.html(t text) returns text
language sql immutable set search_path = '' as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
$$;

-- ---------- 2. ENVOI ----------
-- « corps » est du HTML déjà protégé ; titre, bouton et lien sont protégés ici.
create or replace function prive.envoyer(genre text, dest text, sujet text, titre text, corps text, bouton text, lien text, pied text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare cle text; exp text := prive.reglage('expediteur'); page text; req bigint;
begin
  select decrypted_secret into cle from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  if coalesce(cle, '') = '' or coalesce(exp, '') = '' or coalesce(dest, '') = '' then return false; end if;
  -- Brevo gratuit : 300 mails par jour. On garde une marge pour les mots de passe oubliés.
  if genre <> 'acces' and (select count(*) from prive.envois where le > now() - interval '1 day') >= 250 then return false; end if;
  page := '<!DOCTYPE html><html lang="fr"><body style="margin:0;background:#FAF8FC;padding:28px 14px;font-family:Arial,Helvetica,sans-serif;color:#2D264B">'
    || '<div style="max-width:520px;margin:0 auto"><p style="font-size:22px;font-weight:bold;margin:0 0 16px;color:#1A103C">Boost<span style="color:#6C47FF">aly</span></p>'
    || '<div style="background:#ffffff;border:1px solid #E8E3F5;border-radius:14px;padding:26px"><h1 style="font-size:20px;line-height:1.35;margin:0 0 14px;color:#1A103C">' || prive.html(titre) || '</h1>'
    || '<div style="font-size:16px;line-height:1.55">' || corps || '</div>'
    || '<p style="margin:24px 0 4px"><a href="' || prive.html(lien) || '" style="display:inline-block;background:#6C47FF;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:99px">' || prive.html(bouton) || '</a></p></div>'
    || '<p style="font-size:13px;line-height:1.5;color:#655F85;margin:16px 4px">' || prive.html(pied) || '</p></div></body></html>';
  select net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    body := jsonb_build_object('sender', jsonb_build_object('name', 'Boostaly', 'email', exp),
      'to', jsonb_build_array(jsonb_build_object('email', dest)),
      'subject', left(regexp_replace(sujet, '\s+', ' ', 'g'), 150), 'htmlContent', page, 'tags', jsonb_build_array(genre)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'accept', 'application/json', 'api-key', cle),
    timeout_milliseconds := 10000) into req;
  insert into prive.envois (genre, destinataire, requete) values (genre, dest, req);
  return true;
exception when others then
  raise warning 'Boostaly, mail non envoyé : %', sqlerrm;   -- un souci de mail ne bloque jamais le site
  return false;
end $$;

-- ---------- 3. INSCRIPTION : prévenir les admins ----------
create or replace function prive.mail_inscription() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a record; mel text;
begin
  if (select count(*) from prive.envois where genre = 'inscription' and le > now() - interval '1 day') >= 40 then return null; end if;
  select email into mel from auth.users where id = new.id;
  for a in select u.email from public.profils p join auth.users u on u.id = p.id where p.est_admin and p.statut = 'valide' loop
    perform prive.envoyer('inscription', a.email, 'Nouvelle inscription : ' || new.prenom, new.prenom || ' veut rejoindre Boostaly',
      '<p style="margin:0 0 10px"><b>E-mail :</b> ' || prive.html(mel) || '</p><p style="margin:0 0 10px"><b>Domaine :</b> ' || prive.html(new.domaine)
      || '</p><p style="margin:0 0 10px"><b>Projet :</b> ' || prive.html(new.projet) || '</p>'
      || case when new.besoin <> '' then '<p style="margin:0"><b>Ce qui bloque :</b> ' || prive.html(new.besoin) || '</p>' else '' end,
      'Voir et valider', prive.reglage('site') || '#admin', 'Tu reçois ce mail parce que tu es admin de Boostaly.');
  end loop;
  return null;
exception when others then raise warning 'Boostaly, mail inscription : %', sqlerrm; return null;
end $$;
drop trigger if exists boostaly_mail_inscription on public.profils;
create trigger boostaly_mail_inscription after insert on public.profils for each row execute function prive.mail_inscription();

-- ---------- 4. VALIDATION : prévenir le membre ----------
create or replace function prive.mail_validation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare mel text;
begin
  select email into mel from auth.users where id = new.id;
  perform prive.envoyer('validation', mel, 'Ton accès Boostaly est ouvert', 'Bienvenue ' || new.prenom || ', ton compte est validé',
    '<p style="margin:0">Tu peux maintenant choisir tes thèmes, publier ton premier post et écrire aux autres membres.</p>',
    'Entrer dans l’espace membre', prive.reglage('site') || '#entraide', 'Tu reçois ce mail parce que tu as créé un compte sur Boostaly.');
  return null;
exception when others then raise warning 'Boostaly, mail validation : %', sqlerrm; return null;
end $$;
drop trigger if exists boostaly_mail_validation on public.profils;
create trigger boostaly_mail_validation after update of statut on public.profils for each row
  when (old.statut = 'en_attente' and new.statut = 'valide' and not new.est_admin) execute function prive.mail_validation();

-- ---------- 5. RÉPONSES ET MESSAGES PRIVÉS ----------
-- Un membre bloqué par l'auteur du post ne déclenche plus d'alerte.
create or replace function public.compter_reponses() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.posts p set nb_reponses = nb_reponses + 1, actif_le = now(),
      nouvelles = nouvelles + (case when p.auteur <> new.auteur and not exists
        (select 1 from public.blocages b where b.bloqueur = p.auteur and b.bloque = new.auteur) then 1 else 0 end)
    where id = new.post_id;
  else
    update public.posts set nb_reponses = greatest(nb_reponses - 1, 0), nouvelles = greatest(least(nouvelles, nb_reponses - 1), 0)
    where id = old.post_id;
  end if;
  return null;
end $$;

create or replace function public.post_vu(quel bigint) returns void
language sql security definer set search_path = '' as $$
  update public.posts set nouvelles = 0 where id = quel and auteur = auth.uid() and nouvelles > 0;
  delete from prive.annonces where membre = auth.uid() and genre = 'post' and ref = quel::text;
$$;

-- « Karim a répondu », « Karim et Léa ont répondu », « Karim, Léa et 2 autres ont répondu » : auteurs des dernières réponses non vues.
create or replace function prive.qui_a_repondu(quel bigint, proprio uuid, nb integer) returns text
language sql stable set search_path = '' as $$
  with d as (
    select r.auteur, p.prenom, p.statut, r.id from public.reponses r join public.profils p on p.id = r.auteur
    where r.post_id = quel and r.auteur <> proprio
      and not exists (select 1 from public.blocages b where b.bloqueur = proprio and b.bloque = r.auteur)
    order by r.id desc limit nb
  ), g as (select prenom, row_number() over (order by max(id) desc) as rang from d where statut = 'valide' group by auteur, prenom),
  t as (select count(*) as n, max(prenom) filter (where rang = 1) as a, max(prenom) filter (where rang = 2) as b from g)
  select case when n = 1 then a || ' a répondu' when n = 2 then a || ' et ' || b || ' ont répondu'
              when n = 3 then a || ', ' || b || ' et 1 autre ont répondu'
              when n > 3 then a || ', ' || b || ' et ' || (n - 2) || ' autres ont répondu' end from t
$$;

-- Lancée toutes les 5 minutes : un seul mail par membre, qui regroupe ce qu'il n'a pas vu depuis au moins 5 minutes.
-- Rien n'est renvoyé sur un même post ou une même conversation tant qu'il n'est pas revenu les lire.
create or replace function prive.alertes() returns integer
language plpgsql security definer set search_path = '' as $$
declare m record; x record; qui text; corps text; n integer; total integer := 0; sujet text; lien text; site text := prive.reglage('site');
begin
  if not pg_try_advisory_xact_lock(724001) then return 0; end if;
  delete from prive.envois where le < now() - interval '30 days';
  delete from prive.annonces a where a.genre = 'post'
    and not exists (select 1 from public.posts p where p.id::text = a.ref and p.auteur = a.membre and p.nouvelles > 0);
  -- une annonce est périmée si tout ce qu'elle annonçait a été lu depuis
  delete from prive.annonces a where a.genre = 'message'
    and not exists (select 1 from public.messages g where g.destinataire = a.membre and g.expediteur::text = a.ref and g.lu_le is null and g.created_at <= a.le);

  for m in select p.id, p.prenom, u.email from public.profils p join auth.users u on u.id = p.id
           where p.statut = 'valide' and p.alertes_mail
             and (exists (select 1 from public.posts q where q.auteur = p.id and q.nouvelles > 0)
               or exists (select 1 from public.messages g where g.destinataire = p.id and g.lu_le is null)) loop
    corps := ''; n := 0;
    for x in
      select 'post' as genre, q.id::text as ref, q.nouvelles as nb, q.titre as texte, 0 as rang, q.actif_le as quand
        from public.posts q where q.auteur = m.id and q.nouvelles > 0 and q.actif_le < now() - interval '5 minutes'
      union all
      select 'message', g.expediteur::text, count(*)::int, e.prenom, 1, max(g.created_at)
        from public.messages g join public.profils e on e.id = g.expediteur and e.statut = 'valide'
        where g.destinataire = m.id and g.lu_le is null
          and not exists (select 1 from public.blocages b where b.bloqueur = m.id and b.bloque = g.expediteur)
        group by g.expediteur, e.prenom having min(g.created_at) < now() - interval '5 minutes'
      order by rang, quand desc
    loop
      continue when exists (select 1 from prive.annonces a where a.membre = m.id and a.genre = x.genre and a.ref = x.ref);
      if x.genre = 'post' then
        qui := prive.qui_a_repondu(x.ref::bigint, m.id, x.nb);
        continue when qui is null;
      end if;
      n := n + 1;
      if x.genre = 'post' then
        corps := corps || '<p style="margin:0 0 12px"><b>' || prive.html(qui) || '</b> à ton post « ' || prive.html(x.texte) || ' »' || case when x.nb > 1 then ' (' || x.nb || ' nouvelles réponses)' else '' end || '</p>';
        if n = 1 then sujet := qui || ' à ton post « ' || x.texte || ' »'; lien := site || '#post-' || x.ref; end if;
      else
        corps := corps || '<p style="margin:0 0 12px"><b>' || prive.html(x.texte) || '</b> t’a envoyé ' || case when x.nb > 1 then x.nb || ' messages privés' else 'un message privé' end || '</p>';
        if n = 1 then sujet := x.texte || ' t’a écrit sur Boostaly'; lien := site || '#messages'; end if;
      end if;
      insert into prive.annonces (membre, genre, ref) values (m.id, x.genre, x.ref);
    end loop;
    if n > 0 then
      if n > 1 then sujet := 'Du nouveau pour toi sur Boostaly'; lien := site || '#entraide'; end if;
      if prive.envoyer('alerte', m.email, sujet, 'Du nouveau pour toi, ' || m.prenom, corps, 'Voir sur Boostaly', lien,
                       'Pour ne plus recevoir ces alertes, décoche-les dans ton profil sur Boostaly.')
      then total := total + 1;
      else delete from prive.annonces a where a.membre = m.id and a.le = now(); end if;   -- pas parti : on réessaiera
    end if;
  end loop;
  return total;
end $$;

select cron.schedule('boostaly-alertes', '*/5 * * * *', 'select prive.alertes()');

-- ---------- 6. MOT DE PASSE OUBLIÉ ----------
-- À choisir dans Authentication > Hooks > Send Email. Supabase l'appelle pour ses propres mails.
create or replace function public.boostaly_mail_acces(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d jsonb := event->'email_data'; genre text := event->'email_data'->>'email_action_type'; ok boolean; lien text;
begin
  lien := prive.reglage('projet') || '/auth/v1/verify?token=' || (d->>'token_hash') || '&type=' || genre
          || '&redirect_to=' || replace(replace(replace(coalesce(nullif(d->>'redirect_to', ''), prive.reglage('site')), '%', '%25'), '&', '%26'), '#', '%23');
  if genre = 'recovery' then
    ok := prive.envoyer('acces', event->'user'->>'email', 'Choisis un nouveau mot de passe', 'Mot de passe oublié',
      '<p style="margin:0">Clique sur le bouton pour choisir un nouveau mot de passe. Le lien ne marche qu’une fois et expire bientôt.</p>',
      'Choisir un mot de passe', lien, 'Tu n’as rien demandé ? Ignore ce mail, ton mot de passe ne change pas.');
  else
    ok := prive.envoyer('acces', event->'user'->>'email', 'Confirme ton adresse e-mail', 'Confirme ton adresse e-mail',
      '<p style="margin:0">Clique sur le bouton pour confirmer que cette adresse est bien la tienne.</p>',
      'Confirmer', lien, 'Tu n’as rien demandé ? Ignore ce mail.');
  end if;
  if not ok then return jsonb_build_object('error', jsonb_build_object('http_code', 500, 'message', 'Error sending email')); end if;
  return '{}'::jsonb;
end $$;

-- ---------- 7. DROITS ----------
revoke all on all tables in schema prive from public, anon, authenticated;
revoke all on all functions in schema prive from public, anon, authenticated;
revoke all on function public.boostaly_mail_acces(jsonb), public.compter_reponses(), public.post_vu(bigint) from public, anon, authenticated;
grant execute on function public.post_vu(bigint) to authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.boostaly_mail_acces(jsonb) to supabase_auth_admin;
