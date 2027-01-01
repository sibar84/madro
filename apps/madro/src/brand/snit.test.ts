/// <reference types="node" />
// Kør med: npm test

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { dishParts, layoutPlate, vegFor } from './snit.ts';

describe('snit-tallerkener', () => {
  test('samme ret giver samme tallerken', () => {
    assert.deepEqual(layoutPlate('Frikadeller med kartofler'), layoutPlate('Frikadeller med kartofler'));
  });

  test('forskellige retter giver forskellige tallerkener', () => {
    assert.notDeepEqual(layoutPlate('Laks med kartofler'), layoutPlate('Tacos'));
  });

  test('alt ligger inden for tallerkenens kant', () => {
    for (const name of ['Frikadeller med kartofler', 'Pasta bolognese', 'Tacos', 'Kyllingesuppe', 'Rugbrød', 'Ukendt ret']) {
      for (const s of layoutPlate(name)) {
        assert.ok(Math.hypot(s.x, s.y) - s.r * 0.5 < 46, `${name}: ${s.kind} stikker ud`);
      }
    }
  });

  test('retten kan genkendes', () => {
    assert.deepEqual(dishParts('Frikadeller med kartofler').main, ['frikadelle', 'frikadelle', 'frikadelle']);
    assert.equal(dishParts('Laks i ovn').main[0], 'laks');
    assert.ok(dishParts('Pasta med tomatsauce').side.some(([k]) => k === 'tomat'));
  });

  test('dagssnit', () => {
    assert.equal(vegFor('Torsk med persillesovs'), 'citron');
    assert.equal(vegFor('Kartoffelsuppe'), 'kartoffel');
    assert.equal(vegFor('Lasagne'), 'tomat');
  });
});
