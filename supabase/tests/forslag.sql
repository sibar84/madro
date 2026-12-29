-- Tester ugens forslag, "Det gør vi" og tommel op og ned efter maden.
-- Kør mod en database med migrationerne: psql -v ON_ERROR_STOP=1 -f supabase/tests/forslag.sql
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

-- Carl har sin egen husstand. Anna har en husstand med barnet Ida og den unge Bo.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into t values ('carl_household', public.create_household('Carls hus', 'Carl')::text);
insert into t values ('carl_person', (select id::text from public.persons));

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into t values ('household', public.create_household('Familien Test', 'Anna')::text);
insert into public.persons (household_id, display_name, birth_year)
  values ((select v::uuid from t where k = 'household'), 'Ida', 2021);
insert into t values ('ida', (select id::text from public.persons where display_name = 'Ida'));
insert into t values ('token', public.create_invitation((select v::uuid from t where k = 'household'), 'teen'));

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.accept_invitation((select v from t where k = 'token'), 'Bo');

-- En ny plan er et forslag.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.save_week_plan(
  (select v::uuid from t where k = 'household'), '2026-12-28', '{}',
  jsonb_build_array(
    jsonb_build_object('day', '2026-12-28', 'dish_id', (select id from public.dishes where name = 'Fiskefingre')),
    jsonb_build_object('day', '2026-12-29', 'dish_id', (select id from public.dishes where household_id is null order by name limit 1))
  ));
select pg_temp.expect((select agreed_at is null from public.week_plans), 'en ny plan er et forslag');

-- Den unge kan ikke sige ja for familien.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.agree_week_plan(%L, '2026-12-28')$q$, (select v from t where k = 'household'))) = 'not_allowed',
  'en ung kan ikke sige ja til ugen');

-- En voksen siger ja.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.agree_week_plan((select v::uuid from t where k = 'household'), '2026-12-28');
select pg_temp.expect(
  (select agreed_at is not null and agreed_by = auth.uid() from public.week_plans), 'en voksen kan sige ja til ugen');
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.agree_week_plan(%L, '2027-01-04')$q$, (select v from t where k = 'household'))) = 'invalid_plan',
  'man kan ikke sige ja til en uge uden plan');

-- At bytte en ret holder ugen aftalt. En helt ny plan er et nyt forslag.
select public.save_week_plan(
  (select v::uuid from t where k = 'household'), '2026-12-28', '{}',
  jsonb_build_array(jsonb_build_object('day', '2026-12-28', 'dish_id', (select id from public.dishes where name = 'Fiskefingre'))),
  false);
select pg_temp.expect((select agreed_at is not null from public.week_plans), 'en byttet ret holder ugen aftalt');
select public.save_week_plan(
  (select v::uuid from t where k = 'household'), '2026-12-28', '{}',
  jsonb_build_array(jsonb_build_object('day', '2026-12-28', 'dish_id', (select id from public.dishes where name = 'Fiskefingre'))));
select pg_temp.expect((select agreed_at is null from public.week_plans), 'en ny plan skal aftales igen');

-- Carl kan ikke sige ja til Annas uge.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.agree_week_plan(%L, '2026-12-28')$q$, (select v from t where k = 'household'))) = 'not_allowed',
  'man kan ikke sige ja til en anden husstands uge');

-- Tommel op og ned. Anna giver tommel for Ida, der ikke har en konto.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.rate_meal((select v::uuid from t where k = 'household'), '2026-12-28', (select v::uuid from t where k = 'ida'), 1::smallint);
select pg_temp.expect(
  (select rating = 1 and rated_by = auth.uid() and dish_id = (select id from public.dishes where name = 'Fiskefingre')
     from public.meal_ratings),
  'en voksen kan give tommel op for et barn, og retten er den fra planen');
select public.rate_meal((select v::uuid from t where k = 'household'), '2026-12-28', (select v::uuid from t where k = 'ida'), (-1)::smallint);
select pg_temp.expect((select count(*) = 1 and min(rating) = -1 from public.meal_ratings), 'en ny tommel erstatter den gamle');

-- Den unge kan også give tommel.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.rate_meal((select v::uuid from t where k = 'household'), '2026-12-28',
  (select id from public.persons where user_id = auth.uid()), 1::smallint);
select pg_temp.expect((select count(*) from public.meal_ratings) = 2, 'en ung kan give tommel');
select public.rate_meal((select v::uuid from t where k = 'household'), '2026-12-28',
  (select id from public.persons where user_id = auth.uid()), null);
select pg_temp.expect((select count(*) from public.meal_ratings) = 1, 'en tommel kan fjernes igen');

select pg_temp.expect(
  pg_temp.error_of(format($q$select public.rate_meal(%L, '2026-12-28', %L, 2::smallint)$q$,
    (select v from t where k = 'household'), (select v from t where k = 'ida'))) = 'invalid_rating',
  'kun op eller ned');
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.rate_meal(%L, '2026-12-30', %L, 1::smallint)$q$,
    (select v from t where k = 'household'), (select v from t where k = 'ida'))) = 'invalid_rating',
  'ingen tommel for en dag uden aftensmad');
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.rate_meal(%L, '2026-12-28', %L, 1::smallint)$q$,
    (select v from t where k = 'household'), (select v from t where k = 'carl_person'))) = 'invalid_rating',
  'ingen tommel for en person fra en anden husstand');
select pg_temp.expect(
  pg_temp.error_of(format($q$insert into public.meal_ratings (household_id, day, person_id, dish_id, rating) values (%L, '2026-12-29', %L, (select id from public.dishes limit 1), 1)$q$,
    (select v from t where k = 'household'), (select v from t where k = 'ida'))) like '%permission denied%',
  'tomler gives kun via funktionen');

-- Carl ser ingen af Annas tomler og kan ikke give dem.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.meal_ratings) = 0, 'andres tomler er skjulte');
select pg_temp.expect(
  pg_temp.error_of(format($q$select public.rate_meal(%L, '2026-12-28', %L, 1::smallint)$q$,
    (select v from t where k = 'household'), (select v from t where k = 'ida'))) = 'not_allowed',
  'man kan ikke give tommel i en anden husstand');

set local role anon;
select pg_temp.expect(
  pg_temp.error_of('select count(*) from public.meal_ratings') like '%permission denied%', 'anonym ser ingen tomler');

rollback;
