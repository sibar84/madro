-- Tilbud, som planen kan bruge til at vælge billigere retter.
--
-- Familien taster selv tilbud ind (source 'family', household_id sat).
-- Senere kan tilbud fra en licenseret leverandør, fx Tjek, lægges i samme tabel
-- med source 'licence' og household_id null. De skrives kun af en Edge Function
-- med service role og kan læses af alle husstande. Appen og regelmotoren læser
-- begge slags på samme måde, så licensdata kan sættes ind uden ombygning.
--
-- Kun fakta gemmes: butik, vare, pris og periode. Ingen billeder eller tekster fra aviser.

create type public.offer_source as enum ('family', 'licence');

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id) on delete cascade,
  source public.offer_source not null default 'family',
  store text not null check (char_length(btrim(store)) between 1 and 60),
  -- Varen som på skiltet, fx "Hakket oksekød 8-12 %".
  product text not null check (char_length(btrim(product)) between 1 and 120),
  price numeric(10, 2) not null check (price > 0 and price < 100000),
  -- Normalprisen, hvis man kender den. Uden den regner planen med en typisk rabat.
  normal_price numeric(10, 2) check (normal_price is null or (normal_price > 0 and normal_price < 100000)),
  valid_from date not null default current_date,
  valid_to date not null,
  -- Leverandørens id for tilbuddet, så det samme tilbud ikke lægges ind to gange.
  external_id text check (char_length(external_id) <= 200),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (valid_to >= valid_from and valid_to <= valid_from + 60),
  -- Familiens tilbud hører til en husstand. Licenstilbud hører til ingen.
  check ((source = 'family') = (household_id is not null)),
  check (source = 'licence' or external_id is null)
);

create index offers_household_valid_idx on public.offers (household_id, valid_to);
create index offers_licence_valid_idx on public.offers (valid_to) where household_id is null;
create unique index offers_licence_external_idx on public.offers (external_id) where external_id is not null;

alter table public.offers enable row level security;

create policy offers_select on public.offers
  for select to authenticated
  using (household_id is null or public.is_member(household_id));
create policy offers_insert on public.offers
  for insert to authenticated
  with check (source = 'family' and household_id is not null and public.has_role(household_id, '{owner,adult}'));
create policy offers_update on public.offers
  for update to authenticated
  using (household_id is not null and public.has_role(household_id, '{owner,adult}'))
  with check (household_id is not null and public.has_role(household_id, '{owner,adult}'));
create policy offers_delete on public.offers
  for delete to authenticated
  using (household_id is not null and public.has_role(household_id, '{owner,adult}'));

revoke all on public.offers from anon;
revoke insert, update on public.offers from authenticated;
grant insert (household_id, store, product, price, normal_price, valid_from, valid_to) on public.offers to authenticated;
grant update (store, product, price, normal_price, valid_from, valid_to) on public.offers to authenticated;
