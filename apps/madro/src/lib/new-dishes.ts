import { saveRecipe, type Recipe } from '@/lib/recipes';
import { supabase } from '@/lib/supabase';
import { dishFromRecipe } from '@/planner/new-dish';

/**
 * Lægger en fundet opskrift ind som husstandens egen ret, så planen kan vælge
 * den, og gemmer opskriften til retten. Giver rettens navn.
 */
export async function addDishFromRecipe(householdId: string, url: string, recipe: Recipe, offerProduct: string): Promise<string> {
  const dish = dishFromRecipe(recipe, offerProduct);
  const { data, error } = await supabase
    .from('dishes')
    .insert({ household_id: householdId, ...dish, recipe_url: url })
    .select('id')
    .single();
  if (error) throw error;
  try {
    await saveRecipe(householdId, (data as { id: string }).id, url, recipe);
  } catch {
    // Retten er der, og linket står på den. Opskriften kan hentes igen fra retten.
  }
  return dish.name;
}

/** Navnene på husstandens egne retter, så samme ret ikke lægges ind to gange. */
export async function fetchOwnDishNames(householdId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from('dishes').select('name').eq('household_id', householdId);
  if (error) throw error;
  return new Set((data as { name: string }[]).map((d) => d.name.toLowerCase()));
}
