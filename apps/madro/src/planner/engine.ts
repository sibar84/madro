/**
 * Regelmotoren, der laver ugens aftensmadsplan.
 *
 * Planen laves af faste regler, ikke af en sprogmodel, så den kan testes og
 * forklares. Hver valgt ret får begrundelseskoder, som appen oversætter til tekst.
 * Samme input og samme seed giver altid samme plan.
 *
 * Filen må ikke importere andre filer, så testene kan køre direkte i Node.
 */

export type Effort = 'hurtig' | 'mellem' | 'lang';

export type Dish = {
  id: string;
  name: string;
  main_protein: string;
  protein_tags: string[];
  ingredients: string[];
  allergens: string[];
  kid_friendly: 'ja' | 'delvist';
  kid_favorite: boolean;
  effort: Effort;
  months: number[];
};

export type Person = {
  id: string;
  display_name: string;
  birth_year: number | null;
  allergies: string[];
  dislikes: string[];
  /** Ugedage (1 = mandag) hvor personen ikke spiser med. */
  away_days: number[];
};

export type ReasonCode =
  | 'travl_dag'
  | 'hensyn'
  | 'weekend_tid'
  | 'boernefavorit'
  | 'boernevenlig'
  | 'saeson'
  | 'ny_protein'
  | 'tilbud'
  | 'billig'
  | 'ingen_hjemme'
  | 'ingen_ret'
  | 'kunne_lide'
  | 'brug_foerst'
  | 'oenske'
  | 'rester';

export type PlannedDay = {
  /** YYYY-MM-DD */
  date: string;
  /** 1 = mandag, 7 = søndag */
  weekday: number;
  dishId: string | null;
  reasons: ReasonCode[];
  /** Id'er på dem, der spiser med. */
  eaters: string[];
};

export type PlanInput = {
  /** Mandagen i ugen, YYYY-MM-DD. */
  weekStart: string;
  dishes: Dish[];
  persons: Person[];
  /** Ugedage med travlhed, fx fodbold eller sene vagter. */
  busyDays: number[];
  /** Retter spist de seneste uger. De kommer kun igen, hvis der ikke er andet. */
  recentDishIds?: string[];
  /**
   * Kroner til ugens aftensmad. Planen holder sig under beløbet, hvis retterne
   * tillader det. Uden beløb ser planen ikke på pris.
   */
  weeklyBudget?: number | null;
  /** Tilbud i ugen, fra familien selv eller senere fra en leverandør. */
  offers?: Offer[];
  /** Familiens tommel op og ned. Styrer, hvilke retter der kommer igen. */
  ratings?: Rating[];
  /** Det, familien har i køleskabet og skabet. Varer, der snart skal bruges, trækker retter til sig. */
  pantry?: PantryFood[];
  /** Familiens ønsker til ugen. En ønsket ret kommer med, hvis den passer til dem, der spiser med. */
  wishes?: Wish[];
  seed?: string;
};

/** En persons ønske om en ret i ugen. */
export type Wish = { dishId: string; personId: string };

/** Et ønske fra en ved bordet vejer mere end et tilbud, men aldrig mere end en allergi. */
const WISH = 12;

/** En vare i huset. Uden dato tæller den ikke som noget, der skal bruges først. */
export type PantryFood = { name: string; expires_on: string | null; place?: string };

/** Så mange dage før udløb tæller en vare som "brug først". */
const USE_FIRST_DAYS = 3;
const USE_FIRST = 5;

/** Én persons tommel op (1) eller ned (-1) for en ret, den seneste gang de fik den. */
export type Rating = { dishId: string; personId: string; rating: 1 | -1 };

/** Et tilbud, som planen kan bruge. Samme form, uanset hvor tilbuddet kommer fra. */
export type Offer = {
  id: string;
  store: string;
  /** Varen som på skiltet, fx "Hakket oksekød 8-12 %". */
  product: string;
  price: number;
  normal_price: number | null;
  /** YYYY-MM-DD, begge dage med. */
  valid_from: string;
  valid_to: string;
};

/** Rabatten, når normalprisen ikke er kendt. */
const TYPICAL_DISCOUNT = 0.25;
/** Hvor stor en del af rettens pris varen udgør: hovedvaren (første ingrediens) eller en anden ingrediens. */
const MAIN_SHARE = 0.6;
const SIDE_SHARE = 0.15;
/** Tilbud kan højst gøre en ret så meget billigere. */
const MAX_OFFER_SAVING = 0.4;

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[0-9]+([,.-][0-9]+)*\s*(%|g|kg|ml|cl|l|stk\.?)?/g, ' ')
    .split(/[^a-zæøåé]+/)
    .filter((w) => w.length >= 3);

/** Rettens ingredienser hver for sig. "ris eller kartofler" og "fløde/sauce" bliver to. */
function ingredientParts(dish: Dish): { text: string; main: boolean }[] {
  return dish.ingredients.flatMap((raw, i) =>
    raw
      .split(/\/| eller |,/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text) => ({ text, main: i === 0 })),
  );
}

/**
 * Passer tilbuddet til ingrediensen? Hvert ord i ingrediensen skal stå i et ord
 * på skiltet. "Hakket kød" passer til "Hakket oksekød 8-12 %", og "Kylling" til "Kyllingebryst 900 g".
 */
function offerFits(product: string, ingredient: string): boolean {
  const need = words(ingredient);
  const have = words(product);
  return need.length > 0 && need.every((w) => have.some((h) => h.includes(w)));
}

export type OfferMatch = {
  offer: Offer;
  ingredient: string;
  main: boolean;
  saving: number;
};

/** Tilbud, der gælder på dagen og passer til retten. Hovedvaren først, så den største besparelse. */
export function offersFor(dish: Dish, offers: Offer[], date: string): OfferMatch[] {
  const matches: OfferMatch[] = [];
  for (const offer of offers) {
    if (date < offer.valid_from || date > offer.valid_to) continue;
    const part = ingredientParts(dish).find((p) => offerFits(offer.product, p.text));
    if (!part) continue;
    const discount =
      offer.normal_price && offer.normal_price > offer.price ? 1 - offer.price / offer.normal_price : TYPICAL_DISCOUNT;
    matches.push({
      offer,
      ingredient: part.text,
      main: part.main,
      saving: discount * (part.main ? MAIN_SHARE : SIDE_SHARE),
    });
  }
  return matches.sort((a, b) => Number(b.main) - Number(a.main) || b.saving - a.saving);
}

const dayNo = (date: string) => Math.round(Date.parse(`${date}T12:00:00Z`) / 86_400_000);

/**
 * Varer fra huset, som retten bruger, og som skal spises senest på dagen eller få dage efter.
 * Frost tæller ikke: den holder. En vare, der er udløbet før dagen, tæller heller ikke.
 */
export function pantryFor(dish: Dish, pantry: PantryFood[], date: string): PantryFood[] {
  const parts = ingredientParts(dish);
  return pantry
    .filter((item) => {
      if (!item.expires_on || item.place === 'fryser') return false;
      const left = dayNo(item.expires_on) - dayNo(date);
      return left >= 0 && left <= USE_FIRST_DAYS && parts.some((p) => offerFits(item.name, p.text));
    })
    .sort((a, b) => a.expires_on!.localeCompare(b.expires_on!));
}

/** Hvor stor en del af rettens pris tilbuddene sparer. Én besparelse pr. ingrediens. */
function offerSaving(dish: Dish, offers: Offer[], date: string): number {
  const best = new Map<string, number>();
  for (const m of offersFor(dish, offers, date))
    best.set(m.ingredient, Math.max(best.get(m.ingredient) ?? 0, m.saving));
  return Math.min(
    MAX_OFFER_SAVING,
    [...best.values()].reduce((a, b) => a + b, 0),
  );
}

/**
 * Anslået pris i kroner for én voksenportion aftensmad med tilbehør, efter
 * rettens protein. Kataloget har ingen mængder eller priser endnu, så det er et
 * groft skøn (dagligvarepriser 2026). Det skal afløses af priser fra familiens
 * egne kvitteringer og ugens tilbud.
 */
export const PORTION_PRICE: Record<string, number> = {
  aeg: 16,
  andet: 20,
  hakket: 26,
  svin: 28,
  kylling: 30,
  fisk: 32,
  laks: 42,
  skaldyr: 42,
  okse: 45,
  lam: 50,
  and: 50,
};

/** Børn til og med denne alder tæller som små, når retterne vurderes. */
const SMALL_CHILD_AGE = 6;

/** Ord, der dækker flere proteiner. "fisk" betyder også laks. */
const DISLIKE_ALIASES: Record<string, string[]> = {
  fisk: ['fisk', 'laks'],
};

const MAX_REASONS = 3;

/** Point pr. tommel fra en, der spiser med. En tommel ned vejer mere end en op. */
const THUMB_UP = 2;
const THUMB_DOWN = -6;

/** Hvor meget en person spiser i forhold til en voksen. Uden fødselsår regnes med en voksen. */
export function portionWeight(person: Person, year: number): number {
  if (person.birth_year === null) return 1;
  const age = year - person.birth_year;
  if (age <= 3) return 0.3;
  if (age <= 12) return 0.6;
  return 1;
}

/**
 * Prisen pr. voksenportion. En ret med flere proteiner regnes efter det billigste.
 * Hakket kød og kødboller er billigere end hele stykker, også når retten kun er
 * mærket med dyret, fx lasagne med hakket oksekød.
 */
export function portionPrice(dish: Dish): number {
  const minced = /hakket|kødbolle|fars/.test(dish.ingredients.join(' ').toLowerCase());
  const tags = minced ? [...dish.protein_tags, 'hakket'] : dish.protein_tags;
  const prices = tags.map((tag) => PORTION_PRICE[tag]).filter((p): p is number => p !== undefined);
  return prices.length > 0 ? Math.min(...prices) : PORTION_PRICE.andet;
}

/** Anslået pris i hele kroner for retten til dem, der spiser med, på datoen og med dagens tilbud. */
export function estimateCost(dish: Dish, eaters: Person[], date: string, offers: Offer[] = []): number {
  const year = Number(date.slice(0, 4));
  const portions = eaters.reduce((sum, p) => sum + portionWeight(p, year), 0);
  return Math.round(portionPrice(dish) * (1 - offerSaving(dish, offers, date)) * portions);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Mandagen i den uge, datoen ligger i. */
export function mondayOf(date: string): string {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
  return addDays(date, 1 - weekday);
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Et tal mellem 0 og 1, der kun afhænger af teksten. */
function noise(text: string): number {
  let t = hash(text) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function dishText(dish: Dish): string {
  return [dish.name, dish.main_protein, ...dish.ingredients].join(' ').toLowerCase();
}

export function dislikes(person: Person, dish: Dish): boolean {
  const text = dishText(dish);
  return person.dislikes.some((raw) => {
    const word = raw.trim().toLowerCase();
    if (!word) return false;
    const tags = DISLIKE_ALIASES[word] ?? [word];
    return tags.some((tag) => dish.protein_tags.includes(tag)) || text.includes(word);
  });
}

export function cannotEat(person: Person, dish: Dish): boolean {
  return person.allergies.some((a) => dish.allergens.includes(a));
}

function primaryProtein(dish: Dish): string {
  return dish.protein_tags[0] ?? 'andet';
}

type DayContext = {
  date: string;
  weekday: number;
  month: number;
  busy: boolean;
  eaters: Person[];
  smallChildren: boolean;
  previous: (Dish | undefined)[];
  /** Næste dags ret, når en enkelt dag byttes. */
  next: Dish | undefined;
  usedProteins: Map<string, number>;
  /** Dagens andel af ugebudgettet i kroner. Null uden budget. */
  target: number | null;
  offers: Offer[];
  ratings: RatingIndex;
  pantry: PantryFood[];
  /** Ret -> dem, der har ønsket den. */
  wishes: Map<string, string[]>;
};

/** Dem ved bordet i dag, der har ønsket retten. */
function wishersOf(dish: Dish, ctx: DayContext): Person[] {
  const ids = ctx.wishes.get(dish.id);
  return ids ? ctx.eaters.filter((p) => ids.includes(p.id)) : [];
}

type RatingIndex = Map<string, Map<string, 1 | -1>>;

function indexRatings(ratings: Rating[] = []): RatingIndex {
  const index: RatingIndex = new Map();
  for (const r of ratings) {
    if (!index.has(r.dishId)) index.set(r.dishId, new Map());
    index.get(r.dishId)!.set(r.personId, r.rating);
  }
  return index;
}

/** Summen af tomlerne for retten fra dem, der spiser med i dag. */
function thumbs(dish: Dish, ctx: DayContext): { up: number; down: number } {
  const byPerson = ctx.ratings.get(dish.id);
  let up = 0;
  let down = 0;
  if (!byPerson) return { up, down };
  for (const p of ctx.eaters) {
    const r = byPerson.get(p.id);
    if (r === 1) up++;
    if (r === -1) down++;
  }
  return { up, down };
}

function score(dish: Dish, ctx: DayContext, recent: Set<string>, seed: string): number {
  let s = 0;
  const weekend = ctx.weekday >= 6;
  const friday = ctx.weekday === 5;

  if (ctx.busy) s += { hurtig: 6, mellem: 0, lang: -20 }[dish.effort];
  else if (weekend) s += { hurtig: 0, mellem: 1, lang: 3 }[dish.effort];
  else if (friday) s += { hurtig: 1, mellem: 1, lang: 0 }[dish.effort];
  else s += { hurtig: 1, mellem: 1, lang: -12 }[dish.effort];

  if (ctx.smallChildren) {
    if (dish.kid_friendly === 'delvist') s -= 4;
    if (dish.kid_favorite) s += 2;
  }

  const protein = primaryProtein(dish);
  if (ctx.previous[0] && primaryProtein(ctx.previous[0]) === protein) s -= 8;
  if (ctx.previous[1] && primaryProtein(ctx.previous[1]) === protein) s -= 2;
  if (ctx.next && primaryProtein(ctx.next) === protein) s -= 8;
  s -= 3 * Math.max(0, (ctx.usedProteins.get(protein) ?? 0) - 1);

  if (recent.has(dish.id) && !ctx.wishes.has(dish.id)) s -= 6;

  // En ret over dagens andel af budgettet trækker ned. Lige meget hvor meget under, så billigst ikke altid vinder.
  if (ctx.target !== null) {
    const cost = estimateCost(dish, ctx.eaters, ctx.date, ctx.offers);
    s -= Math.min(12, 10 * Math.max(0, cost / Math.max(ctx.target, 1) - 1));
  }
  if (dish.months.length < 12) s += 1;

  // Tilbud på hovedvaren tæller mere end tilbud på tilbehøret.
  const deal = offersFor(dish, ctx.offers, ctx.date)[0];
  if (deal) s += deal.main ? 3 : 1;

  const th = thumbs(dish, ctx);
  s += THUMB_UP * th.up + THUMB_DOWN * th.down;

  s += WISH * wishersOf(dish, ctx).length;

  // Det, der skal bruges snart, trækker mest den første dag, det kan nås.
  const first = pantryFor(dish, ctx.pantry, ctx.date)[0];
  if (first) s += USE_FIRST + Math.max(0, USE_FIRST_DAYS - (dayNo(first.expires_on!) - dayNo(ctx.date)));

  return s + 3 * noise(`${seed}|${ctx.date}|${dish.id}`);
}

function reasonsFor(dish: Dish, ctx: DayContext, filtered: boolean): ReasonCode[] {
  const reasons: ReasonCode[] = [];
  if (wishersOf(dish, ctx).length > 0) reasons.push('oenske');
  if (pantryFor(dish, ctx.pantry, ctx.date).length > 0) reasons.push('brug_foerst');
  if (offersFor(dish, ctx.offers, ctx.date).length > 0) reasons.push('tilbud');
  if (ctx.busy && dish.effort === 'hurtig') reasons.push('travl_dag');
  if (filtered) reasons.push('hensyn');
  const th = thumbs(dish, ctx);
  if (th.up > 0 && th.down === 0) reasons.push('kunne_lide');
  if (ctx.weekday >= 5 && dish.effort === 'lang') reasons.push('weekend_tid');
  if (ctx.smallChildren && dish.kid_favorite) reasons.push('boernefavorit');
  if (dish.months.length < 12) reasons.push('saeson');
  // Afveksling og børnevenlighed gælder næsten hver dag, så de nævnes kun, når intet andet er sagt.
  if (reasons.length === 0 && ctx.previous[0] && primaryProtein(ctx.previous[0]) !== primaryProtein(dish)) {
    reasons.push('ny_protein');
  }
  if (reasons.length === 0 && ctx.smallChildren && dish.kid_friendly === 'ja') reasons.push('boernevenlig');
  return reasons.slice(0, MAX_REASONS);
}

function eatersOn(persons: Person[], weekday: number): Person[] {
  return persons.filter((p) => !p.away_days.includes(weekday));
}

function hasSmallChildren(eaters: Person[], year: number): boolean {
  return eaters.some((p) => p.birth_year !== null && year - p.birth_year <= SMALL_CHILD_AGE);
}

/** Retterne til én dag, bedste først, og om den bedste blev fravalgt af hensyn. */
function rank(
  input: PlanInput,
  ctx: DayContext,
  exclude: Set<string>,
  seed: string,
  maxCost = Infinity,
): { allowed: Dish[]; topFiltered: boolean } {
  const recent = new Set(input.recentDishIds ?? []);
  const candidates = input.dishes
    .filter((d) => (d.months.includes(ctx.month) || ctx.wishes.has(d.id)) && !exclude.has(d.id) && !(ctx.busy && d.effort === 'lang'))
    .filter((d) => maxCost === Infinity || estimateCost(d, ctx.eaters, ctx.date, ctx.offers) <= maxCost)
    .map((dish) => ({ dish, score: score(dish, ctx, recent, seed) }))
    .sort((a, b) => b.score - a.score);
  const allowed = candidates
    .filter(({ dish }) => !ctx.eaters.some((p) => cannotEat(p, dish) || dislikes(p, dish)))
    .map((c) => c.dish);
  // "hensyn" gives kun, når den ret, der ellers ville være valgt, blev fravalgt af hensyn.
  return {
    allowed,
    topFiltered: allowed.length > 0 && allowed[0] !== candidates[0].dish,
  };
}

/** Vælger den bedste ret til én dag. Returnerer null, hvis ingen ret passer. */
function pickDish(
  input: PlanInput,
  ctx: DayContext,
  exclude: Set<string>,
  seed: string,
  maxCost = Infinity,
): { dish: Dish; filtered: boolean } | null {
  const { allowed, topFiltered } = rank(input, ctx, exclude, seed, maxCost);
  return allowed[0] ? { dish: allowed[0], filtered: topFiltered } : null;
}

function portionsOn(input: PlanInput, offset: number): number {
  const date = addDays(input.weekStart, offset);
  const year = Number(date.slice(0, 4));
  return eatersOn(input.persons, offset + 1).reduce((sum, p) => sum + portionWeight(p, year), 0);
}

/** Dagens andel af ugebudgettet, fordelt efter hvor mange der spiser med. */
function targetFor(input: PlanInput, offset: number): number | null {
  if (input.weeklyBudget === null || input.weeklyBudget === undefined) return null;
  let total = 0;
  for (let i = 0; i < 7; i++) total += portionsOn(input, i);
  return total > 0 ? (input.weeklyBudget * portionsOn(input, offset)) / total : null;
}

function indexWishes(wishes: Wish[] = []): Map<string, string[]> {
  const index = new Map<string, string[]>();
  for (const w of wishes) index.set(w.dishId, [...(index.get(w.dishId) ?? []), w.personId]);
  return index;
}

function contextFor(input: PlanInput, offset: number, chosen: (Dish | undefined)[]): DayContext {
  const date = addDays(input.weekStart, offset);
  const weekday = offset + 1;
  const eaters = eatersOn(input.persons, weekday);
  const usedProteins = new Map<string, number>();
  for (const d of chosen) {
    if (d) usedProteins.set(primaryProtein(d), (usedProteins.get(primaryProtein(d)) ?? 0) + 1);
  }
  return {
    date,
    weekday,
    month: Number(date.slice(5, 7)),
    busy: input.busyDays.includes(weekday),
    eaters,
    smallChildren: hasSmallChildren(eaters, Number(date.slice(0, 4))),
    previous: [chosen[offset - 1], chosen[offset - 2]],
    next: chosen[offset + 1],
    usedProteins,
    target: targetFor(input, offset),
    offers: input.offers ?? [],
    ratings: indexRatings(input.ratings),
    // En vare, som en anden dag i ugen allerede bruger, er spist.
    wishes: indexWishes(input.wishes),
    pantry: (input.pantry ?? []).filter(
      (item) =>
        !chosen.some(
          (d, i) => d && i !== offset && pantryFor(d, [item], addDays(input.weekStart, i)).length > 0,
        ),
    ),
  };
}

/** Anslået pris pr. dag og for hele ugen. Dage uden ret koster 0. */
export function planCost(input: PlanInput, plan: PlannedDay[]): { days: number[]; total: number } {
  const byId = new Map(input.dishes.map((d) => [d.id, d]));
  const personsById = new Map(input.persons.map((p) => [p.id, p]));
  const days = plan.map((day) => {
    const dish = day.dishId ? byId.get(day.dishId) : undefined;
    if (!dish) return 0;
    const eaters = day.eaters.map((id) => personsById.get(id)).filter((p): p is Person => !!p);
    return estimateCost(dish, eaters, day.date, input.offers);
  });
  return { days, total: days.reduce((a, b) => a + b, 0) };
}

/** Sætter "billig" ind efter "tilbud", som altid står først, når begge gælder. */
function withBillig(reasons: ReasonCode[]): ReasonCode[] {
  const rest = reasons.filter((r) => r !== 'billig' && r !== 'tilbud');
  const head: ReasonCode[] = reasons.includes('tilbud') ? ['tilbud', 'billig'] : ['billig'];
  return [...head, ...rest].slice(0, MAX_REASONS);
}

/**
 * Begrundelserne for valget. Har budgettet ændret valget til en billigere ret,
 * står det først, så familien kan se, hvorfor favoritten ikke kom med.
 */
function reasonsWithBudget(
  input: PlanInput,
  ctx: DayContext,
  exclude: Set<string>,
  seed: string,
  pick: { dish: Dish; filtered: boolean },
): ReasonCode[] {
  const reasons = reasonsFor(pick.dish, ctx, pick.filtered);
  if (ctx.target === null) return reasons;
  const free = pickDish(input, { ...ctx, target: null }, exclude, seed);
  if (!free || free.dish.id === pick.dish.id) return reasons;
  const cost = (d: Dish) => estimateCost(d, ctx.eaters, ctx.date, ctx.offers);
  if (cost(pick.dish) >= cost(free.dish)) return reasons;
  return withBillig(reasons);
}

/** Højst så mange gange prøver planen at bytte en dyr ret ud. */
const MAX_BUDGET_SWAPS = 14;

/**
 * Hvis planen koster mere end budgettet, byttes den dyreste dag til den bedste
 * ret, der er billigere. Gentages til planen holder, eller der ikke er flere
 * billigere retter. De andre regler (hensyn, travle dage, afveksling) gælder stadig.
 */
function fitBudget(input: PlanInput, plan: PlannedDay[], seed: string): PlannedDay[] {
  if (input.weeklyBudget === null || input.weeklyBudget === undefined) return plan;
  const byId = new Map(input.dishes.map((d) => [d.id, d]));
  let days = plan;
  // Dage, hvor der ikke findes en billigere ret, prøves ikke igen.
  const stuck = new Set<number>();

  for (let round = 0; round < MAX_BUDGET_SWAPS; round++) {
    const cost = planCost(input, days);
    if (cost.total <= input.weeklyBudget) break;
    const order = cost.days
      .map((c, i) => ({ c, i }))
      .filter(({ c, i }) => c > 0 && !stuck.has(i))
      .sort((a, b) => b.c - a.c || a.i - b.i);
    if (order.length === 0) break;
    const { c: current, i: offset } = order[0];

    const chosen = days.map((d) => (d.dishId ? byId.get(d.dishId) : undefined));
    const ctx = contextFor(input, offset, chosen);
    const exclude = new Set(days.map((d) => d.dishId).filter((id): id is string => !!id));
    // Mindst 1 kr. billigere, ellers flytter byttet ikke noget.
    const pick = pickDish(input, ctx, exclude, seed, current - 1);
    if (!pick) {
      stuck.add(offset);
      continue;
    }
    const reasons = withBillig(reasonsFor(pick.dish, ctx, pick.filtered));
    days = days.map((day, i) => (i === offset ? { ...day, dishId: pick.dish.id, reasons } : day));
  }
  return days;
}

export function planWeek(input: PlanInput): PlannedDay[] {
  const seed = input.seed ?? input.weekStart;
  const chosen: (Dish | undefined)[] = [];
  const days: PlannedDay[] = [];

  for (let offset = 0; offset < 7; offset++) {
    const ctx = contextFor(input, offset, chosen);
    const eaters = ctx.eaters.map((p) => p.id);
    if (eaters.length === 0) {
      chosen.push(undefined);
      days.push({
        date: ctx.date,
        weekday: ctx.weekday,
        dishId: null,
        reasons: ['ingen_hjemme'],
        eaters,
      });
      continue;
    }
    const used = new Set(chosen.filter((d): d is Dish => !!d).map((d) => d.id));
    const pick = pickDish(input, ctx, used, seed);
    chosen.push(pick?.dish);
    days.push({
      date: ctx.date,
      weekday: ctx.weekday,
      dishId: pick?.dish.id ?? null,
      reasons: pick ? reasonsWithBudget(input, ctx, used, seed, pick) : ['ingen_ret'],
      eaters,
    });
  }
  return fitBudget(input, days, `${seed}|budget`);
}

/**
 * Bytter retten på én dag. De andre dage står, og den nye ret er hverken
 * dagens gamle ret eller en ret, der allerede er i ugen. attempt gør, at
 * flere byt i træk giver forskellige forslag. Med budget vælges helst en ret,
 * der holder ugen inden for budgettet.
 */
export function swapDay(input: PlanInput, plan: PlannedDay[], date: string, attempt = 1): PlannedDay[] {
  const offset = plan.findIndex((d) => d.date === date);
  if (offset < 0) return plan;
  const byId = new Map(input.dishes.map((d) => [d.id, d]));
  const chosen = plan.map((d) => (d.dishId ? byId.get(d.dishId) : undefined));
  const ctx = contextFor(input, offset, chosen);
  if (ctx.eaters.length === 0) return plan;

  const exclude = new Set(plan.map((d) => d.dishId).filter((id): id is string => !!id));
  const seed = `${input.seed ?? input.weekStart}|byt|${attempt}`;
  let pick: ReturnType<typeof pickDish> = null;
  if (input.weeklyBudget !== null && input.weeklyBudget !== undefined) {
    const cost = planCost(input, plan);
    pick = pickDish(input, ctx, exclude, seed, input.weeklyBudget - (cost.total - cost.days[offset]));
  }
  // Findes der ingen ret inden for budgettet, vælges den bedste ret alligevel. Appen viser, at ugen er over.
  pick ??= pickDish(input, ctx, exclude, seed);
  if (!pick) return plan;
  const { dish } = pick;

  return plan.map((day, i) =>
    i === offset
      ? {
          ...day,
          dishId: dish.id,
          reasons: reasonsWithBudget(input, ctx, exclude, seed, pick),
          eaters: ctx.eaters.map((p) => p.id),
        }
      : day,
  );
}

export type SwapOption = { dishId: string; reasons: ReasonCode[] };

function dayContext(input: PlanInput, plan: PlannedDay[], offset: number): DayContext {
  const byId = new Map(input.dishes.map((d) => [d.id, d]));
  const chosen = plan.map((d) => (d.dishId ? byId.get(d.dishId) : undefined));
  return contextFor(input, offset, chosen);
}

/**
 * Forslag til en anden ret på én dag, bedste først. Ingen af dem er i ugen i
 * forvejen, og ingen indeholder noget, en ved bordet ikke tåler eller ikke kan lide.
 * round giver en ny runde forslag, når familien vil se andre. Med budget kommer
 * retter, der holder ugen inden for budgettet, først.
 */
export function swapOptions(input: PlanInput, plan: PlannedDay[], date: string, count = 3, round = 0): SwapOption[] {
  const offset = plan.findIndex((d) => d.date === date);
  if (offset < 0) return [];
  const ctx = dayContext(input, plan, offset);
  if (ctx.eaters.length === 0) return [];
  const exclude = new Set(plan.map((d) => d.dishId).filter((id): id is string => !!id));
  const seed = `${input.seed ?? input.weekStart}|byt|${round}`;
  let list = rank(input, ctx, exclude, seed).allowed;
  if (input.weeklyBudget !== null && input.weeklyBudget !== undefined) {
    const cost = planCost(input, plan);
    const room = input.weeklyBudget - (cost.total - cost.days[offset]);
    const fits = (d: Dish) => estimateCost(d, ctx.eaters, ctx.date, ctx.offers) <= room;
    list = [...list.filter(fits), ...list.filter((d) => !fits(d))];
  }
  return list.slice(0, count).map((dish) => ({
    dishId: dish.id,
    reasons: reasonsFor(dish, ctx, false),
  }));
}

/** Sætter en ret, familien selv har valgt, på én dag. De andre dage står. */
export function chooseDish(input: PlanInput, plan: PlannedDay[], date: string, dishId: string): PlannedDay[] {
  const offset = plan.findIndex((d) => d.date === date);
  const dish = input.dishes.find((d) => d.id === dishId);
  if (offset < 0 || !dish) return plan;
  const ctx = dayContext(input, plan, offset);
  if (ctx.eaters.length === 0) return plan;
  return plan.map((day, i) =>
    i === offset
      ? {
          ...day,
          dishId,
          reasons: reasonsFor(dish, ctx, false),
          eaters: ctx.eaters.map((p) => p.id),
        }
      : day,
  );
}

/** Hvem ved bordet der ikke tåler retten, og hvem der ikke kan lide den. */
export function dishFit(dish: Dish, eaters: Person[]): { allergic: Person[]; disliked: Person[] } {
  return {
    allergic: eaters.filter((p) => cannotEat(p, dish)),
    disliked: eaters.filter((p) => !cannotEat(p, dish) && dislikes(p, dish)),
  };
}

/** Dem, der spiser med på en ugedag (1 = mandag). */
export function eatersOnDay(persons: Person[], weekday: number): Person[] {
  return eatersOn(persons, weekday);
}

/**
 * Rester: dagen får samme ret som dagen før, så der laves dobbelt portion dagen før.
 * Gør intet, hvis dagen før ingen ret har, eller ingen spiser med.
 */
export function leftoversDay(input: PlanInput, plan: PlannedDay[], date: string): PlannedDay[] {
  const offset = plan.findIndex((d) => d.date === date);
  const before = offset > 0 ? plan[offset - 1] : undefined;
  if (!before?.dishId) return plan;
  const day = plan[offset];
  const eaters = eatersOn(input.persons, day.weekday);
  if (eaters.length === 0) return plan;
  return plan.map((d, i) =>
    i === offset ? { ...d, dishId: before.dishId, reasons: ['rester'], eaters: eaters.map((p) => p.id) } : d,
  );
}

/** Ingen aftensmad hjemme den dag, fx fordi I spiser ude. */
export function clearDay(plan: PlannedDay[], date: string): PlannedDay[] {
  return plan.map((d) => (d.date === date ? { ...d, dishId: null, reasons: ['ingen_hjemme'], eaters: [] } : d));
}

/** Dagen efter spises der rester af dagens ret, så den skal laves i dobbelt portion. */
export function cooksForLeftovers(plan: PlannedDay[], date: string): boolean {
  const offset = plan.findIndex((d) => d.date === date);
  const next = offset >= 0 ? plan[offset + 1] : undefined;
  return !!next && !!next.dishId && next.dishId === plan[offset].dishId && next.reasons.includes('rester');
}
