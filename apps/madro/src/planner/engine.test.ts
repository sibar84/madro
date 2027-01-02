/// <reference types="node" />
// Regelmotoren testet mod faste testfamilier og det rigtige startkatalog.
// Kør med: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import {
  cannotEat,
  chooseDish,
  clearDay,
  cooksForLeftovers,
  dishFit,
  dislikes,
  estimateCost,
  leftoversDay,
  offersFor,
  pantryFor,
  planCost,
  planWeek,
  portionPrice,
  swapDay,
  swapOptions,
  type Dish,
  type Offer,
  type Person,
  type PlanInput,
} from './engine.ts';

const catalog: Dish[] = JSON.parse(
  readFileSync(new URL('../../../../supabase/catalog/startkatalog.json', import.meta.url), 'utf8'),
);
const byId = new Map(catalog.map((d) => [d.id, d]));
function dish(id: string | null): Dish {
  const found = id ? byId.get(id) : undefined;
  if (!found) throw new Error(`Dagen mangler en ret (${id})`);
  return found;
}

function person(name: string, overrides: Partial<Person> = {}): Person {
  return { id: name, display_name: name, birth_year: 1985, allergies: [], dislikes: [], away_days: [], ...overrides };
}

const OCTOBER = '2026-10-26';
const JULY = '2027-07-05';
const DECEMBER = '2026-12-07';

// To voksne, den ene kan ikke lide laks, en femårig og en etårig, travlt tirsdag og torsdag.
const toddlerFamily: Person[] = [
  person('Far', { dislikes: ['laks'] }),
  person('Mor'),
  person('Storebror', { birth_year: 2021 }),
  person('Lillebror', { birth_year: 2025 }),
];

// Et barn med jordnøddeallergi og et med mælkeallergi.
const allergyFamily: Person[] = [
  person('Voksen'),
  person('Barn A', { birth_year: 2018, allergies: ['jordnoedder'] }),
  person('Barn B', { birth_year: 2016, allergies: ['maelk'] }),
];

// Samvær: barnet er hos den anden forælder mandag til onsdag.
const shareFamily: Person[] = [person('Forælder'), person('Barn', { birth_year: 2022, away_days: [1, 2, 3] })];

const base = (overrides: Partial<PlanInput>): PlanInput => ({
  weekStart: OCTOBER,
  dishes: catalog,
  persons: toddlerFamily,
  busyDays: [],
  ...overrides,
});

describe('startkataloget', () => {
  test('har alle 117 retter med gyldige felter', () => {
    assert.equal(catalog.length, 117);
    for (const d of catalog) {
      assert.ok(['hurtig', 'mellem', 'lang'].includes(d.effort), d.name);
      assert.ok(d.months.length > 0, d.name);
      assert.ok(d.protein_tags.length > 0, d.name);
    }
  });

  test('peanutretter er markeret med jordnødder', () => {
    for (const name of ['Wokret med ris og peanuts', 'Kung pao chicken', 'Pad thai med kylling og gulerødder']) {
      assert.ok(catalog.find((d) => d.name === name)?.allergens.includes('jordnoedder'), name);
    }
  });
});

describe('ugeplan for en småbørnsfamilie', () => {
  const input = base({ busyDays: [2, 4] });
  const plan = planWeek(input);

  test('har en ret hver dag', () => {
    assert.equal(plan.length, 7);
    assert.deepEqual(plan.map((d) => d.date), [
      '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01',
    ]);
    for (const day of plan) dish(day.dishId);
  });

  test('gentager ingen ret', () => {
    assert.equal(new Set(plan.map((d) => d.dishId)).size, 7);
  });

  test('travle dage får en hurtig ret og en begrundelse', () => {
    for (const day of plan.filter((d) => d.weekday === 2 || d.weekday === 4)) {
      assert.equal(dish(day.dishId).effort, 'hurtig', day.date);
      assert.ok(day.reasons.includes('travl_dag'), day.date);
    }
  });

  test('lange retter kun fredag til søndag', () => {
    for (const day of plan.filter((d) => d.weekday <= 4)) assert.notEqual(dish(day.dishId).effort, 'lang', day.date);
  });

  test('ingen laks, når den der ikke kan lide laks spiser med', () => {
    for (const day of plan) assert.ok(!dislikes(toddlerFamily[0], dish(day.dishId)), day.date);
  });

  test('ikke samme protein to dage i træk', () => {
    for (let i = 1; i < plan.length; i++) {
      assert.notEqual(dish(plan[i].dishId).protein_tags[0], dish(plan[i - 1].dishId).protein_tags[0], plan[i].date);
    }
  });

  test('højst én ret om ugen, som børnene kun delvist kan lide', () => {
    assert.ok(plan.filter((d) => dish(d.dishId).kid_friendly === 'delvist').length <= 1);
  });

  test('alle spiser med, og begrundelserne er få', () => {
    for (const day of plan) {
      assert.equal(day.eaters.length, 4);
      assert.ok(day.reasons.length <= 3, day.date);
    }
  });

  test('samme input giver samme plan', () => {
    assert.deepEqual(planWeek(input), plan);
  });

  test('en anden uge giver en anden plan', () => {
    const next = planWeek(base({ weekStart: '2026-11-02', busyDays: [2, 4] }));
    assert.notDeepEqual(next.map((d) => d.dishId), plan.map((d) => d.dishId));
  });

  test('retter fra de seneste uger kommer ikke igen', () => {
    const next = planWeek(base({ busyDays: [2, 4], recentDishIds: plan.map((d) => d.dishId!) }));
    const repeated = next.filter((d) => plan.some((p) => p.dishId === d.dishId));
    assert.equal(repeated.length, 0);
  });
});

describe('årstider', () => {
  test('ingen julemad om sommeren', () => {
    const plan = planWeek(base({ weekStart: JULY }));
    for (const day of plan) assert.ok(dish(day.dishId).months.includes(7), day.date);
  });

  test('ingen sommerretter i december', () => {
    const plan = planWeek(base({ weekStart: DECEMBER }));
    for (const day of plan) assert.ok(dish(day.dishId).months.includes(12), day.date);
  });

  test('ugen kan krydse et månedsskifte', () => {
    const plan = planWeek(base({ weekStart: '2026-08-31' }));
    for (const day of plan) assert.ok(dish(day.dishId).months.includes(Number(day.date.slice(5, 7))), day.date);
  });
});

describe('allergier', () => {
  const plan = planWeek(base({ persons: allergyFamily }));

  test('ingen ret med et allergen, nogen ved bordet ikke tåler', () => {
    for (const day of plan) {
      for (const p of allergyFamily) assert.ok(!cannotEat(p, dish(day.dishId)), `${day.date} ${p.display_name}`);
    }
  });

  test('hensyn nævnes kun, når det ændrede valget', () => {
    const free = planWeek(base({ persons: [person('Voksen'), person('Barn', { birth_year: 2018 })] }));
    assert.ok(free.every((d) => !d.reasons.includes('hensyn')));
  });
});

describe('samvær', () => {
  const plan = planWeek(base({ persons: shareFamily }));

  test('barnet spiser kun med torsdag til søndag', () => {
    for (const day of plan) {
      assert.deepEqual(day.eaters, day.weekday <= 3 ? ['Forælder'] : ['Forælder', 'Barn'], day.date);
    }
  });

  test('en uge uden nogen hjemme giver tomme dage', () => {
    const empty = planWeek(base({ persons: [person('Ude', { away_days: [1, 2, 3, 4, 5, 6, 7] })] }));
    assert.ok(empty.every((d) => d.dishId === null && d.reasons[0] === 'ingen_hjemme'));
  });
});

describe('en person alene', () => {
  test('får en hel uge', () => {
    const plan = planWeek(base({ persons: [person('Solo')] }));
    assert.equal(plan.filter((d) => d.dishId).length, 7);
  });
});

describe('byt ret', () => {
  const input = base({ busyDays: [2, 4] });
  const plan = planWeek(input);

  test('giver en ny ret, der ikke allerede er i ugen', () => {
    const swapped = swapDay(input, plan, '2026-10-27');
    const day = swapped[1];
    assert.notEqual(day.dishId, plan[1].dishId);
    assert.ok(!plan.some((d) => d.dishId === day.dishId));
    assert.equal(dish(day.dishId).effort, 'hurtig');
    assert.deepEqual(swapped.filter((_, i) => i !== 1), plan.filter((_, i) => i !== 1));
  });

  test('flere byt i træk giver nye forslag', () => {
    let current = plan;
    const seen = new Set(plan.map((d) => d.dishId));
    for (let attempt = 1; attempt <= 5; attempt++) {
      current = swapDay(input, current, '2026-10-28', attempt);
      assert.ok(!seen.has(current[2].dishId), `byt ${attempt}`);
      seen.add(current[2].dishId);
    }
  });

  test('respekterer stadig hensyn', () => {
    const swapped = swapDay(input, plan, '2026-10-30');
    assert.ok(!dislikes(toddlerFamily[0], dish(swapped[4].dishId)));
  });
});

describe('vælg selv ved byt', () => {
  const input = base({ busyDays: [2, 4] });
  const plan = planWeek(input);

  test('giver tre forskellige forslag, som ikke er i ugen og passer til alle', () => {
    const options = swapOptions(input, plan, '2026-10-27');
    assert.equal(options.length, 3);
    assert.equal(new Set(options.map((o) => o.dishId)).size, 3);
    for (const o of options) {
      assert.ok(!plan.some((d) => d.dishId === o.dishId), 'ikke i ugen');
      assert.equal(dish(o.dishId).effort, 'hurtig', 'tirsdag er travl');
      assert.ok(!toddlerFamily.some((p) => cannotEat(p, dish(o.dishId)) || dislikes(p, dish(o.dishId))));
    }
  });

  test('det første forslag er det samme som et tilfældigt byt', () => {
    const [first] = swapOptions(input, plan, '2026-10-28', 3, 1);
    assert.equal(swapDay(input, plan, '2026-10-28', 1)[2].dishId, first.dishId);
  });

  test('en ny runde giver andre forslag', () => {
    const a = swapOptions(input, plan, '2026-10-28', 3, 0).map((o) => o.dishId);
    const b = swapOptions(input, plan, '2026-10-28', 3, 7).map((o) => o.dishId);
    assert.notDeepEqual(a, b);
  });

  test('ingen forslag på en dag, hvor ingen spiser hjemme', () => {
    const away = base({ persons: shareFamily.map((p) => ({ ...p, away_days: [1] })) });
    assert.deepEqual(swapOptions(away, planWeek(away), OCTOBER), []);
  });

  test('en valgt ret sættes på dagen, og resten af ugen står', () => {
    const own = catalog.find((d) => !plan.some((p) => p.dishId === d.id))!;
    const chosen = chooseDish(input, plan, '2026-10-29', own.id);
    assert.equal(chosen[3].dishId, own.id);
    assert.deepEqual(chosen[3].eaters, plan[3].eaters);
    assert.deepEqual(chosen.filter((_, i) => i !== 3), plan.filter((_, i) => i !== 3));
  });

  test('en ukendt ret ændrer ikke planen', () => {
    assert.deepEqual(chooseDish(input, plan, '2026-10-29', 'findes-ikke'), plan);
  });

  test('dishFit skelner mellem allergi og smag', () => {
    const salmon = catalog.find((d) => d.protein_tags.includes('laks') && d.allergens.includes('fisk'))!;
    const fit = dishFit(salmon, [person('Far', { dislikes: ['laks'] }), person('Barn', { allergies: ['fisk'] }), person('Mor')]);
    assert.deepEqual(fit.allergic.map((p) => p.id), ['Barn']);
    assert.deepEqual(fit.disliked.map((p) => p.id), ['Far']);
  });
});

describe('tommel op og ned', () => {
  const plan = planWeek(base({}));
  const first = plan[0].dishId!;

  test('en tommel ned fra en ved bordet holder retten ude af næste uge', () => {
    const next = planWeek(base({ seed: 'naeste', ratings: [{ dishId: first, personId: 'Mor', rating: -1 }] }));
    assert.ok(!next.some((d) => d.dishId === first));
  });

  test('en tommel op giver begrundelsen "kunne lide"', () => {
    const ratings = plan.filter((d) => d.dishId).map((d) => ({ dishId: d.dishId!, personId: 'Storebror', rating: 1 as const }));
    const again = planWeek(base({ ratings }));
    const liked = again.filter((d) => d.reasons.includes('kunne_lide'));
    assert.ok(liked.length > 0);
    for (const d of liked) assert.ok(ratings.some((r) => r.dishId === d.dishId));
  });

  test('tomler fra en, der ikke spiser med den dag, tæller ikke', () => {
    const input = base({ persons: shareFamily, ratings: [] });
    const p = planWeek(input);
    // Barnet er væk mandag. Barnets tommel ned for mandagens ret flytter den ikke.
    const monday = p[0].dishId!;
    const rated = planWeek({ ...input, ratings: [{ dishId: monday, personId: 'Barn', rating: -1 }] });
    assert.equal(rated[0].dishId, monday);
  });
});

describe('brug først', () => {
  const plan = planWeek(base({}));
  const weekStart = base({}).weekStart;
  const spinach = catalog.find((d) => d.ingredients.some((i) => /spinat/i.test(i)) && !plan.some((p) => p.dishId === d.id));

  test('en vare, der skal bruges i dag, trækker en ret med varen frem', () => {
    assert.ok(spinach, 'kataloget har en ret med spinat');
    const p = planWeek(base({ pantry: [{ name: 'Spinat', expires_on: weekStart, place: 'koeleskab' }] }));
    const used = p.filter((d) => d.reasons.includes('brug_foerst'));
    assert.equal(used.length, 1, 'varen bruges én gang');
    const dish = catalog.find((d) => d.id === used[0].dishId)!;
    assert.ok(dish.ingredients.some((i) => /spinat/i.test(i)));
  });

  test('frost og varer uden dato tæller ikke', () => {
    const d = spinach!;
    assert.equal(pantryFor(d, [{ name: 'Spinat', expires_on: null }], weekStart).length, 0);
    assert.equal(pantryFor(d, [{ name: 'Spinat', expires_on: weekStart, place: 'fryser' }], weekStart).length, 0);
  });

  test('en vare, der er udløbet før dagen eller holder længe, tæller ikke', () => {
    const d = spinach!;
    assert.equal(pantryFor(d, [{ name: 'Spinat', expires_on: '2000-01-01' }], weekStart).length, 0);
    assert.equal(pantryFor(d, [{ name: 'Spinat', expires_on: '2999-01-01' }], weekStart).length, 0);
  });
});

describe('familiens ønsker', () => {
  const plan = planWeek(base({}));
  const input = base({});
  const month = Number(input.weekStart.slice(5, 7));
  const fits = (d: Dish) => input.persons.every((p) => !cannotEat(p, d) && !dislikes(p, d));
  const wished = catalog.find((d) => fits(d) && d.effort !== 'lang' && !plan.some((p) => p.dishId === d.id))!;
  const outOfSeason = catalog.find((d) => fits(d) && d.effort !== 'lang' && !d.months.includes(month));

  test('en ønsket ret kommer med i ugen, én gang, med begrundelsen "ønske"', () => {
    const p = planWeek(base({ wishes: [{ dishId: wished.id, personId: 'Storebror' }] }));
    const days = p.filter((d) => d.dishId === wished.id);
    assert.equal(days.length, 1);
    assert.ok(days[0].reasons.includes('oenske'));
  });

  test('en ret uden for sæsonen kommer med, når nogen ønsker den', () => {
    if (!outOfSeason) return;
    const p = planWeek(base({ wishes: [{ dishId: outOfSeason.id, personId: 'Mor' }] }));
    assert.ok(p.some((d) => d.dishId === outOfSeason.id));
  });

  test('et ønske slår aldrig en allergi ved bordet', () => {
    const blocked = catalog.find((d) => input.persons.some((p) => cannotEat(p, d)));
    if (!blocked) return;
    const p = planWeek(base({ wishes: [{ dishId: blocked.id, personId: 'Mor' }] }));
    assert.ok(!p.some((d) => d.dishId === blocked.id));
  });
});

describe('pris', () => {
  const byName = (name: string) => {
    const found = catalog.find((d) => d.name.startsWith(name));
    if (!found) throw new Error(name);
    return found;
  };

  test('hakket oksekød regnes som hakket kød, ikke som bøf', () => {
    const lasagne = byName('Lasagne');
    assert.deepEqual(lasagne.protein_tags, ['okse']);
    assert.equal(portionPrice(lasagne), portionPrice(byName('Pasta med kødsovs')));
    assert.ok(portionPrice(lasagne) < portionPrice({ ...lasagne, ingredients: ['Oksebøf'] }));
  });

  test('børn spiser mindre portioner end voksne', () => {
    const d = byName('Boller i karry');
    const adults = estimateCost(d, [person('A'), person('B')], '2026-10-26');
    assert.ok(estimateCost(d, toddlerFamily, '2026-10-26') < 2 * adults);
    assert.ok(estimateCost(d, toddlerFamily, '2026-10-26') > adults);
  });

  test('ugens pris er summen af dagene, og tomme dage koster intet', () => {
    const input = base({ persons: shareFamily });
    const plan = planWeek(input);
    const cost = planCost(input, plan);
    assert.equal(cost.days.length, 7);
    assert.equal(cost.total, cost.days.reduce((a, b) => a + b, 0));
    const empty = base({ persons: [person('Ude', { away_days: [1, 2, 3, 4, 5, 6, 7] })] });
    assert.equal(planCost(empty, planWeek(empty)).total, 0);
  });
});

describe('budget', () => {
  const free = base({ busyDays: [2, 4] });
  const freePlan = planWeek(free);
  const freeCost = planCost(free, freePlan).total;

  test('et rummeligt budget ændrer ikke planen', () => {
    assert.deepEqual(planWeek({ ...free, weeklyBudget: freeCost * 3 }), freePlan);
  });

  for (const share of [0.9, 0.8, 0.7]) {
    test(`planen holder et budget på ${Math.round(share * 100)} % af den frie plan`, () => {
      const input = { ...free, weeklyBudget: Math.round(freeCost * share) };
      const plan = planWeek(input);
      assert.ok(planCost(input, plan).total <= input.weeklyBudget, `${planCost(input, plan).total} > ${input.weeklyBudget}`);
    });
  }

  test('et stramt budget bryder ikke de faste regler', () => {
    const input = { ...free, persons: [...allergyFamily, person('Far', { dislikes: ['laks'] })], weeklyBudget: 300 };
    const plan = planWeek(input);
    assert.equal(new Set(plan.map((d) => d.dishId)).size, 7);
    for (const day of plan) {
      const d = dish(day.dishId);
      for (const p of input.persons) assert.ok(!cannotEat(p, d) && !dislikes(p, d), `${day.date} ${p.display_name}`);
      if (day.weekday === 2 || day.weekday === 4) assert.notEqual(d.effort, 'lang', day.date);
      if (day.reasons.includes('travl_dag')) assert.equal(d.effort, 'hurtig', day.date);
    }
  });

  test('et umuligt budget giver stadig en hel uge, så billig som muligt', () => {
    const input = { ...free, weeklyBudget: 0 };
    const plan = planWeek(input);
    assert.equal(plan.filter((d) => d.dishId).length, 7);
    assert.ok(planCost(input, plan).total < freeCost);
  });

  test('når budgettet ændrer en ret, står det i begrundelsen', () => {
    const input = { ...free, weeklyBudget: Math.round(freeCost * 0.7) };
    const plan = planWeek(input);
    assert.ok(plan.some((d) => d.reasons[0] === 'billig'));
    assert.ok(freePlan.every((d) => !d.reasons.includes('billig')));
    for (const day of plan) assert.ok(day.reasons.length <= 3, day.date);
  });

  test('byt ret holder ugen inden for budgettet', () => {
    const input = { ...free, weeklyBudget: Math.round(freeCost * 0.85) };
    let plan = planWeek(input);
    for (let attempt = 1; attempt <= 4; attempt++) {
      plan = swapDay(input, plan, '2026-10-31', attempt);
      assert.ok(planCost(input, plan).total <= input.weeklyBudget, `byt ${attempt}`);
    }
  });

  test('samme input og budget giver samme plan', () => {
    const input = { ...free, weeklyBudget: 450 };
    assert.deepEqual(planWeek(input), planWeek(input));
  });
});

describe('tilbud', () => {
  const byName = (name: string) => {
    const found = catalog.find((d) => d.name.startsWith(name));
    if (!found) throw new Error(name);
    return found;
  };
  const offer = (product: string, overrides: Partial<Offer> = {}): Offer => ({
    id: product,
    store: 'Netto',
    product,
    price: 35,
    normal_price: 50,
    valid_from: '2026-10-26',
    valid_to: '2026-11-01',
    ...overrides,
  });

  test('skiltets tekst passer til rettens ingrediens', () => {
    const lasagne = byName('Lasagne');
    assert.equal(offersFor(lasagne, [offer('Hakket oksekød 8-12 %')], '2026-10-27')[0]?.ingredient, 'Hakket oksekød');
    assert.equal(offersFor(byName('Kylling i karry'), [offer('Kyllingebryst 900 g')], '2026-10-27').length > 0, true);
    assert.equal(offersFor(lasagne, [offer('Kyllingebryst 900 g')], '2026-10-27').length, 0);
  });

  test('tilbuddet gælder kun i sin periode', () => {
    const lasagne = byName('Lasagne');
    const o = [offer('Hakket oksekød', { valid_from: '2026-10-28', valid_to: '2026-10-29' })];
    assert.equal(offersFor(lasagne, o, '2026-10-27').length, 0);
    assert.equal(offersFor(lasagne, o, '2026-10-28').length, 1);
    assert.equal(offersFor(lasagne, o, '2026-10-29').length, 1);
    assert.equal(offersFor(lasagne, o, '2026-10-30').length, 0);
  });

  test('tilbud på hovedvaren sparer mere end tilbud på tilbehøret, og aldrig mere end 40 %', () => {
    const lasagne = byName('Lasagne');
    const full = estimateCost(lasagne, toddlerFamily, '2026-10-27');
    const main = estimateCost(lasagne, toddlerFamily, '2026-10-27', [offer('Hakket oksekød')]);
    const side = estimateCost(lasagne, toddlerFamily, '2026-10-27', [offer('Revet ost')]);
    assert.ok(main < side && side < full, `${main} ${side} ${full}`);
    const all = ['Hakket oksekød', 'Lasagneplader', 'Bechamel', 'Tomat', 'Ost'].map((p) => offer(p, { price: 1, normal_price: 100 }));
    assert.ok(estimateCost(lasagne, toddlerFamily, '2026-10-27', all) >= Math.round(full * 0.6) - 1);
  });

  test('uden normalpris regnes med en typisk rabat', () => {
    const lasagne = byName('Lasagne');
    const known = estimateCost(lasagne, toddlerFamily, '2026-10-27', [offer('Hakket oksekød', { price: 75, normal_price: 100 })]);
    const unknown = estimateCost(lasagne, toddlerFamily, '2026-10-27', [offer('Hakket oksekød', { normal_price: null })]);
    assert.equal(unknown, known);
  });

  const input = base({ busyDays: [2, 4] });
  const plain = planWeek(input);
  const offers = [offer('Kyllingebryst 900 g', { store: 'Føtex' }), offer('Hakket oksekød 8-12 %')];
  const withOffers = planWeek({ ...input, offers });

  test('retter med tilbud vælges oftere', () => {
    const count = (plan: typeof plain) => plan.filter((d) => offersFor(dish(d.dishId), offers, d.date).length > 0).length;
    assert.ok(count(withOffers) > count(plain), `${count(withOffers)} <= ${count(plain)}`);
  });

  test('tilbud står først i begrundelsen, og kun når retten bruger tilbuddet', () => {
    for (const day of withOffers) {
      const uses = offersFor(dish(day.dishId), offers, day.date).length > 0;
      assert.equal(day.reasons[0] === 'tilbud', uses, day.date);
      assert.ok(day.reasons.length <= 3, day.date);
    }
    assert.ok(plain.every((d) => !d.reasons.includes('tilbud')));
  });

  test('tilbud bryder ikke de faste regler', () => {
    const plan = planWeek({ ...input, persons: allergyFamily, offers: [offer('Peanuts'), ...offers] });
    for (const day of plan) for (const p of allergyFamily) assert.ok(!cannotEat(p, dish(day.dishId)), day.date);
    for (const day of withOffers.filter((d) => d.weekday === 2 || d.weekday === 4)) {
      assert.notEqual(dish(day.dishId).effort, 'lang', day.date);
    }
  });

  test('tilbud gør ugen billigere og hjælper budgettet', () => {
    assert.ok(planCost({ ...input, offers }, withOffers).total < planCost(input, plain).total);
    const tight = { ...input, offers, weeklyBudget: Math.round(planCost(input, plain).total * 0.75) };
    assert.ok(planCost(tight, planWeek(tight)).total <= tight.weeklyBudget);
  });
});

describe('rester og spise ude', () => {
  const input: PlanInput = { weekStart: OCTOBER, dishes: catalog, persons: toddlerFamily, busyDays: [] };
  const plan = planWeek(input);

  test('rester giver dagen samme ret som dagen før, og dagen før laves dobbelt', () => {
    const tuesday = plan[1].date;
    const next = leftoversDay(input, plan, tuesday);
    assert.equal(next[1].dishId, plan[0].dishId);
    assert.deepEqual(next[1].reasons, ['rester']);
    assert.equal(next[1].eaters.length, toddlerFamily.length);
    assert.ok(cooksForLeftovers(next, plan[0].date));
    assert.ok(!cooksForLeftovers(plan, plan[0].date));
  });

  test('mandag har ingen dag før i ugen og ændres ikke', () => {
    assert.equal(leftoversDay(input, plan, plan[0].date), plan);
  });

  test('spise ude fjerner retten fra dagen', () => {
    const next = clearDay(plan, plan[3].date);
    assert.equal(next[3].dishId, null);
    assert.deepEqual(next[3].reasons, ['ingen_hjemme']);
    assert.equal(next[2].dishId, plan[2].dishId);
  });
});
