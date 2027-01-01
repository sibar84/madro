-- Slet konto og husstand.
--
-- Kun Edge-funktionen delete-account (med service-nøglen) kalder funktionerne
-- her. Den sletter også kvitteringsbillederne i lageret og selve
-- login-kontoen, hvilket ikke kan gøres fra SQL.

-- Sletning ---------------------------------------------------------------------

-- Sletter en husstand med alt indhold. Kun ejeren må. Returnerer id'et, så
-- Edge-funktionen kan fjerne husstandens billeder i lageret bagefter.
create function public.delete_household_as(p_user uuid, p_household uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.memberships
    where household_id = p_household and user_id = p_user and role = 'owner'
  ) then
    raise exception 'not_allowed';
  end if;

  delete from public.households where id = p_household;
  return p_household;
end;
$$;

-- Fjerner en brugers data, før login-kontoen slettes:
-- - Er brugeren alene i en husstand, slettes husstanden med alt indhold.
-- - Ellers bliver husstanden hos de andre. Er brugeren den sidste ejer, går
--   ejerskabet til den voksne, der har været med længst (ellers den næste).
-- - Brugerens egen person (navn, allergier, hvad man ikke kan lide) slettes.
-- Returnerer de slettede husstande, så deres billeder kan fjernes.
create function public.delete_account_data(p_user uuid)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership record;
  v_heir uuid;
  v_deleted uuid[] := '{}';
begin
  -- Et kalenderlink er personligt: det går med kontoen, også når husstanden bliver.
  delete from public.calendar_links where created_by = p_user;

  for v_membership in
    select household_id, role from public.memberships where user_id = p_user for update
  loop
    if not exists (
      select 1 from public.memberships
      where household_id = v_membership.household_id and user_id <> p_user
    ) then
      delete from public.households where id = v_membership.household_id;
      v_deleted := v_deleted || v_membership.household_id;
      continue;
    end if;

    if v_membership.role = 'owner' and not exists (
      select 1 from public.memberships
      where household_id = v_membership.household_id and user_id <> p_user and role = 'owner'
    ) then
      select user_id into v_heir
      from public.memberships
      where household_id = v_membership.household_id and user_id <> p_user
      order by (role = 'adult') desc, created_at, user_id
      limit 1;
      update public.memberships set role = 'owner'
        where household_id = v_membership.household_id and user_id = v_heir;
    end if;

    delete from public.persons
      where household_id = v_membership.household_id and user_id = p_user;
    delete from public.memberships
      where household_id = v_membership.household_id and user_id = p_user;
  end loop;

  return v_deleted;
end;
$$;

revoke execute on function
  public.delete_household_as(uuid, uuid),
  public.delete_account_data(uuid)
from public, anon, authenticated;

grant execute on function
  public.delete_household_as(uuid, uuid),
  public.delete_account_data(uuid)
to service_role;
