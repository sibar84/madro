/// <reference types="node" />
// Nye retter ud fra opskrifter fundet til ugens tilbud. Kør med: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dishFromRecipe, isMainIngredient, keyIngredients, offerKey } from './new-dish.ts';

test('tilbudsvaren uden vægt, procent og pris', () => {
  assert.equal(offerKey('Hakket oksekød 8-12 %, 500 g'), 'Hakket oksekød');
  assert.equal(offerKey('Kyllingebryst 900 g'), 'Kyllingebryst');
  assert.equal(offerKey('Laks (frossen) 250 g'), 'Laks');
});

test('kun kød og fisk bygges der retter op om', () => {
  assert.equal(isMainIngredient('Kyllingebryst 900 g'), true);
  assert.equal(isMainIngredient('Laks 250 g'), true);
  assert.equal(isMainIngredient('Agurk'), false);
  assert.equal(isMainIngredient('Kaffe 400 g'), false);
});

test('nøgleingredienser uden mængder og uden salt og peber', () => {
  assert.deepEqual(keyIngredients(['500 g hakket oksekød', '2 dl fløde', 'Salt', '1 dåse hakkede tomater', '2 fed hvidløg, finthakket']), [
    'hakket oksekød',
    'fløde',
    'hakkede tomater',
    'hvidløg',
  ]);
});

test('en ret fra en opskrift: tilbudsvaren først, protein, allergener og tid', () => {
  const dish = dishFromRecipe(
    {
      title: 'Lasagne med  oksekød',
      ingredients: ['500 g hakket oksekød', '12 lasagneplader', '2 dl mælk', '100 g revet ost', 'salt'],
      steps: [
        { text: 'Brun kødet', timer_seconds: 600 },
        { text: 'Bag i ovnen', timer_seconds: 2700 },
      ],
    },
    'Hakket oksekød 8-12 %, 500 g',
  );
  assert.equal(dish.name, 'Lasagne med oksekød');
  assert.equal(dish.ingredients[0], 'Hakket oksekød');
  assert.ok(!dish.ingredients.includes('hakket oksekød'), 'tilbudsvaren står kun én gang');
  assert.equal(dish.main_protein, 'okse');
  assert.ok(dish.protein_tags.includes('hakket'));
  assert.deepEqual(dish.allergens.sort(), ['gluten', 'maelk']);
  assert.equal(dish.effort, 'mellem');
  assert.equal(dish.kid_friendly, 'delvist');
});

test('nødder og fisk fanges, også når de står i en sauce', () => {
  const dish = dishFromRecipe(
    { title: 'Satay-kylling', ingredients: ['600 g kyllingebryst', '3 spsk peanutbutter', '1 spsk fiskesauce', 'lime'], steps: [] },
    'Kyllingebryst 900 g',
  );
  assert.ok(dish.allergens.includes('jordnoedder'));
  assert.ok(dish.allergens.includes('fisk'));
  assert.equal(dish.main_protein, 'kylling');
  assert.equal(dish.effort, 'hurtig');
});
