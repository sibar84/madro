/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { familyFavorites, favoriteDay, spentBetween, thumbsByDay } from './letter.ts';

const rows = [
  { day: '2026-12-28', person_id: 'a', dish_id: 'pizza', rating: 1 },
  { day: '2026-12-28', person_id: 'b', dish_id: 'pizza', rating: 1 },
  { day: '2026-12-29', person_id: 'a', dish_id: 'fisk', rating: 1 },
  { day: '2026-12-29', person_id: 'b', dish_id: 'fisk', rating: -1 },
  { day: '2026-12-30', person_id: 'a', dish_id: 'suppe', rating: 1 },
  { day: '2026-12-20', person_id: 'c', dish_id: 'suppe', rating: 1 },
  { day: '2027-01-05', person_id: 'a', dish_id: 'pizza', rating: -1 },
];

describe('ugebrevet', () => {
  test('tomlerne tælles kun i ugen', () => {
    const t = thumbsByDay(rows, '2026-12-28', '2027-01-03');
    assert.deepEqual(t.get('2026-12-28'), { up: ['a', 'b'], down: [] });
    assert.equal(t.has('2026-12-20'), false);
    assert.equal(t.has('2027-01-05'), false);
  });

  test('favoritten er dagen med flest tomler op og ingen ned', () => {
    const t = thumbsByDay(rows, '2026-12-28', '2027-01-03');
    assert.deepEqual(favoriteDay(t), { day: '2026-12-28', up: ['a', 'b'] });
    assert.equal(favoriteDay(new Map()), null);
  });

  test('kun mad i ugen tæller i forbruget', () => {
    const lines = [
      { amount: 100.4, category: 'koed', purchased_on: '2026-12-28' },
      { amount: 50, category: 'ikke_mad', purchased_on: '2026-12-28' },
      { amount: 20, category: 'frugt', purchased_on: '2027-01-04' },
      { amount: 9, category: 'frugt', purchased_on: null },
    ];
    assert.equal(spentBetween(lines, '2026-12-28', '2027-01-03'), 100);
  });

  test('en senere tommel ned fjerner retten fra favoritterne', () => {
    const fav = familyFavorites(rows);
    assert.deepEqual(fav, [{ dishId: 'suppe', up: 2 }]);
  });
});
