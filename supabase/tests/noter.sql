-- Tester familiens noter på retter.
-- Kør mod en database med migrationerne: psql -v ON_ERROR_STOP=1 -f supabase/tests/noter.sql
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
  ('00000000-0000-0000-0000-00000000000c', 'carl@test.dk');

-- En ret i startkataloget.
insert into public.dishes (id, name) values ('00000000-0000-0000-0000-0000000000d1', 'Frikadeller');

set local role authenticated;
create temp table t (k text primary key, v text) on commit drop;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into t values ('carl', public.create_household('Carls hus', 'Carl')::text);
insert into public.dishes (household_id, name) values ((select v::uuid from t where k = 'carl'), 'Carls gryde');
insert into t values ('carl_dish', (select id::text from public.dishes where name = 'Carls gryde'));

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into t values ('anna', public.create_household('Annas hus', 'Anna')::text);

-- Anna skriver en note på en ret fra kataloget.
insert into public.dish_notes (household_id, dish_id, note)
  values ((select v::uuid from t where k = 'anna'), '00000000-0000-0000-0000-0000000000d1', 'Mormors, med persille');
select pg_temp.expect(
  (select updated_by from public.dish_notes) = '00000000-0000-0000-0000-00000000000a',
  'noten husker, hvem der skrev den');

select pg_temp.expect(
  pg_temp.error_of(format(
    'insert into public.dish_notes (household_id, dish_id, note) values (%L, %L, %L)',
    (select v from t where k = 'anna'), (select v from t where k = 'carl_dish'), 'snyd')) is not null,
  'man kan ikke skrive en note på en anden husstands ret');

select pg_temp.expect(
  pg_temp.error_of(format(
    'insert into public.dish_notes (household_id, dish_id, note) values (%L, %L, %L)',
    (select v from t where k = 'carl'), '00000000-0000-0000-0000-0000000000d1', 'snyd')) is not null,
  'man kan ikke skrive en note i en anden husstand');

select pg_temp.expect(
  pg_temp.error_of(format(
    'update public.dish_notes set household_id = %L',
    (select v from t where k = 'carl'))) is not null,
  'en note kan ikke flyttes til en anden husstand');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.dish_notes) = 0, 'Carl kan ikke se Annas noter');
update public.dish_notes set note = 'ændret af Carl';
delete from public.dish_notes;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect((select note from public.dish_notes) = 'Mormors, med persille', 'Carl kunne ikke ændre eller slette noten');

delete from public.dish_notes;
select pg_temp.expect((select count(*) from public.dish_notes) = 0, 'Anna kan slette sin note');

rollback;
