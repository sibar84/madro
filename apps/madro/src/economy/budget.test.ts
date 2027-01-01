/// <reference types="node" />
// Kør med: npm test

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { kroner, parseKroner, periodFor, shortDate, spending, weeklyDinnerBudget } from './budget.ts';

describe('budgetperioden', () => {
  test('starter på lønningsdagen', () => {
    assert.deepEqual(periodFor('2026-10-29', 25), { start: '2026-10-25', end: '2026-11-24' });
  });

  test('før lønningsdagen hører datoen til sidste måneds periode', () => {
    assert.deepEqual(periodFor('2026-10-10', 25), { start: '2026-09-25', end: '2026-10-24' });
    assert.deepEqual(periodFor('2026-01-10', 25), { start: '2025-12-25', end: '2026-01-24' });
  });

  test('lønningsdag den 31. bliver sidste dag i en kort måned', () => {
    assert.deepEqual(periodFor('2026-02-28', 31), { start: '2026-02-28', end: '2026-03-30' });
    assert.deepEqual(periodFor('2026-02-27', 31), { start: '2026-01-31', end: '2026-02-27' });
  });

  test('lønningsdag den 1. er en kalendermåned', () => {
    assert.deepEqual(periodFor('2026-10-29', 1), { start: '2026-10-01', end: '2026-10-31' });
  });
});

describe('forbruget', () => {
  const period = { start: '2026-10-25', end: '2026-11-24' };

  test('lægges sammen pr. uge og i alt, uden det der ikke er mad', () => {
    const result = spending(
      [
        { amount: 100, category: 'mejeri', purchased_on: '2026-10-26' },
        { amount: 50.5, category: 'frost', purchased_on: '2026-10-28' },
        { amount: -10, category: 'frost', purchased_on: '2026-10-28' },
        { amount: 40, category: 'ikke_mad', purchased_on: '2026-10-28' },
        { amount: 200, category: 'koed_fisk', purchased_on: '2026-11-03' },
        { amount: 999, category: 'koed_fisk', purchased_on: '2026-10-20' },
        { amount: 999, category: 'koed_fisk', purchased_on: null },
      ],
      period,
    );
    assert.equal(result.total, 340.5);
    assert.deepEqual(result.weeks.slice(0, 3), [
      { weekStart: '2026-10-19', amount: 0 },
      { weekStart: '2026-10-26', amount: 140.5 },
      { weekStart: '2026-11-02', amount: 200 },
    ]);
    assert.equal(result.weeks.at(-1)!.weekStart, '2026-11-23');
  });
});

describe('ugens budget til aftensmad', () => {
  // Periode 1.-30. november, 30 dage.
  test('uden madbudget er der intet ugebudget', () => {
    assert.equal(weeklyDinnerBudget({ budget: null, payday: 1, lines: [], today: '2026-11-01', weekStart: '2026-11-02' }), null);
  });

  test('det resterende budget fordeles på de resterende dage', () => {
    // 6.000 kr. - 1.500 kr. brugt = 4.500 kr. på 15 dage (16.-30.) = 300 kr./dag, 2.100 kr./uge, halvdelen til aftensmad.
    const lines = [
      { amount: 1400, category: 'koed_fisk', purchased_on: '2026-11-03' },
      { amount: 100, category: 'mejeri', purchased_on: '2026-11-10' },
      { amount: 999, category: 'ikke_mad', purchased_on: '2026-11-10' },
    ];
    assert.equal(weeklyDinnerBudget({ budget: 6000, payday: 1, lines, today: '2026-11-16', weekStart: '2026-11-16' }), 1050);
  });

  test('er budgettet brugt, er der 0 kr. tilbage', () => {
    const lines = [{ amount: 7000, category: 'kolonial', purchased_on: '2026-11-03' }];
    assert.equal(weeklyDinnerBudget({ budget: 6000, payday: 1, lines, today: '2026-11-16', weekStart: '2026-11-23' }), 0);
  });

  test('en uge i næste periode får en jævn del af hele budgettet', () => {
    // December har 31 dage: 6.200 / 31 * 7 / 2 = 700.
    const lines = [{ amount: 6000, category: 'kolonial', purchased_on: '2026-11-03' }];
    assert.equal(weeklyDinnerBudget({ budget: 6200, payday: 1, lines, today: '2026-11-28', weekStart: '2026-12-07' }), 700);
  });
});

describe('beløb, man taster ind', () => {
  test('kroner med komma, punktum og "kr." forstås', () => {
    assert.equal(parseKroner('35'), 35);
    assert.equal(parseKroner('35,50'), 35.5);
    assert.equal(parseKroner(' 35.5 kr. '), 35.5);
  });

  test('alt andet afvises', () => {
    for (const bad of ['', 'gratis', '0', '-5', '3,555', '100000', '1.000,00']) assert.equal(parseKroner(bad), null, bad);
  });
});

describe('tekster', () => {
  test('datoer og beløb skrives på dansk', () => {
    assert.equal(shortDate('2026-10-25'), '25. okt.');
    assert.equal(kroner(4500), '4.500\u00a0kr.');
    assert.equal(kroner(-1234.6), '-1.235\u00a0kr.');
  });
});
