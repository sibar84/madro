import { supabase } from '@/lib/supabase';

export type FlyerStatus = 'ok' | 'no_offers' | 'unreachable' | 'old_flyer' | 'failed';

export type FlyerSource = {
  id: string;
  store: string;
  url: string;
  last_read_at: string | null;
  last_status: FlyerStatus | null;
  last_count: number | null;
};

/** En avis læses igen, når den er over tre dage gammel. Kæderne skifter avis på forskellige ugedage. */
export const STALE_MS = 3 * 24 * 60 * 60 * 1000;

export function isStale(source: Pick<FlyerSource, 'last_read_at'>, now = Date.now()): boolean {
  return !source.last_read_at || now - new Date(source.last_read_at).getTime() > STALE_MS;
}

export async function fetchFlyerSources(householdId: string): Promise<FlyerSource[]> {
  const { data, error } = await supabase
    .from('flyer_sources')
    .select('id, store, url, last_read_at, last_status, last_count')
    .eq('household_id', householdId)
    .order('store');
  if (error) throw error;
  return data as FlyerSource[];
}

export async function addFlyerSource(householdId: string, store: string, url: string): Promise<void> {
  const { error } = await supabase.from('flyer_sources').insert({ household_id: householdId, store, url });
  if (error) throw error;
}

export async function removeFlyerSource(id: string): Promise<void> {
  const { error } = await supabase.from('flyer_sources').delete().eq('id', id);
  if (error) throw error;
}

export type ReadResult = { ok: true; count: number } | { ok: false; code: string };

/** Beder funktionen læse ugens avis fra kilden. Tilbuddene gemmes af funktionen. */
export async function readFlyer(householdId: string, sourceId: string): Promise<ReadResult> {
  const { data, error } = await supabase.functions.invoke('read-flyer', {
    body: { household_id: householdId, source_id: sourceId },
  });
  if (!error) return { ok: true, count: (data as { count: number }).count };
  const response = (error as { context?: Response }).context;
  const body = response?.json ? await response.json().catch(() => null) : null;
  // Uden et svar fra funktionen (fx intet net) er det en almindelig fejl. Den vises kun, når man selv har trykket.
  return { ok: false, code: typeof body?.error === 'string' ? body.error : 'failed' };
}

/** Når funktionen har sagt "ikke slået til", spørges der ikke igen, før appen startes forfra. */
let notEnabled = false;
const tried = new Set<string>();

/**
 * Læser de aviser, der er mere end tre dage gamle. Kaldes, når planen eller
 * tilbuddene åbnes, så familien ikke selv skal huske det. Hver kilde prøves
 * højst én gang, mens appen er åben. Giver antallet af nye tilbud.
 */
export async function refreshStaleFlyers(householdId: string): Promise<number> {
  if (notEnabled) return 0;
  const sources = (await fetchFlyerSources(householdId)).filter((s) => isStale(s) && !tried.has(s.id));
  let count = 0;
  for (const s of sources) {
    tried.add(s.id);
    const result = await readFlyer(householdId, s.id);
    if (result.ok) count += result.count;
    else if (result.code === 'not_enabled') {
      notEnabled = true;
      break;
    }
  }
  return count;
}

export function flyerStatusText(source: FlyerSource): string {
  if (!source.last_read_at) return 'Ikke læst endnu';
  const when = new Date(source.last_read_at).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'short' });
  switch (source.last_status) {
    case 'ok':
      return `${source.last_count ?? 0} tilbud, læst ${when}`;
    case 'old_flyer':
      return `Avisen var udløbet, tjekket ${when}. Linket viser måske sidste uges avis.`;
    case 'no_offers':
      return `Ingen tilbud fundet ${when}. Tjek, at linket går til avisen.`;
    case 'unreachable':
      return `Siden kunne ikke åbnes ${when}. Tjek linket.`;
    default:
      return `Avisen kunne ikke læses ${when}. Madro prøver igen senere.`;
  }
}

export function readErrorText(code: string): string {
  switch (code) {
    case 'not_enabled':
      return 'Madro læser kun aviser for testfamilien, indtil der er styr på rettighederne. Tast tilbud ind selv imens.';
    case 'page_unreachable':
      return 'Madro kunne ikke åbne avisen. Tjek linket.';
    case 'old_flyer':
      return 'Avisen på linket er udløbet. Den nye kommer måske først senere i dag.';
    case 'no_offers':
      return 'Madro fandt ingen tilbud. Tjek, at linket går til selve avisen.';
    case 'forbidden':
      return 'Kun voksne kan hente tilbud.';
    case 'read_failed':
    case 'save_failed':
      return 'Avisen kunne ikke læses lige nu. Prøv igen om lidt.';
    default:
      return 'Avisen kunne ikke læses lige nu. Prøv igen om lidt.';
  }
}
