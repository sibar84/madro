import { errorText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export type RecipeStep = { text: string; timer_seconds: number | null };

export type Recipe = {
  title: string;
  servings: number | null;
  ingredients: string[];
  steps: RecipeStep[];
};

export type SavedRecipe = Recipe & { id: string; source_url: string | null };

/** Opskriften til en ret i husstanden, hvis den er gemt. */
export async function fetchRecipe(householdId: string, dishId: string): Promise<SavedRecipe | null> {
  const { data, error } = await supabase
    .from('recipes')
    .select('id, title, source_url, servings, ingredients, steps')
    .eq('household_id', householdId)
    .eq('dish_id', dishId)
    .maybeSingle();
  if (error) throw error;
  return data as SavedRecipe | null;
}

/** Beder funktionen læse opskriften på et link. Gemmer ingenting. */
export async function importRecipe(householdId: string, url: string): Promise<Recipe> {
  const { data, error } = await supabase.functions.invoke('import-recipe', { body: { household_id: householdId, url } });
  if (error) throw error;
  return (data as { recipe: Recipe }).recipe;
}

/** Gemmer opskriften til retten. Har retten en, skal den slettes først. */
export async function saveRecipe(householdId: string, dishId: string, url: string, recipe: Recipe): Promise<void> {
  const { error } = await supabase.from('recipes').insert({
    household_id: householdId,
    dish_id: dishId,
    title: recipe.title,
    source_url: url,
    servings: recipe.servings,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
  });
  if (error) throw error;
}

/**
 * Opskriften til retten, hentet fra rettens eget link, hvis den ikke er gemt endnu.
 * Linket er rettens eget, så opskriften gemmes med det samme.
 */
export async function recipeFromDishLink(householdId: string, dishId: string, url: string): Promise<SavedRecipe> {
  const recipe = await importRecipe(householdId, url);
  await saveRecipe(householdId, dishId, url, recipe);
  const saved = await fetchRecipe(householdId, dishId);
  if (!saved) throw new Error('Opskriften blev ikke gemt. Prøv igen.');
  return saved;
}

/** "arla.dk" fra "https://www.arla.dk/opskrifter/...". */
export function siteOf(url: string): string {
  // React Native har ikke et fuldt URL-objekt, så værten findes med et regulært udtryk.
  const host = /^https?:\/\/([^/?#]+)/i.exec(url.trim())?.[1];
  return host ? host.replace(/^www\./i, '').toLowerCase() : url;
}

export async function deleteRecipe(id: string): Promise<void> {
  const { error } = await supabase.from('recipes').delete().eq('id', id);
  if (error) throw error;
}

/** Fejlkoderne fra funktionen som tekst. */
export async function importError(e: unknown): Promise<string> {
  const response = (e as { context?: Response }).context;
  const body = response?.json ? await response.json().catch(() => null) : null;
  switch (body?.error) {
    case 'invalid_request':
      return 'Linket skal være en almindelig adresse, der starter med https://.';
    case 'page_unreachable':
      return 'Madro kunne ikke åbne siden. Tjek linket, eller prøv en anden side.';
    case 'no_recipe_found':
      return 'Madro fandt ingen opskrift på siden. Prøv linket direkte til selve opskriften.';
    default:
      return errorText(e);
  }
}

export type RecipeSuggestion = { title: string; url: string; site: string };

const suggestionCache = new Map<string, RecipeSuggestion[]>();

/**
 * Finder opskrifter på retten hos danske opskriftssider (Mambeno, Madbanditten m.fl.).
 * Svaret huskes, mens appen er åben, så samme ret ikke søges to gange.
 */
export async function findRecipes(householdId: string, query: string): Promise<RecipeSuggestion[]> {
  const key = query.trim().toLowerCase();
  const cached = suggestionCache.get(key);
  if (cached) return cached;
  const { data, error } = await supabase.functions.invoke('find-recipes', { body: { household_id: householdId, query } });
  if (error) throw error;
  const suggestions = (data as { suggestions: RecipeSuggestion[] }).suggestions ?? [];
  suggestionCache.set(key, suggestions);
  return suggestions;
}
