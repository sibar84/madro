import type { OfferMatch, PantryFood, Person, ReasonCode } from '@/planner/engine';

export const ALLERGENS = [
  ['jordnoedder', 'Jordnødder'],
  ['noedder', 'Nødder'],
  ['maelk', 'Mælk'],
  ['aeg', 'Æg'],
  ['gluten', 'Gluten'],
  ['fisk', 'Fisk'],
  ['skaldyr', 'Skaldyr'],
  ['soja', 'Soja'],
  ['sesam', 'Sesam'],
  ['selleri', 'Selleri'],
  ['sennep', 'Sennep'],
  ['sulfit', 'Sulfit'],
  ['lupin', 'Lupin'],
  ['bloeddyr', 'Bløddyr'],
] as const;

/** Det man oftest ikke kan lide. Ordene matcher rettens proteiner og ingredienser. */
export const DISLIKES = ['laks', 'fisk', 'skaldyr', 'svin', 'okse', 'lam', 'chili', 'champignon', 'oliven'] as const;

export const WEEKDAYS = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'] as const;
export const WEEKDAYS_SHORT = ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø'] as const;

export function names(people: Person[]): string {
  const list = people.map((p) => p.display_name);
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} og ${list[list.length - 1]}`;
}

/** "Hakket oksekød 8-12 %" bliver "Hakket oksekød". */
function productName(product: string): string {
  return product.replace(/\s*[0-9].*$/, '').trim() || product;
}

/**
 * Begrundelsen som en kort sætning. eaters er dem, der spiser med den dag.
 * deal er det bedste tilbud, der passer til retten, hvis der er et.
 */
/**
 * Den ene grund, der er værd at nævne. Grunde, som gælder for næsten alle dage
 * (sæson, afveksling, børnevenlig, hensyn, som allergilinjen allerede viser),
 * nævnes ikke. Rækkefølgen er det, familien helst vil vide først.
 */
const REASON_ORDER: ReasonCode[] = [
  'rester',
  'ingen_ret',
  'ingen_hjemme',
  'oenske',
  'brug_foerst',
  'tilbud',
  'billig',
  'travl_dag',
  'kunne_lide',
  'boernefavorit',
  'weekend_tid',
];

export function mainReason(codes: ReasonCode[]): ReasonCode | null {
  return REASON_ORDER.find((code) => codes.includes(code)) ?? null;
}

export function reasonText(
  code: ReasonCode,
  eaters: Person[],
  deal?: OfferMatch,
  used?: PantryFood[],
  wishers?: Person[],
): string {
  switch (code) {
    case 'tilbud':
      return deal ? `${productName(deal.offer.product)} er på tilbud i ${deal.offer.store}` : 'Bruger en vare på tilbud';
    case 'travl_dag':
      return 'Hurtig ret, fordi I har travlt';
    case 'hensyn':
      return `Tager hensyn til ${names(eaters.filter((p) => p.allergies.length > 0 || p.dislikes.length > 0))}`;
    case 'weekend_tid':
      return 'Der er tid til en længere ret';
    case 'boernefavorit':
      return 'Børnenes favorit';
    case 'boernevenlig':
      return 'Børnevenlig';
    case 'saeson':
      return 'Passer til årstiden';
    case 'ny_protein':
      return 'Afveksling fra i går';
    case 'billig':
      return 'Billigere ret, så ugen holder budgettet';
    case 'ingen_hjemme':
      return 'Ingen aftensmad hjemme';
    case 'ingen_ret':
      return 'Ingen ret passer til alle hensyn';
    case 'kunne_lide':
      return 'I kunne lide den sidst';
    case 'oenske':
      return wishers && wishers.length > 0 ? `${names(wishers)} ønskede den` : 'Nogen ønskede den';
    case 'rester':
      return 'Rester fra i går';
    case 'brug_foerst':
      return used && used.length > 0 ? `Bruger ${used.map((u) => u.name.toLowerCase()).join(' og ')}, som skal spises` : 'Bruger noget, der skal spises';
  }
}
