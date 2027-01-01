-- Ugens tilbudsaviser, læst af Madro.
--
-- Familien gemmer et link pr. butik til den offentlige avis (en PDF eller siden,
-- der linker til den). Edge Function read-flyer henter avisen, lader Claude læse
-- vare, pris, normalpris og periode og gemmer kun de fakta som husstandens egne
-- tilbud. Ingen billeder eller tekster fra avisen gemmes.
--
-- Juridisk: arkitekturplanen siger "licens eller juridisk vurdering, før andre
-- familier kommer med". Funktionen læser derfor kun aviser for husstande, der står
-- i hemmeligheden FLYER_TESTERS (testfamilien). Tabellerne er klar til alle.

create table public.flyer_sources (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  store text not null check (char_length(btrim(store)) between 1 and 60),
  url text not null check (url ~ '^https://' and char_length(url) <= 2000),
  -- Sidst avisen blev læst, og hvad der skete, så appen ved, om den skal læses igen.
  last_read_at timestamptz,
  last_status text check (last_status in ('ok', 'no_offers', 'unreachable', 'old_flyer', 'failed')),
  last_count smallint check (last_count between 0 and 1000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index flyer_sources_household_store_idx on public.flyer_sources (household_id, lower(store));

alter table public.flyer_sources enable row level security;

create policy flyer_sources_select on public.flyer_sources
  for select to authenticated using (public.is_member(household_id));
create policy flyer_sources_insert on public.flyer_sources
  for insert to authenticated with check (public.has_role(household_id, '{owner,adult}'));
create policy flyer_sources_update on public.flyer_sources
  for update to authenticated
  using (public.has_role(household_id, '{owner,adult}'))
  with check (public.has_role(household_id, '{owner,adult}'));
create policy flyer_sources_delete on public.flyer_sources
  for delete to authenticated using (public.has_role(household_id, '{owner,adult}'));

revoke all on public.flyer_sources from anon, authenticated;
grant select, delete on public.flyer_sources to authenticated;
grant insert (household_id, store, url) on public.flyer_sources to authenticated;
grant update (store, url) on public.flyer_sources to authenticated;

-- Tilbud læst fra en avis hører til husstanden som familiens egne, men peger på
-- kilden. Læses avisen igen, erstattes dens tilbud. Sletter familien kilden,
-- forsvinder dens tilbud også.
alter table public.offers
  add column flyer_source_id uuid references public.flyer_sources (id) on delete cascade,
  add column unit text check (char_length(unit) <= 40),
  add check (flyer_source_id is null or source = 'family');

create index offers_flyer_source_idx on public.offers (flyer_source_id) where flyer_source_id is not null;
