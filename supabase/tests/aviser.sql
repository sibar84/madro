-- Tester avis-kilder og tilbud læst fra en avis.
-- Kør mod en database med migrationerne: psql -v ON_ERROR_STOP=1 -f supabase/tests/aviser.sql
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

grant execute on all functions in schema pg_temp to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.dk'),
  ('00000000-0000-0000-0000-00000000000b', 'bo@test.dk'),
  ('00000000-0000-0000-0000-00000000000c', 'carl@test.dk');

set local role authenticated;
create temp table t (k text primary key, v text) on commit drop;

-- Carl har sin egen husstand. Anna har en husstand, hvor Bo er ung.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into t values ('carl_household', public.create_household('Carls hus', 'Carl')::text);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into t values ('household', public.create_household('Familien Test', 'Anna')::text);
insert into t values ('invite', public.create_invitation((select v::uuid from t where k = 'household'), 'teen'));
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.accept_invitation((select v from t where k = 'invite'), 'Bo');

-- Anna gemmer et link til Rema 1000's avis.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.flyer_sources (household_id, store, url)
  values ((select v::uuid from t where k = 'household'), 'Rema 1000', 'https://kaede.dk/avis');
select pg_temp.expect((select count(*) from public.flyer_sources) = 1, 'en voksen kan gemme et avislink');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.flyer_sources (household_id, store, url) values (%L, 'rema 1000', 'https://x.dk')$q$,
    (select v from t where k = 'household'))) is not null,
  'én kilde pr. butik');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.flyer_sources (household_id, store, url) values (%L, 'Netto', 'http://x.dk')$q$,
    (select v from t where k = 'household'))) is not null,
  'kun https-links');
select pg_temp.expect(
  pg_temp.error_of($q$update public.flyer_sources set last_status = 'ok', last_count = 5$q$) is not null,
  'familien kan ikke selv skrive læsestatus');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.offers (household_id, store, product, price, valid_to, flyer_source_id)
    values (%L, 'Rema 1000', 'x', 1, current_date, %L)$q$,
    (select v from t where k = 'household'), (select id from public.flyer_sources))) is not null,
  'familien kan ikke lave tilbud, der lader som om de er fra avisen');

-- Carl ser ikke Annas kilder og kan ikke lægge en i hendes husstand.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.flyer_sources) = 0, 'andre husstande ser ikke kilderne');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.flyer_sources (household_id, store, url) values (%L, 'Netto', 'https://x.dk')$q$,
    (select v from t where k = 'household'))) is not null,
  'man kan ikke gemme kilder i en anden husstand');

-- Bo er ung: kan se, ikke rette.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect((select count(*) from public.flyer_sources) = 1, 'en ung kan se kilderne');
delete from public.flyer_sources;
select pg_temp.expect((select count(*) from public.flyer_sources) = 1, 'en ung kan ikke slette en kilde');

-- Funktionen (service role) gemmer tilbud fra avisen. Slettes kilden, forsvinder de.
reset role;
insert into public.offers (household_id, source, store, product, price, valid_to, flyer_source_id, unit)
  values ((select v::uuid from t where k = 'household'), 'family', 'Rema 1000', 'Hakket oksekød', 35, current_date + 6,
    (select id from public.flyer_sources), '500 g');
update public.flyer_sources set last_read_at = now(), last_status = 'ok', last_count = 1;
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect((select count(*) from public.offers where flyer_source_id is not null) = 1, 'familien ser tilbud fra avisen');
delete from public.flyer_sources;
select pg_temp.expect((select count(*) from public.offers) = 0, 'avisens tilbud slettes med kilden');

-- Slettes husstanden, forsvinder kilderne.
reset role;
delete from public.households where id = (select v::uuid from t where k = 'household');
select pg_temp.expect((select count(*) from public.flyer_sources) = 0, 'kilderne slettes med husstanden');

rollback;
