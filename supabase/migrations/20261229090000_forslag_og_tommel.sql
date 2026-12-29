-- Planen er et forslag, familien siger ja til, og familien giver tommel op
-- eller ned efter maden.
--
-- En ny plan er altid et forslag. En voksen siger "Det gør vi", og så er ugen
-- aftalt. Bytter man en ret bagefter, er ugen stadig aftalt, for det er familien
-- selv, der har valgt. Tomlerne bruges af regelmotoren, når næste uge laves.

-- Aftalt uge ------------------------------------------------------------------

alter table public.week_plans
  add column agreed_at timestamptz,
  add column agreed_by uuid references auth.users (id) on delete set null;

-- Den gamle udgave uden p_proposal fjernes, så der kun er én at kalde.
drop function public.save_week_plan(uuid, date, smallint[], jsonb);

-- Gemmer en hel uge og erstatter den tidligere plan for ugen.
-- p_days: [{ "day": "2026-10-26", "dish_id": "...", "reasons": ["..."], "eaters": ["..."] }]
-- p_proposal: true for en ny plan (ugen skal aftales igen), false når familien
-- selv har byttet en ret (en aftalt uge forbliver aftalt).
create function public.save_week_plan(
  p_household uuid,
  p_week_start date,
  p_busy_days smallint[],
  p_days jsonb,
  p_proposal boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan uuid;
begin
  if not public.has_role(p_household, '{owner,adult}') then
    raise exception 'not_allowed';
  end if;
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) > 7 then
    raise exception 'invalid_plan';
  end if;

  insert into public.week_plans (household_id, week_start, busy_days, created_by)
    values (p_household, p_week_start, coalesce(p_busy_days, '{}'), auth.uid())
    on conflict (household_id, week_start)
    do update set
      busy_days = excluded.busy_days,
      updated_at = now(),
      agreed_at = case when coalesce(p_proposal, true) then null else public.week_plans.agreed_at end,
      agreed_by = case when coalesce(p_proposal, true) then null else public.week_plans.agreed_by end
    returning id into v_plan;

  delete from public.plan_days where plan_id = v_plan;

  insert into public.plan_days (plan_id, household_id, day, dish_id, reasons, eaters)
  select v_plan, p_household, d.day, d.dish_id, coalesce(d.reasons, '{}'), coalesce(d.eaters, '{}')
  from jsonb_to_recordset(p_days) as d(day date, dish_id uuid, reasons text[], eaters uuid[]);

  -- Dagene skal ligge i ugen, retterne skal være synlige for husstanden,
  -- og dem der spiser med, skal høre til husstanden.
  if exists (
    select 1 from public.plan_days pd
    left join public.dishes d on d.id = pd.dish_id
    where pd.plan_id = v_plan
      and (pd.day not between p_week_start and p_week_start + 6
           or d.id is null
           or (d.household_id is not null and d.household_id <> p_household)
           or exists (
             select 1 from unnest(pd.eaters) e
             where not exists (select 1 from public.persons p where p.id = e and p.household_id = p_household)
           ))
  ) then
    raise exception 'invalid_plan';
  end if;

  return v_plan;
end;
$$;

revoke execute on function public.save_week_plan(uuid, date, smallint[], jsonb, boolean) from public, anon;
grant execute on function public.save_week_plan(uuid, date, smallint[], jsonb, boolean) to authenticated;

-- En voksen siger ja til ugens forslag.
create function public.agree_week_plan(p_household uuid, p_week_start date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_role(p_household, '{owner,adult}') then
    raise exception 'not_allowed';
  end if;
  update public.week_plans
    set agreed_at = now(), agreed_by = auth.uid()
    where household_id = p_household and week_start = p_week_start;
  if not found then
    raise exception 'invalid_plan';
  end if;
end;
$$;

revoke execute on function public.agree_week_plan(uuid, date) from public, anon;
grant execute on function public.agree_week_plan(uuid, date) to authenticated;

-- Tommel op eller ned --------------------------------------------------------

-- Én tommel pr. person pr. aftensmad. Børn har ingen konto, så en voksen
-- trykker for dem; rated_by er den, der trykkede.
create table public.meal_ratings (
  household_id uuid not null references public.households (id) on delete cascade,
  day date not null,
  person_id uuid not null references public.persons (id) on delete cascade,
  dish_id uuid not null references public.dishes (id) on delete cascade,
  rating smallint not null check (rating in (-1, 1)),
  rated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (household_id, day, person_id)
);

create index meal_ratings_person_id_idx on public.meal_ratings (person_id);
create index meal_ratings_dish_id_idx on public.meal_ratings (dish_id);

alter table public.meal_ratings enable row level security;

create policy meal_ratings_select on public.meal_ratings
  for select to authenticated using (public.is_member(household_id));

-- Tomler gives kun via rate_meal, så retten altid er den, der stod på planen.
revoke all on public.meal_ratings from anon;
revoke insert, update, delete on public.meal_ratings from authenticated;

-- Giver eller fjerner en persons tommel for dagens aftensmad. p_rating er 1, -1
-- eller null (fjern). Alle i husstanden, også unge, kan give tommel, også for
-- børnene.
create function public.rate_meal(p_household uuid, p_day date, p_person uuid, p_rating smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dish uuid;
begin
  if not public.is_member(p_household) then
    raise exception 'not_allowed';
  end if;
  if not exists (select 1 from public.persons where id = p_person and household_id = p_household) then
    raise exception 'invalid_rating';
  end if;

  if p_rating is null then
    delete from public.meal_ratings where household_id = p_household and day = p_day and person_id = p_person;
    return;
  end if;
  if p_rating not in (-1, 1) then
    raise exception 'invalid_rating';
  end if;

  select pd.dish_id into v_dish
    from public.plan_days pd
    where pd.household_id = p_household and pd.day = p_day;
  if v_dish is null then
    raise exception 'invalid_rating';
  end if;

  insert into public.meal_ratings (household_id, day, person_id, dish_id, rating, rated_by)
    values (p_household, p_day, p_person, v_dish, p_rating, auth.uid())
    on conflict (household_id, day, person_id)
    do update set dish_id = excluded.dish_id, rating = excluded.rating, rated_by = excluded.rated_by,
      created_at = now();
end;
$$;

revoke execute on function public.rate_meal(uuid, date, uuid, smallint) from public, anon;
grant execute on function public.rate_meal(uuid, date, uuid, smallint) to authenticated;
