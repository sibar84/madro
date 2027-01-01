// Finder opskrifter på en ret hos danske opskriftssider (Mambeno, Madbanditten m.fl.).
//
// Kaldes af appen med { household_id, query }, hvor query er rettens navn eller en
// vare på tilbud. Claude søger kun på de kendte sider. Svaret er højst fire links
// med titel og side. Madro gemmer ingenting her: familien vælger et link, og så
// henter import-recipe opskriften, som før.

import Anthropic from 'npm:@anthropic-ai/sdk@1.3.0';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

import { cleanQuery, SITES, toSuggestions } from './sites.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const INSTRUCTIONS =
  'Du hjælper en dansk familie med at finde en opskrift til aftensmad. Søg efter opskrifter på retten, ' +
  'som brugeren skriver, på de danske opskriftssider, du har adgang til. Søg på dansk, gerne to gange med ' +
  'forskellige ord. Svar derefter med én kort sætning. Opfind aldrig links.';

type Result = { title?: string | null; url?: string | null };

async function search(apiKey: string, query: string): Promise<Result[]> {
  const client = new Anthropic({ apiKey });
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: 'user', content: `Find opskrifter på: ${query}` }];
  const results: Result[] = [];
  // En søgning kan blive sat på pause. Så sendes svaret tilbage én gang, og serveren fortsætter.
  for (let turn = 0; turn < 2; turn++) {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-6',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: INSTRUCTIONS,
      tools: [
        {
          type: 'web_search_20260318',
          name: 'web_search',
          max_uses: 3,
          allowed_domains: SITES.map((s) => s.domain),
          user_location: { type: 'approximate', country: 'DK' },
        },
      ],
      messages,
    });
    for (const block of response.content) {
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content) if (r.type === 'web_search_result') results.push({ title: r.title, url: r.url });
      }
    }
    if (response.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: response.content });
  }
  return results;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const body = await req.json().catch(() => ({}));
  const query = cleanQuery(body.query);
  if (typeof body.household_id !== 'string' || !query) return json({ error: 'invalid_request' }, 400);

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth.user) return json({ error: 'not_authenticated' }, 401);

  const { data: member } = await admin
    .from('memberships')
    .select('user_id')
    .eq('household_id', body.household_id)
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (!member) return json({ error: 'not_found' }, 404);

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return json({ error: 'not_configured' }, 503);

  try {
    const suggestions = toSuggestions(await search(apiKey, query));
    return json({ suggestions });
  } catch (e) {
    console.error('find-recipes', e instanceof Error ? e.message : e);
    return json({ error: 'search_failed' }, 502);
  }
});
