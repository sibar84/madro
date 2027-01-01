import { supabase } from '@/lib/supabase';
import type { Wish } from '@/planner/engine';

/** Så mange retter kan hver person ønske til en uge. Databasen holder også grænsen. */
export const MAX_WISHES = 3;

/** Husstandens ønsker til en uge. */
export async function fetchWishes(householdId: string, weekStart: string): Promise<Wish[]> {
  const { data, error } = await supabase
    .from('week_wishes')
    .select('person_id, dish_id')
    .eq('household_id', householdId)
    .eq('week_start', weekStart);
  if (error) throw error;
  return (data as { person_id: string; dish_id: string }[]).map((r) => ({ personId: r.person_id, dishId: r.dish_id }));
}

/** Ønsker en ret for en person (on) eller fjerner ønsket. */
export async function setWish(householdId: string, weekStart: string, personId: string, dishId: string, on: boolean) {
  const { error } = await supabase.rpc('wish_dish', {
    p_household: householdId,
    p_week: weekStart,
    p_person: personId,
    p_dish: dishId,
    p_on: on,
  });
  if (error) throw error;
}
