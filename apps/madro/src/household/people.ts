/**
 * Korte tekster om personerne i husstanden og om tommel op og ned.
 *
 * Filen importerer kun tekster, så testene kan køre direkte i Node.
 */
import type { Person, Rating } from '../planner/engine.ts';
import { ALLERGENS, WEEKDAYS } from '../planner/texts.ts';

const allergenLabel = new Map<string, string>(ALLERGENS);

function list(words: string[]): string {
  return words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} og ${words[words.length - 1]}`;
}

/** "nødder og mælk" ud fra allergenkoderne. */
export function allergyText(codes: string[]): string {
  return list(codes.map((c) => (allergenLabel.get(c) ?? c).toLowerCase()));
}

/** "mandag og tirsdag" ud fra ugedagene (1 = mandag). */
export function daysText(days: number[]): string {
  return list([...days].sort((a, b) => a - b).map((d) => WEEKDAYS[d - 1]?.toLowerCase() ?? String(d)));
}

/**
 * Personen i én linje til listen over husstanden, så man kan se det vigtigste
 * uden at trykke: "Tåler ikke nødder · Ikke laks · Ikke med mandag".
 */
export function personSummary(person: Pick<Person, 'allergies' | 'dislikes' | 'away_days'>): string {
  const parts: string[] = [];
  if (person.allergies.length > 0) parts.push(`Tåler ikke ${allergyText(person.allergies)}`);
  if (person.dislikes.length > 0) parts.push(`Ikke ${list(person.dislikes)}`);
  if (person.away_days.length === 7) parts.push('Spiser ikke med');
  else if (person.away_days.length > 0) parts.push(`Ikke med ${daysText(person.away_days)}`);
  return parts.length > 0 ? parts.join(' · ') : 'Ingen hensyn';
}

/** Alderen ud fra fødselsåret, fx "5 år", eller tom tekst. */
export function ageText(birthYear: number | null, year: number): string {
  if (!birthYear || birthYear > year) return '';
  const age = year - birthYear;
  return age === 0 ? 'Under 1 år' : `${age} år`;
}

/** Ord uden accenter og store bogstaver, så "nod" finder "Nødder". */
function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/å/g, 'a')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** De allergener, der passer til søgningen, og som personen ikke allerede har. */
export function searchAllergens(query: string, selected: string[]): (typeof ALLERGENS)[number][] {
  const q = fold(query.trim());
  return ALLERGENS.filter(([code, label]) => !selected.includes(code) && (!q || fold(label).includes(q)));
}

/** Retter, hvis navn passer til søgningen. Navne, der starter med ordet, kommer først. */
export function searchDishes<T extends { name: string }>(dishes: T[], query: string, limit = 20): T[] {
  const q = fold(query.trim());
  if (!q) return [];
  const hits = dishes.filter((d) => fold(d.name).includes(q));
  const starts = (d: T) => (fold(d.name).startsWith(q) || fold(d.name).includes(` ${q}`) ? 0 : 1);
  return hits.sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name, 'da')).slice(0, limit);
}

/**
 * Hvilken aftensmad familien skal give tommel for: i aften, når det er en time
 * efter spisetid, ellers i går.
 */
export function ratingDay(today: string, hour: number, dinnerTime: string): string {
  const dinnerHour = Number(dinnerTime.slice(0, 2));
  if (hour >= dinnerHour + 1) return today;
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export type RatingRow = { day: string; person_id: string; dish_id: string; rating: number };

/** Den seneste tommel pr. person og ret. Rækkerne kan komme i vilkårlig orden. */
export function latestRatings(rows: RatingRow[]): Rating[] {
  const latest = new Map<string, RatingRow>();
  for (const row of rows) {
    const key = `${row.person_id}|${row.dish_id}`;
    const seen = latest.get(key);
    if (!seen || row.day > seen.day) latest.set(key, row);
  }
  return [...latest.values()].map((r) => ({ dishId: r.dish_id, personId: r.person_id, rating: r.rating > 0 ? 1 : -1 }));
}
