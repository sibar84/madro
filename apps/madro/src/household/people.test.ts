/// <reference types="node" />
// Kør med: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ageText, latestRatings, personSummary, ratingDay, searchAllergens, searchDishes } from './people.ts';

const none = { allergies: [], dislikes: [], away_days: [] };

describe('personen i én linje', () => {
  test('uden hensyn', () => {
    assert.equal(personSummary(none), 'Ingen hensyn');
  });

  test('allergier, smag og dage i den rækkefølge', () => {
    assert.equal(
      personSummary({ allergies: ['noedder', 'maelk'], dislikes: ['laks'], away_days: [2, 1] }),
      'Tåler ikke nødder og mælk · Ikke laks · Ikke med mandag og tirsdag',
    );
  });

  test('væk alle dage', () => {
    assert.equal(personSummary({ ...none, away_days: [1, 2, 3, 4, 5, 6, 7] }), 'Spiser ikke med');
  });

  test('alder', () => {
    assert.equal(ageText(2021, 2026), '5 år');
    assert.equal(ageText(2026, 2026), 'Under 1 år');
    assert.equal(ageText(null, 2026), '');
  });
});

describe('søgning', () => {
  test('finder allergener uden æ, ø og å', () => {
    assert.deepEqual(searchAllergens('nod', []).map(([c]) => c), ['jordnoedder', 'noedder']);
    assert.deepEqual(searchAllergens('BLØD', []).map(([c]) => c), ['bloeddyr']);
  });

  test('viser ikke dem, personen allerede har', () => {
    assert.deepEqual(searchAllergens('nød', ['noedder']).map(([c]) => c), ['jordnoedder']);
    assert.equal(searchAllergens('', []).length, 14);
  });

  test('retter, der starter med ordet, kommer først', () => {
    const dishes = [{ name: 'Pasta med kylling' }, { name: 'Kyllingesuppe' }, { name: 'Boller i karry' }];
    assert.deepEqual(searchDishes(dishes, 'kyl').map((d) => d.name), ['Kyllingesuppe', 'Pasta med kylling']);
    assert.deepEqual(searchDishes(dishes, '  '), []);
  });
});

describe('tommel', () => {
  test('i aften, en time efter spisetid', () => {
    assert.equal(ratingDay('2026-12-29', 19, '17:30:00'), '2026-12-29');
    assert.equal(ratingDay('2026-12-29', 18, '18:00'), '2026-12-28');
  });

  test('ellers i går, også hen over en måned', () => {
    assert.equal(ratingDay('2027-01-01', 9, '17:30'), '2026-12-31');
  });

  test('den seneste tommel pr. person og ret tæller', () => {
    const rows = [
      { day: '2026-12-01', person_id: 'ida', dish_id: 'a', rating: 1 },
      { day: '2026-12-20', person_id: 'ida', dish_id: 'a', rating: -1 },
      { day: '2026-12-10', person_id: 'ida', dish_id: 'a', rating: 1 },
      { day: '2026-12-10', person_id: 'bo', dish_id: 'a', rating: 1 },
    ];
    assert.deepEqual(latestRatings(rows), [
      { dishId: 'a', personId: 'ida', rating: -1 },
      { dishId: 'a', personId: 'bo', rating: 1 },
    ]);
  });
});
