import { assertEquals } from 'jsr:@std/assert@1';

import { filesIn, parseRequest } from './request.ts';

const ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

Deno.test('kontosletning kræver ikke andet', () => {
  assertEquals(parseRequest({ what: 'account' }), { what: 'account' });
});

Deno.test('husstandssletning kræver et gyldigt id', () => {
  assertEquals(parseRequest({ what: 'household', household_id: ID }), { what: 'household', household_id: ID });
  assertEquals(parseRequest({ what: 'household' }), null);
  assertEquals(parseRequest({ what: 'household', household_id: "x' or 1=1" }), null);
});

Deno.test('ukendte ønsker afvises', () => {
  assertEquals(parseRequest(null), null);
  assertEquals(parseRequest('account'), null);
  assertEquals(parseRequest({ what: 'everything' }), null);
});

Deno.test('alle sider i mappen tages med', async () => {
  const all = Array.from({ length: 5 }, (_, i) => ({ name: `${i}.jpg` }));
  const paths = await filesIn(ID, async (_folder, offset) => all.slice(offset, offset + 2), 2);
  assertEquals(paths, all.map((f) => `${ID}/${f.name}`));
});

Deno.test('en tom mappe giver ingen stier', async () => {
  assertEquals(await filesIn(ID, async () => []), []);
});
