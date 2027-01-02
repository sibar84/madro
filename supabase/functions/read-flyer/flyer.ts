// Regler for at læse en tilbudsavis. Rene funktioner, så de kan testes uden net.

import { safeUrl } from '../_shared/net.ts';

export type ReadOffer = {
  product: string;
  price: number;
  normal_price: number | null;
  unit: string | null;
  sure: boolean;
};

export type ReadFlyer = {
  valid_from: string | null;
  valid_to: string | null;
  offers: ReadOffer[];
};

export type OfferRow = {
  product: string;
  price: number;
  normal_price: number | null;
  unit: string | null;
  valid_from: string;
  valid_to: string;
};

export const MAX_OFFERS = 400;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const clean = (s: unknown, max: number): string | null => {
  if (typeof s !== 'string') return null;
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length === 0 ? null : t.slice(0, max);
};

const money = (n: unknown): number | null =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null;

/**
 * Perioden, avisen gælder. Er der ingen datoer, regnes med en uge fra i dag.
 * Giver null, hvis avisen er udløbet, så en gammel avis aldrig bruges.
 */
export function flyerPeriod(read: ReadFlyer, today: string): { valid_from: string; valid_to: string } | null {
  let from = read.valid_from && ISO.test(read.valid_from) ? read.valid_from : today;
  let to = read.valid_to && ISO.test(read.valid_to) ? read.valid_to : addDays(from, 6);
  if (to < from) [from, to] = [to, from];
  if (to < today) return null;
  // Tabellen tillader højst 60 dage. En avis gælder sjældent over to uger.
  if (to > addDays(from, 21)) to = addDays(from, 21);
  // En avis, der først gælder om mere end to uger, er nok en fejllæsning.
  if (from > addDays(today, 14)) return null;
  return { valid_from: from, valid_to: to };
}

/**
 * Kun sikre linjer med en rigtig pris bliver til tilbud. Usikre linjer springes
 * over, så planen aldrig bygger på et gæt. Samme vare tages kun én gang.
 */
export function toOfferRows(read: ReadFlyer, period: { valid_from: string; valid_to: string }): OfferRow[] {
  const seen = new Set<string>();
  const rows: OfferRow[] = [];
  for (const o of read.offers ?? []) {
    if (!o || o.sure !== true) continue;
    const product = clean(o.product, 120);
    const price = money(o.price);
    if (!product || price === null) continue;
    let normal = money(o.normal_price);
    if (normal !== null && normal <= price) normal = null;
    const key = `${product.toLowerCase()}|${price}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ product, price, normal_price: normal, unit: clean(o.unit, 40), ...period });
    if (rows.length >= MAX_OFFERS) break;
  }
  return rows;
}

/**
 * Den første PDF, siden linker til. Mange kæder har en avisside med et link til
 * ugens PDF. Links til "naeste uge" foretrækkes ikke: den første er normalt den aktuelle.
 */
export function pdfLinkIn(html: string, base: URL): URL | null {
  const re = /href\s*=\s*["']([^"'#]+\.pdf(?:\?[^"'#]*)?)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const url = safeUrl(new URL(m[1].replace(/&amp;/g, '&'), base).toString());
      if (url) return url;
    } catch {
      // Et ugyldigt link springes over.
    }
  }
  return null;
}

export const isPdf = (type: string, bytes: Uint8Array): boolean =>
  type.includes('application/pdf') ||
  (bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46);

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) s += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(s);
}

/**
 * Hvem der må få læst aviser, fra hemmeligheden FLYER_TESTERS: husstands-id'er
 * og e-mailadresser, adskilt af komma. Alle andre får "ikke slået til endnu".
 */
export function mayReadFlyers(value: string | undefined, householdId: string, email: string | null | undefined): boolean {
  const list = (value ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[0-9a-f-]{36}$/.test(s) || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
  return list.includes(householdId.toLowerCase()) || (!!email && list.includes(email.trim().toLowerCase()));
}
