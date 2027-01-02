-- Familiens egen note på en ret: "Mormors", "dobbelt op til madpakker".
-- Én note pr. husstand og ret. Alle i husstanden kan skrive den, også unge;
-- updated_by viser, hvem der skrev sidst.

create table public.dish_notes (
  household_id uuid not null references public.households (id) on delete cascade,
  dish_id uuid not null references public.dishes (id) on delete cascade,
  note text not null check (char_length(note) between 1 and 280),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (household_id, dish_id)
);

create index dish_notes_dish_id_idx on public.dish_notes (dish_id);

alter table public.dish_notes enable row level security;

-- Retten skal være en, husstanden kan se: fra startkataloget eller deres egen.
create function public.dish_visible_to(p_dish uuid, p_household uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.dishes
    where id = p_dish and (household_id is null or household_id = p_household)
  );
$$;

create policy dish_notes_select on public.dish_notes
  for select to authenticated using (public.is_member(household_id));
create policy dish_notes_insert on public.dish_notes
  for insert to authenticated
  with check (public.is_member(household_id) and public.dish_visible_to(dish_id, household_id));
create policy dish_notes_update on public.dish_notes
  for update to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id));
create policy dish_notes_delete on public.dish_notes
  for delete to authenticated using (public.is_member(household_id));

revoke all on public.dish_notes from anon;
revoke update on public.dish_notes from authenticated;
grant update (note, updated_by, updated_at) on public.dish_notes to authenticated;

-- Hvem der skrev sidst sættes af databasen, ikke af appen.
create function public.dish_notes_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

create trigger dish_notes_stamp
  before insert or update on public.dish_notes
  for each row execute function public.dish_notes_stamp();
