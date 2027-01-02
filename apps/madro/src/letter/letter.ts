/**
 * Ugebrevet: ugen der gik, regnet ud af planen, tomlerne og kvitteringerne.
 *
 * Filen må ikke importere andre filer, så testene kan køre direkte i Node.
 */

export type LetterRating = { day: string; person_id: string; dish_id: string; rating: number };
export type LetterLine = { amount: number; category: string; purchased_on: string | null };

/** Tomler op og ned pr. dag i ugen. */
export function thumbsByDay(rows: LetterRating[], from: string, to: string): Map<string, { up: string[]; down: string[] }> {
  const days = new Map<string, { up: string[]; down: string[] }>();
  for (const r of rows) {
    if (r.day < from || r.day > to) continue;
    const d = days.get(r.day) ?? { up: [], down: [] };
    (r.rating > 0 ? d.up : d.down).push(r.person_id);
    days.set(r.day, d);
  }
  return days;
}

/** Ugens favorit: den dag med flest tomler op og ingen ned. Null, hvis ingen gav tommel op. */
export function favoriteDay(thumbs: Map<string, { up: string[]; down: string[] }>): { day: string; up: string[] } | null {
  let best: { day: string; up: string[] } | null = null;
  for (const [day, t] of [...thumbs.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (t.up.length === 0 || t.down.length > 0) continue;
    if (!best || t.up.length > best.up.length) best = { day, up: t.up };
  }
  return best;
}

/** Kroner brugt på mad i dagene fra og med from til og med to. Det, der ikke er mad, tæller ikke. */
export function spentBetween(lines: LetterLine[], from: string, to: string): number {
  let sum = 0;
  for (const l of lines) {
    if (l.category === 'ikke_mad' || !l.purchased_on) continue;
    if (l.purchased_on >= from && l.purchased_on <= to) sum += l.amount;
  }
  return Math.round(sum);
}

/**
 * Familiens favoritter: retter, som flest har givet tommel op, og som ingen senest gav tommel ned.
 * Kun den seneste tommel pr. person og ret tæller.
 */
export function familyFavorites(rows: LetterRating[], limit = 3): { dishId: string; up: number }[] {
  const latest = new Map<string, LetterRating>();
  for (const r of rows) {
    const key = `${r.person_id}|${r.dish_id}`;
    const seen = latest.get(key);
    if (!seen || r.day > seen.day) latest.set(key, r);
  }
  const byDish = new Map<string, { up: number; down: number }>();
  for (const r of latest.values()) {
    const d = byDish.get(r.dish_id) ?? { up: 0, down: 0 };
    if (r.rating > 0) d.up++;
    else d.down++;
    byDish.set(r.dish_id, d);
  }
  return [...byDish.entries()]
    .filter(([, d]) => d.up > 0 && d.down === 0)
    .map(([dishId, d]) => ({ dishId, up: d.up }))
    .sort((a, b) => b.up - a.up || a.dishId.localeCompare(b.dishId))
    .slice(0, limit);
}
