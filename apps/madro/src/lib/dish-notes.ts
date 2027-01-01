import { supabase } from '@/lib/supabase';

export type DishNote = { note: string; updatedBy: string | null; updatedAt: string };

/** Husstandens egen note på en ret, eller null. */
export async function fetchDishNote(householdId: string, dishId: string): Promise<DishNote | null> {
  const { data, error } = await supabase
    .from('dish_notes')
    .select('note, updated_by, updated_at')
    .eq('household_id', householdId)
    .eq('dish_id', dishId)
    .maybeSingle();
  if (error) throw error;
  return data ? { note: data.note, updatedBy: data.updated_by, updatedAt: data.updated_at } : null;
}

/** Gemmer noten. En tom note sletter den. */
export async function saveDishNote(householdId: string, dishId: string, note: string): Promise<void> {
  const text = note.trim();
  if (!text) {
    const { error } = await supabase.from('dish_notes').delete().eq('household_id', householdId).eq('dish_id', dishId);
    if (error) throw error;
    return;
  }
  const { error } = await supabase
    .from('dish_notes')
    .upsert({ household_id: householdId, dish_id: dishId, note: text.slice(0, 280) }, { onConflict: 'household_id,dish_id' });
  if (error) throw error;
}
