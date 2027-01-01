/**
 * Illustrationssproget "Snit": grøntsager skåret igennem og lagt på en tallerken.
 * Overført fra prototypen (v15/v16). Samme rettenavn giver altid samme tallerken.
 *
 * Filen må ikke importere andre filer, så testene kan køre direkte i Node.
 */

export type SliceKind =
  | 'roedbede'
  | 'gulerod'
  | 'agurk'
  | 'citron'
  | 'tomat'
  | 'loeg'
  | 'kartoffel'
  | 'kylling'
  | 'laks'
  | 'frikadelle'
  | 'dild'
  | 'pasta'
  | 'tortilla'
  | 'ris'
  | 'salat';

export type PlacedSlice = { kind: SliceKind; x: number; y: number; r: number; rot: number };

/** Tilfældige tal ud fra et frø, så tegningen er den samme hver gang. */
export function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const DAY_VEGS: SliceKind[] = ['gulerod', 'kartoffel', 'tomat', 'loeg', 'agurk', 'citron', 'roedbede'];

/** Dagens vigtigste grøntsag ud fra rettens navn, til dagssnittet i ugen. */
export function vegFor(name: string): SliceKind {
  const s = name.toLowerCase();
  if (/kartof/.test(s)) return 'kartoffel';
  if (/torsk|fisk|laks|rødspætte|citron/.test(s)) return 'citron';
  if (/taco|tomat|pizza|lasagne|pasta|spaghetti|bolognese/.test(s)) return 'tomat';
  if (/suppe|linse|løg/.test(s)) return 'loeg';
  if (/kylling|wok|karry|rodfrugt|gulerod|gulerød/.test(s)) return 'gulerod';
  if (/steg|rødbede|frikadelle|mørbrad|flæsk/.test(s)) return 'roedbede';
  if (/rest|rugbrød|salat|agurk|ærter/.test(s)) return 'agurk';
  return DAY_VEGS[hash(s) % DAY_VEGS.length];
}

/** Hvad der ligger på tallerkenen: hovedet i midten og tilbehør rundt om. */
export function dishParts(name: string): { main: SliceKind[]; side: [SliceKind, number][] } {
  const s = name.toLowerCase();
  const main: SliceKind[] = [];
  const side: [SliceKind, number][] = [];
  const has = (r: RegExp) => r.test(s);
  const add = (k: SliceKind, c: number) => side.push([k, c]);

  if (has(/frikadelle/)) main.push('frikadelle', 'frikadelle', 'frikadelle');
  else if (has(/laks|torsk|fisk|rødspætte|sej\b/)) main.push('laks');
  else if (has(/kylling/)) main.push('kylling', 'kylling');
  else if (has(/taco|tortilla|wrap|burrito/)) main.push('tortilla', 'tortilla');
  else if (has(/pasta|spaghetti|lasagne|nudl|fusilli|pizza/)) main.push('pasta');
  else if (has(/\bris\b|karry|risotto/)) main.push('ris');
  else if (has(/okse|hakket|steg|mørbrad|flæsk|svin|kød|bøf|nakke|lam/)) main.push('kylling');

  if (has(/kartof/)) add('kartoffel', 3);
  if (has(/rodfrugt/)) {
    add('gulerod', 4);
    add('roedbede', 2);
  } else if (has(/gulerød|gulerod|wok|karry|suppe/)) add('gulerod', 3);
  if (has(/rødbede|steg/)) add('roedbede', 3);
  if (has(/tomat|taco|pasta|lasagne|pizza|spaghetti|oksekød|bolognese/)) add('tomat', 2);
  if (has(/løg|suppe|linse|taco|steg/)) add('loeg', 2);
  if (has(/agurk|taco|salat|rugbrød|rest/)) add('agurk', 2);
  if (has(/laks|torsk|fisk|citron/)) add('citron', 1);
  if (has(/dild|persille|laks|torsk|fisk|kartof|spinat|broccoli|ærter/)) add('dild', 3);
  if (has(/salat|taco/)) add('salat', 1);
  if (has(/spinat|broccoli|ærter|grønt/)) add('agurk', 2);
  if (!side.length) {
    add('gulerod', 2);
    add('dild', 2);
  }
  if (!main.length && side.length < 4) {
    add('kartoffel', 2);
    add('agurk', 2);
  }
  return { main, side };
}

const SIZES: Record<SliceKind, number> = {
  kylling: 15,
  pasta: 22,
  tortilla: 16,
  frikadelle: 11,
  gulerod: 6.2,
  roedbede: 6.8,
  kartoffel: 7,
  dild: 6,
  tomat: 6.4,
  loeg: 6.2,
  agurk: 6.2,
  citron: 8,
  salat: 8,
  laks: 12,
  ris: 16,
};

/** Tallerkenens radius i et 100 × 100-felt med midten i (50, 50). */
export const PLATE_RADIUS = 46;
const FOOD_RADIUS = 36;

/** Lægger rettens snit på tallerkenen uden at de overlapper for meget. Koordinater er i forhold til midten. */
export function layoutPlate(name: string): PlacedSlice[] {
  const dish = dishParts(name);
  const rnd = mulberry(hash(name));
  const items: PlacedSlice[] = [];
  const placed: { x: number; y: number; r: number }[] = [];

  dish.main.forEach((kind, i) => {
    const r = SIZES[kind];
    const n = dish.main.length;
    const a = rnd() * 6.28 + (i * 6.283) / n;
    const d = n > 1 ? r * 0.75 : 0;
    const x = Math.cos(a) * d - 6;
    const y = Math.sin(a) * d - 4;
    placed.push({ x, y, r });
    items.push({ kind, x, y, r, rot: rnd() * 360 });
  });

  for (const [kind, count] of dish.side) {
    for (let c = 0; c < count; c++) {
      const r = SIZES[kind];
      for (let t = 0; t < 220; t++) {
        const a = rnd() * Math.PI * 2;
        const d = Math.sqrt(rnd()) * (FOOD_RADIUS - r * 0.7);
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        if (placed.every((p) => Math.hypot(p.x - x, p.y - y) > (p.r + r) * 0.82)) {
          placed.push({ x, y, r });
          items.push({ kind, x, y, r, rot: rnd() * 360 });
          break;
        }
      }
    }
  }
  return items;
}
