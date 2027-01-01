-- Tester tilbud: familiens egne og licenstilbud.
-- Kør mod en database med migrationerne: psql -v ON_ERROR_STOP=1 -f supabase/tests/tilbud.sql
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

-- Anna taster et tilbud ind.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.offers (household_id, store, product, price, normal_price, valid_from, valid_to)
  values ((select v::uuid from t where k = 'household'), 'Netto', 'Hakket oksekød 8-12 %', 35, 50, '2027-01-04', '2027-01-10');
select pg_temp.expect((select count(*) from public.offers) = 1, 'en voksen kan taste et tilbud ind');
select pg_temp.expect((select source from public.offers) = 'family', 'tilbuddet er familiens eget');
select pg_temp.expect((select created_by from public.offers) = auth.uid(), 'databasen gemmer hvem');
update public.offers set price = 30;
select pg_temp.expect((select price from public.offers) = 30, 'en voksen kan rette prisen');

-- Familien kan ikke udgive sig for en leverandør eller flytte tilbuddet.
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.offers (household_id, source, store, product, price, valid_to)
    values (%L, 'licence', 'Netto', 'x', 1, current_date)$q$, (select v from t where k = 'household'))) is not null,
  'familien kan ikke lave licenstilbud');
select pg_temp.expect(
  pg_temp.error_of($q$insert into public.offers (store, product, price, valid_to) values ('Netto', 'x', 1, current_date)$q$) is not null,
  'familien kan ikke lave tilbud uden husstand');
select pg_temp.expect(
  pg_temp.error_of(format($q$update public.offers set household_id = %L$q$, (select v from t where k = 'carl_household'))) is not null,
  'et tilbud kan ikke flyttes til en anden husstand');

-- Forkerte tal og perioder afvises.
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.offers (household_id, store, product, price, valid_from, valid_to)
    values (%L, 'Netto', 'x', 0, '2027-01-04', '2027-01-10')$q$, (select v from t where k = 'household'))) is not null,
  'en pris på 0 afvises');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.offers (household_id, store, product, price, valid_from, valid_to)
    values (%L, 'Netto', 'x', 10, '2027-01-10', '2027-01-04')$q$, (select v from t where k = 'household'))) is not null,
  'en periode, der slutter før den starter, afvises');

-- Bo er ung og kan se, men ikke taste ind.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect((select count(*) from public.offers) = 1, 'en ung kan se familiens tilbud');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.offers (household_id, store, product, price, valid_to)
    values (%L, 'Netto', 'x', 1, current_date)$q$, (select v from t where k = 'household'))) is not null,
  'en ung kan ikke taste tilbud ind');

-- Carl ser ikke Annas tilbud og kan ikke slette dem.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.offers) = 0, 'en anden husstand ser ikke tilbuddet');
delete from public.offers;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect((select count(*) from public.offers) = 1, 'en anden husstand kan ikke slette tilbuddet');

-- Et licenstilbud lægges ind af serveren og kan ses af alle, men ikke ændres af familier.
reset role;
insert into public.offers (source, store, product, price, valid_from, valid_to, external_id)
  values ('licence', 'Føtex', 'Kyllingebryst 900 g', 59, '2027-01-04', '2027-01-10', 'tjek:123');
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.offers where source = 'licence') = 1, 'alle kan se licenstilbud');
update public.offers set price = 1;
delete from public.offers;
reset role;
select pg_temp.expect((select price from public.offers where source = 'licence') = 59, 'familier kan ikke ændre eller slette licenstilbud');
select pg_temp.expect(
  pg_temp.error_of($q$insert into public.offers (source, store, product, price, valid_to, external_id)
    values ('licence', 'Føtex', 'igen', 59, current_date, 'tjek:123')$q$) is not null,
  'samme licenstilbud kan ikke lægges ind to gange');

-- Uden login er der ingen adgang.
set local role anon;
select pg_temp.expect(pg_temp.error_of($q$select * from public.offers$q$) is not null, 'uden login er der ingen adgang');

rollback;
