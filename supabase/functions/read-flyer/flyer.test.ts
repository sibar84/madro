import { assertEquals } from 'jsr:@std/assert@1';

import { flyerPeriod, isPdf, pdfLinkIn, toBase64, mayReadFlyers, toOfferRows } from './flyer.ts';

const offer = (product: string, price: number, extra: Record<string, unknown> = {}) => ({
  product,
  price,
  normal_price: null,
  unit: null,
  sure: true,
  ...extra,
});

Deno.test('perioden tages fra avisen og begrænses', () => {
  assertEquals(flyerPeriod({ valid_from: '2027-01-02', valid_to: '2027-01-08', offers: [] }, '2027-01-01'), {
    valid_from: '2027-01-02',
    valid_to: '2027-01-08',
  });
  // Uden datoer: en uge fra i dag.
  assertEquals(flyerPeriod({ valid_from: null, valid_to: null, offers: [] }, '2027-01-01'), {
    valid_from: '2027-01-01',
    valid_to: '2027-01-07',
  });
  // Meget lang periode skæres til tre uger.
  assertEquals(flyerPeriod({ valid_from: '2027-01-01', valid_to: '2027-06-01', offers: [] }, '2027-01-01')?.valid_to, '2027-01-22');
});

Deno.test('en gammel avis eller en langt ude i fremtiden bruges ikke', () => {
  assertEquals(flyerPeriod({ valid_from: '2026-12-20', valid_to: '2026-12-27', offers: [] }, '2027-01-01'), null);
  assertEquals(flyerPeriod({ valid_from: '2027-03-01', valid_to: '2027-03-07', offers: [] }, '2027-01-01'), null);
});

Deno.test('kun sikre linjer med en rigtig pris bliver til tilbud, uden dubletter', () => {
  const period = { valid_from: '2027-01-02', valid_to: '2027-01-08' };
  const rows = toOfferRows(
    {
      valid_from: null,
      valid_to: null,
      offers: [
        offer('  Hakket oksekød 8-12 %,   500 g ', 35, { normal_price: 50, unit: '500 g' }),
        offer('Hakket oksekød 8-12 %, 500 g', 35),
        offer('Laks', 0),
        offer('Kyllingebryst', 49, { sure: false }),
        offer('Mælk', 10, { normal_price: 8 }),
        offer('', 12),
      ],
    },
    period,
  );
  assertEquals(rows, [
    { product: 'Hakket oksekød 8-12 %, 500 g', price: 35, normal_price: 50, unit: '500 g', ...period },
    { product: 'Mælk', price: 10, normal_price: null, unit: null, ...period },
  ]);
});

Deno.test('avissiden linker til en PDF', () => {
  const base = new URL('https://kaede.dk/avis/');
  assertEquals(pdfLinkIn('<a href="/filer/uge1.pdf?v=2&amp;x=1">Avis</a>', base)?.toString(), 'https://kaede.dk/filer/uge1.pdf?v=2&x=1');
  assertEquals(pdfLinkIn('<a href="http://kaede.dk/uge1.pdf">Avis</a><a href="uge1b.pdf">', base)?.toString(), 'https://kaede.dk/avis/uge1b.pdf');
  assertEquals(pdfLinkIn('<a href="/side">Ingen</a>', base), null);
});

Deno.test('PDF genkendes på typen eller de første bytes', () => {
  assertEquals(isPdf('application/pdf', new Uint8Array()), true);
  assertEquals(isPdf('application/octet-stream', new TextEncoder().encode('%PDF-1.7')), true);
  assertEquals(isPdf('text/html', new TextEncoder().encode('<html>')), false);
  assertEquals(toBase64(new TextEncoder().encode('Madro')), 'TWFkcm8=');
});

Deno.test('kun testfamilien må få læst aviser', () => {
  const list = ' 11111111-1111-1111-1111-111111111111, Far@Test.dk , ikke-noget';
  assertEquals(mayReadFlyers(list, '11111111-1111-1111-1111-111111111111', null), true);
  assertEquals(mayReadFlyers(list, '22222222-2222-2222-2222-222222222222', 'far@test.dk'), true);
  assertEquals(mayReadFlyers(list, '22222222-2222-2222-2222-222222222222', 'mor@test.dk'), false);
  assertEquals(mayReadFlyers(list, '22222222-2222-2222-2222-222222222222', 'ikke-noget'), false);
  assertEquals(mayReadFlyers(undefined, '11111111-1111-1111-1111-111111111111', 'far@test.dk'), false);
});
