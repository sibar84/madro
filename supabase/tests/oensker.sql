-- Tester familiens ønsker til ugen.
-- Kør mod en database med migrationerne: psql -v ON_ERROR_STOP=1 -f supabase/tests/oensker.sql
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

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into t values ('carl_household', public.create_household('Carls hus', 'Carl')::text);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into t values ('household', public.create_household('Familien Test', 'Anna')::text);
insert into t values ('invite', public.create_invitation((select v::uuid from t where k = 'household'), 'teen'));
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.accept_invitation((select v from t where k = 'invite'), 'Bo');


reset role;
insert into t values ('week', '2027-01-04');
insert into t values ('anna_person', (select id::text from public.persons where user_id = '00000000-0000-0000-0000-00000000000a'));
insert into t values ('bo_person', (select id::text from public.persons where user_id = '00000000-0000-0000-0000-00000000000b'));
insert into t values ('carl_person', (select id::text from public.persons where user_id = '00000000-0000-0000-0000-00000000000c'));

create function pg_temp.wish(p_person text, p_nr int, p_on boolean default true) returns text language sql as $$
  select pg_temp.error_of(format(
    'select public.wish_dish(%L, %L, %L, %L, %L)',
    (select v from t where k = 'household'), (select v from t where k = 'week'), p_person,
    (select id from public.dishes where household_id is null order by name limit 1 offset p_nr), p_on));
$$;
grant execute on all functions in schema pg_temp to authenticated;
set local role authenticated;

-- Bo (ung) ønsker for sig selv og for Anna.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect(pg_temp.wish((select v from t where k = 'bo_person'), 0) is null, 'en ung kan ønske en ret');
select pg_temp.expect(pg_temp.wish((select v from t where k = 'anna_person'), 0) is null, 'man kan ønske for en anden i husstanden');
select pg_temp.expect(pg_temp.wish((select v from t where k = 'bo_person'), 0) is null, 'det samme ønske to gange er ikke en fejl');
select pg_temp.expect((select count(*) from public.week_wishes) = 2, 'ønskerne ses af husstanden');
select pg_temp.expect((select bool_and(wished_by = '00000000-0000-0000-0000-00000000000b') from public.week_wishes), 'den, der trykkede, gemmes');

select pg_temp.expect(pg_temp.wish((select v from t where k = 'bo_person'), 1) is null and pg_temp.wish((select v from t where k = 'bo_person'), 2) is null, 'tre ønsker er lov');
select pg_temp.expect(pg_temp.wish((select v from t where k = 'bo_person'), 3) like '%too_many_wishes%', 'det fjerde ønske afvises');
select pg_temp.expect(pg_temp.wish((select v from t where k = 'bo_person'), 2, false) is null, 'et ønske kan fjernes');
select pg_temp.expect(pg_temp.wish((select v from t where k = 'bo_person'), 3) is null, 'efter et fjernet ønske er der plads igen');

select pg_temp.expect(pg_temp.wish((select v from t where k = 'carl_person'), 0) like '%invalid_wish%', 'man kan ikke ønske for en person i en anden husstand');
select pg_temp.expect(
  pg_temp.error_of(format('select public.wish_dish(%L, %L, %L, %L, true)', (select v from t where k = 'household'), '2027-01-05', (select v from t where k = 'bo_person'), (select id from public.dishes limit 1))) like '%invalid_wish%',
  'ugen skal starte mandag');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.week_wishes (household_id, week_start, person_id, dish_id) values (%L, '2027-01-04', %L, %L)$q$, (select v from t where k = 'household'), (select v from t where k = 'bo_person'), (select id from public.dishes limit 1))) is not null,
  'ønsker kan ikke skrives direkte i tabellen');

-- Carl er ikke med i husstanden.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.week_wishes) = 0, 'en fremmed ser ingen ønsker');
select pg_temp.expect(pg_temp.wish((select v from t where k = 'carl_person'), 0) like '%not_allowed%', 'en fremmed kan ikke ønske i husstanden');

rollback;
