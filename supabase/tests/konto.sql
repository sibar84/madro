-- Tester sletning af konto og husstand.
-- Kør mod en database med migrationerne: psql -v ON_ERROR_STOP=1 -f supabase/tests/konto.sql
-- Alt sker i én transaktion, som rulles tilbage til sidst.

begin;

create function pg_temp.as_user(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.expect(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FEJL: %', p_what; end if;
  raise notice 'ok: %', p_what;
end $$;

create function pg_temp.error_of(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlerrm;
end $$;

grant execute on all functions in schema pg_temp to authenticated, service_role;

-- Når en bruger slettes, må ingen tabel stå i vejen. Alle henvisninger fra
-- appens tabeller til auth.users skal derfor slette med eller sættes til null.
select pg_temp.expect(
  not exists (
    select 1 from pg_constraint c
    where c.contype = 'f'
      and c.confrelid = 'auth.users'::regclass
      and c.connamespace = 'public'::regnamespace
      and c.confdeltype not in ('c', 'n')
  ),
  'alle henvisninger til auth.users har on delete cascade eller set null');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.dk'),
  ('00000000-0000-0000-0000-00000000000b', 'bo@test.dk'),
  ('00000000-0000-0000-0000-00000000000c', 'carl@test.dk'),
  ('00000000-0000-0000-0000-00000000000e', 'emil@test.dk');

create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, service_role;

set local role authenticated;

-- Appens brugere kan ikke selv kalde sletningsfunktionerne. Det kan kun Edge-funktionen.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect(
  pg_temp.error_of($q$select public.delete_account_data('00000000-0000-0000-0000-00000000000b')$q$) like '%permission denied%',
  'en bruger kan ikke slette andres data');
select pg_temp.expect(
  pg_temp.error_of($q$select public.delete_household_as(auth.uid(), gen_random_uuid())$q$) like '%permission denied%',
  'en bruger kan ikke kalde husstandssletningen direkte');

-- Anna opretter husstanden, inviterer Bo (voksen) og Emil (teenager).
insert into t values ('household', public.create_household('Familien Test', 'Anna')::text);
insert into public.persons (household_id, display_name) values ((select v::uuid from t where k = 'household'), 'Ida');
insert into t values ('bo', public.create_invitation((select v::uuid from t where k = 'household')));
insert into t values ('emil', public.create_invitation((select v::uuid from t where k = 'household'), 'teen'));
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select public.accept_invitation((select v from t where k = 'emil'), 'Emil');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.accept_invitation((select v from t where k = 'bo'), 'Bo');

-- Carl har sin egen husstand alene.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into t values ('carl_household', public.create_household('Carls hus', 'Carl')::text);

-- Ejeren Anna sletter sin konto. Bo (voksen) arver husstanden frem for Emil.
reset role;
set local role service_role;
select pg_temp.expect(
  public.delete_account_data('00000000-0000-0000-0000-00000000000a') = '{}',
  'husstanden med andre medlemmer bliver ikke slettet');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect(
  (select role from public.memberships where user_id = '00000000-0000-0000-0000-00000000000b') = 'owner',
  'den voksne, der har været med længst, bliver ejer');
select pg_temp.expect(
  (select role from public.memberships where user_id = '00000000-0000-0000-0000-00000000000e') = 'teen',
  'teenageren bliver ikke ejer');
select pg_temp.expect(
  not exists (select 1 from public.persons where display_name = 'Anna'), 'Annas oplysninger er slettet');
select pg_temp.expect(
  exists (select 1 from public.persons where display_name = 'Ida'), 'børnene bliver i familien');
select pg_temp.expect(
  (select count(*) from public.invitations where created_by is null) = 2, 'invitationer mister kun afsenderen');

-- Bo kan ikke slette Carls husstand, men Carl kan, og så er alt væk.
set local role service_role;
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.delete_household_as('00000000-0000-0000-0000-00000000000b', %L)$q$,
    (select v from t where k = 'carl_household'))) = 'not_allowed',
  'kun husstandens ejer kan slette den');
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.delete_household_as('00000000-0000-0000-0000-00000000000e', %L)$q$,
    (select v from t where k = 'household'))) = 'not_allowed',
  'en teenager kan ikke slette husstanden');
select public.delete_household_as('00000000-0000-0000-0000-00000000000c', (select v::uuid from t where k = 'carl_household'));
reset role;
select pg_temp.expect(
  not exists (select 1 from public.households where id = (select v::uuid from t where k = 'carl_household')),
  'ejeren kan slette husstanden');
select pg_temp.expect(
  not exists (select 1 from public.persons where display_name = 'Carl'), 'husstandens personer er slettet');

-- Emil er alene tilbage efter Bo, og når Emil går, slettes husstanden helt.
set local role service_role;
select public.delete_account_data('00000000-0000-0000-0000-00000000000b');
reset role;
select pg_temp.expect(
  (select role from public.memberships where user_id = '00000000-0000-0000-0000-00000000000e') = 'owner',
  'er der ingen voksne tilbage, overtager den næste');
set local role service_role;
select pg_temp.expect(
  public.delete_account_data('00000000-0000-0000-0000-00000000000e') = array[(select v::uuid from t where k = 'household')],
  'den sidste i husstanden får den slettet');
reset role;
select pg_temp.expect(
  not exists (select 1 from public.households where id = (select v::uuid from t where k = 'household')),
  'husstanden og alt indhold er væk');

rollback;
