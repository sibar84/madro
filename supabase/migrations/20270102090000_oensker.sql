-- Familiens ønsker til ugen. Hver person kan ønske op til tre retter til en uge,
-- og planen tager dem med, når de passer til dem, der spiser med.
-- Børn har ingen konto, så en voksen eller en ung trykker for dem; wished_by er den, der trykkede.

create table public.week_wishes (
  household_id uuid not null references public.households (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  person_id uuid not null references public.persons (id) on delete cascade,
  dish_id uuid not null references public.dishes (id) on delete cascade,
  wished_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (household_id, week_start, person_id, dish_id)
);

create index week_wishes_person_id_idx on public.week_wishes (person_id);
create index week_wishes_dish_id_idx on public.week_wishes (dish_id);

alter table public.week_wishes enable row level security;

create policy week_wishes_select on public.week_wishes
  for select to authenticated using (public.is_member(household_id));

-- Ønsker gives kun via wish_dish, så grænsen på tre holder.
revoke all on public.week_wishes from anon;
revoke insert, update, delete on public.week_wishes from authenticated;

-- Ønsker (p_on = true) eller fjerner (p_on = false) en ret for en person i en uge.
-- Alle i husstanden kan ønske, også for børnene.
create function public.wish_dish(p_household uuid, p_week date, p_person uuid, p_dish uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_household) then
    raise exception 'not_allowed';
  end if;
  if not exists (select 1 from public.persons where id = p_person and household_id = p_household) then
    raise exception 'invalid_wish';
  end if;
  if extract(isodow from p_week) <> 1 then
    raise exception 'invalid_wish';
  end if;

  if not p_on then
    delete from public.week_wishes
      where household_id = p_household and week_start = p_week and person_id = p_person and dish_id = p_dish;
    return;
  end if;

  if not exists (
    select 1 from public.dishes where id = p_dish and (household_id is null or household_id = p_household)
  ) then
    raise exception 'invalid_wish';
  end if;
  if exists (
    select 1 from public.week_wishes
      where household_id = p_household and week_start = p_week and person_id = p_person and dish_id = p_dish
  ) then
    return;
  end if;
  if (select count(*) from public.week_wishes
        where household_id = p_household and week_start = p_week and person_id = p_person) >= 3 then
    raise exception 'too_many_wishes';
  end if;

  insert into public.week_wishes (household_id, week_start, person_id, dish_id, wished_by)
    values (p_household, p_week, p_person, p_dish, auth.uid());
end;
$$;

revoke execute on function public.wish_dish(uuid, date, uuid, uuid, boolean) from public, anon;
grant execute on function public.wish_dish(uuid, date, uuid, uuid, boolean) to authenticated;
