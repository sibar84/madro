import { assertEquals } from 'jsr:@std/assert@1';

import { cleanQuery, looksLikeRecipe, siteOf, toSuggestions } from './sites.ts';

Deno.test('kun de kendte sider over https', () => {
  assertEquals(siteOf('https://www.mambeno.dk/opskrift/boller-i-karry'), 'Mambeno');
  assertEquals(siteOf('https://madbanditten.dk/lasagne/'), 'Madbanditten');
  assertEquals(siteOf('http://madbanditten.dk/lasagne/'), null);
  assertEquals(siteOf('https://ondmambeno.dk/x'), null);
  assertEquals(siteOf('https://example.com/mambeno.dk'), null);
});

Deno.test('forsider, kategorier og søgninger er ikke opskrifter', () => {
  assertEquals(looksLikeRecipe('https://madbanditten.dk/'), false);
  assertEquals(looksLikeRecipe('https://madbanditten.dk/kategori/aftensmad/'), false);
  assertEquals(looksLikeRecipe('https://madbanditten.dk/?s=lasagne'), false);
  assertEquals(looksLikeRecipe('https://madbanditten.dk/lasagne/'), true);
});

Deno.test('forslag: forskellige sider først, ingen dubletter, højst fire', () => {
  const s = toSuggestions([
    { title: 'Lasagne | Madbanditten', url: 'https://madbanditten.dk/lasagne/' },
    { title: 'Lasagne', url: 'https://madbanditten.dk/lasagne' },
    { title: 'Hurtig lasagne - Madbanditten', url: 'https://madbanditten.dk/hurtig-lasagne/' },
    { title: 'Nem lasagne', url: 'https://www.valdemarsro.dk/lasagne/' },
    { title: 'Forsiden', url: 'https://www.mambeno.dk/' },
    { title: 'Fremmed', url: 'https://example.com/lasagne' },
    { title: 'Lasagne med spinat', url: 'https://www.mambeno.dk/opskrift/lasagne-spinat' },
    { title: 'Lasagne 3', url: 'https://www.arla.dk/opskrifter/lasagne/' },
  ]);
  assertEquals(s.map((x) => x.site), ['Madbanditten', 'Valdemarsro', 'Mambeno', 'Arla']);
  assertEquals(s[0].title, 'Lasagne');
});

Deno.test('søgeord renses', () => {
  assertEquals(cleanQuery('  Boller i karry <script>  '), 'Boller i karry script');
  assertEquals(cleanQuery('x'), null);
  assertEquals(cleanQuery(42), null);
});
