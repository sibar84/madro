import { Share } from 'react-native';

import { latestRatings, type RatingRow } from '@/household/people';
import type { FamilyMember } from '@/lib/meal-plan';
import { invitationLink } from '@/lib/pending-invitation';
import { supabase } from '@/lib/supabase';
import type { Rating } from '@/planner/engine';

export type PersonChanges = Partial<Pick<FamilyMember, 'display_name' | 'birth_year' | 'allergies' | 'dislikes' | 'away_days'>>;

export async function updatePerson(id: string, changes: PersonChanges): Promise<void> {
  const { error } = await supabase.from('persons').update(changes).eq('id', id);
  if (error) throw error;
}

/** Tilføjer et barn uden konto og returnerer barnets id. */
export async function addChild(householdId: string, name: string, birthYear: number | null): Promise<string> {
  const { data, error } = await supabase
    .from('persons')
    .insert({ household_id: householdId, display_name: name, birth_year: birthYear })
    .select('id')
    .single<{ id: string }>();
  if (error) throw error;
  return data.id;
}

/** Fjerner en person uden konto (et barn) fra husstanden. */
export async function removePerson(id: string): Promise<void> {
  const { error } = await supabase.from('persons').delete().eq('id', id);
  if (error) throw error;
}

/** Laver en ny invitation og giver linket til den. Linket virker i 7 dage. */
export async function createInvitationLink(householdId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_invitation', { p_household: householdId });
  if (error) throw error;
  return invitationLink(data);
}

/** Åbner telefonens del-ark med en invitation. */
export async function shareInvitation(householdName: string, link: string): Promise<void> {
  await Share.share({
    message: `Kom med i ${householdName} på Madro. Åbn linket, eller kopiér hele beskeden ind i Madro under "Jeg har en invitation".\n\n${link}`,
  });
}

/** Familiens seneste tommel pr. person og ret. */
export async function fetchRatings(householdId: string): Promise<Rating[]> {
  const { data, error } = await supabase
    .from('meal_ratings')
    .select('day, person_id, dish_id, rating')
    .eq('household_id', householdId)
    .order('day', { ascending: false })
    .limit(1000);
  if (error) throw error;
  return latestRatings(data as RatingRow[]);
}

/** Alle tomler fra en dato og frem, én række pr. person pr. dag. Til ugebrevet. */
export async function fetchRatingRows(householdId: string, from: string): Promise<RatingRow[]> {
  const { data, error } = await supabase
    .from('meal_ratings')
    .select('day, person_id, dish_id, rating')
    .eq('household_id', householdId)
    .gte('day', from)
    .order('day', { ascending: false })
    .limit(2000);
  if (error) throw error;
  return data as RatingRow[];
}

/** Tomlerne for én aftensmad, pr. person. */
export async function fetchDayRatings(householdId: string, day: string): Promise<Record<string, 1 | -1>> {
  const { data, error } = await supabase
    .from('meal_ratings')
    .select('person_id, rating')
    .eq('household_id', householdId)
    .eq('day', day);
  if (error) throw error;
  return Object.fromEntries((data as { person_id: string; rating: number }[]).map((r) => [r.person_id, r.rating > 0 ? 1 : -1]));
}

/** Giver en persons tommel for dagens aftensmad, eller fjerner den med null. */
export async function rateMeal(householdId: string, day: string, personId: string, rating: 1 | -1 | null): Promise<void> {
  const { error } = await supabase.rpc('rate_meal', {
    p_household: householdId,
    p_day: day,
    p_person: personId,
    p_rating: rating,
  });
  if (error) throw error;
}

/** Aftensmaden på én dag fra planen, eller null. */
export async function fetchPlanDay(
  householdId: string,
  day: string,
): Promise<{ dish_id: string; eaters: string[] } | null> {
  const { data, error } = await supabase
    .from('plan_days')
    .select('dish_id, eaters')
    .eq('household_id', householdId)
    .eq('day', day)
    .maybeSingle<{ dish_id: string; eaters: string[] }>();
  if (error) throw error;
  return data;
}
