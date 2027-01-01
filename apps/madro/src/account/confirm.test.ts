/// <reference types="node" />
// Kør med: npm test

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { deleteConsequences, deleteErrorText, isDeleteConfirmed } from './confirm.ts';

describe('bekræftelse af sletning', () => {
  test('man skal skrive SLET', () => {
    assert.ok(isDeleteConfirmed('SLET'));
    assert.ok(isDeleteConfirmed(' slet '));
    assert.ok(!isDeleteConfirmed('ja'));
    assert.ok(!isDeleteConfirmed('SLE'));
    assert.ok(!isDeleteConfirmed(''));
  });

  test('alene i husstanden: husstanden slettes også', () => {
    const text = deleteConsequences('account', { alone: true, owner: true }).join(' ');
    assert.match(text, /slettes også/);
    assert.match(text, /kan ikke fortrydes/);
  });

  test('med andre: husstanden bliver, og ejerskabet går videre', () => {
    const text = deleteConsequences('account', { alone: false, owner: true }).join(' ');
    assert.match(text, /bliver hos de andre/);
    assert.match(text, /bliver .* ejer/);
    assert.doesNotMatch(deleteConsequences('account', { alone: false, owner: false }).join(' '), /ejer/);
  });

  test('husstanden slettes for alle', () => {
    assert.match(deleteConsequences('household', { alone: false, owner: true }).join(' '), /hele husstanden/);
  });

  test('ukendte fejl beder om at prøve igen', () => {
    assert.match(deleteErrorText('not_allowed'), /ejer/);
    assert.match(deleteErrorText(undefined), /Prøv igen/);
  });
});
