-- BOOSTALY : onglet « Entraide » (posts par thème et réponses).
-- À lancer après supabase.sql. Peut être relancé sans danger.

alter table public.profils add column if not exists themes text[] not null default '{}'
  check (cardinality(themes) <= 10 and char_length(array_to_string(themes, '')) <= 400);
grant update (themes) on public.profils to authenticated;

create table if not exists public.posts (
  id          bigint generated always as identity primary key,
  auteur      uuid not null default auth.uid() references public.profils(id) on delete cascade,
  theme       text not null check (char_length(btrim(theme)) between 1 and 40),
  titre       text not null check (char_length(btrim(titre)) between 3 and 120),
  contenu     text not null check (char_length(btrim(contenu)) between 1 and 3000),
  resolu      boolean not null default false,
  nb_reponses integer not null default 0,
  nouvelles   integer not null default 0,   -- réponses que l'auteur n'a pas encore vues
  created_at  timestamptz not null default now(),
  actif_le    timestamptz not null default now()
);
create index if not exists posts_theme on public.posts (theme, actif_le desc);
create index if not exists posts_auteur on public.posts (auteur, created_at desc);

create table if not exists public.reponses (
  id         bigint generated always as identity primary key,
  post_id    bigint not null references public.posts(id) on delete cascade,
  auteur     uuid not null default auth.uid() references public.profils(id) on delete cascade,
  contenu    text not null check (char_length(btrim(contenu)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists reponses_post on public.reponses (post_id, id);
create index if not exists reponses_auteur on public.reponses (auteur, created_at desc);

create or replace function public.limiter_posts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.posts where auteur = new.auteur and created_at > now() - interval '1 hour') >= 5
    then raise exception 'TROP_DE_POSTS'; end if;
  return new;
end $$;
drop trigger if exists boostaly_limiter_posts on public.posts;
create trigger boostaly_limiter_posts before insert on public.posts for each row execute function public.limiter_posts();

create or replace function public.limiter_reponses() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reponses where auteur = new.auteur and created_at > now() - interval '1 minute') >= 10
    then raise exception 'TROP_DE_REPONSES'; end if;
  return new;
end $$;
drop trigger if exists boostaly_limiter_reponses on public.reponses;
create trigger boostaly_limiter_reponses before insert on public.reponses for each row execute function public.limiter_reponses();

create or replace function public.compter_reponses() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set nb_reponses = nb_reponses + 1, actif_le = now(),
      nouvelles = nouvelles + (case when auteur <> new.auteur then 1 else 0 end) where id = new.post_id;
  else
    update public.posts set nb_reponses = greatest(nb_reponses - 1, 0), nouvelles = greatest(least(nouvelles, nb_reponses - 1), 0)
    where id = old.post_id;
  end if;
  return null;
end $$;
drop trigger if exists boostaly_compter_reponses on public.reponses;
create trigger boostaly_compter_reponses after insert or delete on public.reponses for each row execute function public.compter_reponses();

create or replace function public.post_vu(quel bigint) returns void
language sql security definer set search_path = '' as $$
  update public.posts set nouvelles = 0 where id = quel and auteur = auth.uid() and nouvelles > 0;
$$;

-- Signale un post, ou une réponse si « rep » est donné. Le texte visé est joint au signalement.
create or replace function public.signaler_post(quel bigint, rep bigint, pourquoi text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_auteur uuid; v_texte text; v_date timestamptz;
begin
  if not public.moi_valide() then raise exception 'REFUSE'; end if;
  if (select count(*) from public.signalements where auteur = auth.uid() and created_at > now() - interval '1 day') >= 10
    then raise exception 'TROP_DE_SIGNALEMENTS'; end if;
  if rep is null then
    select p.auteur, p.titre || E'\n' || p.contenu, p.created_at into v_auteur, v_texte, v_date from public.posts p where p.id = quel;
  else
    select r.auteur, r.contenu, r.created_at into v_auteur, v_texte, v_date from public.reponses r where r.id = rep and r.post_id = quel;
  end if;
  if v_auteur is null or v_auteur = auth.uid() then raise exception 'REFUSE'; end if;
  insert into public.signalements (auteur, vise, vise_nom, motif, extrait)
  select auth.uid(), p.id, p.prenom, left(btrim(pourquoi), 1000),
         jsonb_build_array(jsonb_build_object('de_la_personne_signalee', true, 'contenu', v_texte, 'date', v_date))
  from public.profils p where p.id = v_auteur;
end $$;

alter table public.posts    enable row level security;
alter table public.reponses enable row level security;
revoke all on public.posts, public.reponses from public, anon, authenticated;
grant select, delete on public.posts, public.reponses to authenticated;
grant insert (theme, titre, contenu) on public.posts to authenticated;
grant update (resolu) on public.posts to authenticated;
grant insert (post_id, contenu) on public.reponses to authenticated;

-- Les posts d'un membre suspendu disparaissent pour les autres.
drop policy if exists "lire les posts" on public.posts;
create policy "lire les posts" on public.posts for select to authenticated
  using ((select public.moi_valide()) and exists (select 1 from public.profils p where p.id = auteur and p.statut = 'valide'));
drop policy if exists "publier un post" on public.posts;
create policy "publier un post" on public.posts for insert to authenticated
  with check (auteur = (select auth.uid()) and (select public.moi_valide()));
drop policy if exists "marquer mon post resolu" on public.posts;
create policy "marquer mon post resolu" on public.posts for update to authenticated
  using (auteur = (select auth.uid()) and (select public.moi_valide())) with check (auteur = (select auth.uid()));
drop policy if exists "supprimer un post" on public.posts;
create policy "supprimer un post" on public.posts for delete to authenticated
  using ((auteur = (select auth.uid()) and (select public.moi_valide())) or (select public.moi_admin()));

drop policy if exists "lire les reponses" on public.reponses;
create policy "lire les reponses" on public.reponses for select to authenticated
  using ((select public.moi_valide()) and exists (select 1 from public.profils p where p.id = auteur and p.statut = 'valide'));
drop policy if exists "repondre" on public.reponses;
create policy "repondre" on public.reponses for insert to authenticated
  with check (auteur = (select auth.uid()) and (select public.moi_valide())
              and exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "supprimer une reponse" on public.reponses;
create policy "supprimer une reponse" on public.reponses for delete to authenticated
  using ((auteur = (select auth.uid()) and (select public.moi_valide())) or (select public.moi_admin()));

revoke all on function public.limiter_posts(), public.limiter_reponses(), public.compter_reponses(),
  public.post_vu(bigint), public.signaler_post(bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.post_vu(bigint), public.signaler_post(bigint, bigint, text) to authenticated;

do $$ declare t text; begin
  foreach t in array array['posts', 'reponses'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t)
      then execute format('alter publication supabase_realtime add table public.%I', t); end if;
  end loop;
end $$;
