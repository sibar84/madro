// De danske opskriftssider, Madro søger på, og regler for svarene.
// Madro gemmer kun links. Opskriften hentes først, når familien vælger den.

export const SITES: { domain: string; name: string }[] = [
  { domain: 'mambeno.dk', name: 'Mambeno' },
  { domain: 'madbanditten.dk', name: 'Madbanditten' },
  { domain: 'valdemarsro.dk', name: 'Valdemarsro' },
  { domain: 'arla.dk', name: 'Arla' },
  { domain: 'madensverden.dk', name: 'Madens Verden' },
  { domain: 'dk-kogebogen.dk', name: 'DK-kogebogen' },
];

export type Suggestion = { title: string; url: string; site: string };

export const MAX_SUGGESTIONS = 4;

/** Siden, adressen hører til, hvis det er en af de kendte. */
export function siteOf(url: string): string | null {
  let host: string;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return null;
    host = u.hostname.toLowerCase();
  } catch {
    return null;
  }
  const site = SITES.find((s) => host === s.domain || host.endsWith(`.${s.domain}`));
  return site?.name ?? null;
}

/** Ligner adressen en enkelt opskrift og ikke en forside, en kategori eller en søgning? */
export function looksLikeRecipe(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const path = u.pathname.replace(/\/+$/, '').toLowerCase();
  if (path.split('/').filter(Boolean).length === 0) return false;
  if (u.search.includes('s=') || u.search.includes('q=') || u.search.includes('query=')) return false;
  return !/(\/(category|kategori|kategorier|tag|tags|search|soeg|søg|page|author|forfatter)(\/|$))/.test(path);
}

const cleanTitle = (t: string): string =>
  t
    .replace(/\s*[|–-]\s*(Mambeno|Madbanditten|Valdemarsro|Arla|Madens Verden|DK-kogebogen)[^|–-]*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

/** Søgeresultaterne som forslag: kun kendte sider, kun opskrifter, ingen dubletter, højst fire, gerne fra forskellige sider. */
export function toSuggestions(results: { title?: string | null; url?: string | null }[]): Suggestion[] {
  const seen = new Set<string>();
  const all: Suggestion[] = [];
  for (const r of results) {
    if (!r?.url) continue;
    const site = siteOf(r.url);
    if (!site || !looksLikeRecipe(r.url)) continue;
    const key = r.url.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    all.push({ title: cleanTitle(r.title ?? '') || site, url: r.url, site });
  }
  // Én fra hver side først, så familien får forskellige bud.
  const first: Suggestion[] = [];
  const rest: Suggestion[] = [];
  const sites = new Set<string>();
  for (const s of all) (sites.has(s.site) ? rest : first).push(s), sites.add(s.site);
  return [...first, ...rest].slice(0, MAX_SUGGESTIONS);
}

/** Det, der søges på: rettens navn, gjort kort og uden tegn, der kan misbruges. */
export function cleanQuery(q: unknown): string | null {
  if (typeof q !== 'string') return null;
  const t = q.replace(/[^\p{L}\p{N} ,.'&-]/gu, ' ').replace(/\s+/g, ' ').trim();
  return t.length < 2 ? null : t.slice(0, 80);
}
