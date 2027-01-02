import { supabase } from '@/lib/supabase';
import type { Offer } from '@/planner/engine';

export type OfferRow = Offer & { source: 'family' | 'licence'; flyer_source_id: string | null };

const toOffer = (r: OfferRow): OfferRow => ({
  ...r,
  price: Number(r.price),
  normal_price: r.normal_price === null ? null : Number(r.normal_price),
});

/**
 * Tilbud, der gælder en dag mellem from og to. Både familiens egne og,
 * når der kommer licensdata, leverandørens. Rækkesikkerheden sørger for, at
 * man kun ser sin egen husstands tilbud.
 */
export async function fetchOffers(from: string, to: string): Promise<OfferRow[]> {
  const { data, error } = await supabase
    .from('offers')
    .select('id, source, store, product, price, normal_price, valid_from, valid_to, flyer_source_id')
    .gte('valid_to', from)
    .lte('valid_from', to)
    .order('valid_to')
    .limit(500);
  if (error) throw error;
  return (data as OfferRow[]).map(toOffer);
}

export async function addOffer(
  householdId: string,
  offer: { store: string; product: string; price: number; normal_price: number | null; valid_from: string; valid_to: string },
): Promise<void> {
  const { error } = await supabase.from('offers').insert({ household_id: householdId, ...offer });
  if (error) throw error;
}

export async function removeOffer(id: string): Promise<void> {
  const { error } = await supabase.from('offers').delete().eq('id', id);
  if (error) throw error;
}
