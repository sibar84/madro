// Læser ugens tilbudsavis for én butik og gemmer tilbuddene som husstandens egne.
//
// Kaldes af appen med { household_id, source_id }. Kilden er et link, familien har
// gemt: enten selve PDF'en eller den side, der linker til den. Claude læser avisen
// og svarer med vare, pris, normalpris, enhed og periode. Kun sikre linjer gemmes,
// og kun fakta: ingen billeder eller tekster fra avisen. Læses samme avis igen,
// erstattes dens tilbud.
//
// Indtil der er en licens eller en juridisk vurdering, virker funktionen kun for
// husstande eller brugere i hemmeligheden FLYER_TESTERS (testfamilien).

import Anthropic from 'npm:@anthropic-ai/sdk@1.3.0';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

import { fetchBytes, safeUrl } from '../_shared/net.ts';
import { flyerPeriod, isPdf, mayReadFlyers, pdfLinkIn, toBase64, toOfferRows, type ReadFlyer } from './flyer.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const MAX_PDF = 24_000_000;
const MAX_HTML = 3_000_000;
const AGENT = 'Madro tilbudslæser (familiens egen madplan)';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const SCHEMA = {
  type: 'object',
  properties: {
    valid_from: { type: ['string', 'null'], description: 'Første dag avisen gælder, YYYY-MM-DD' },
    valid_to: { type: ['string', 'null'], description: 'Sidste dag avisen gælder, YYYY-MM-DD' },
    offers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          product: { type: 'string' },
          price: { type: 'number' },
          normal_price: { type: ['number', 'null'] },
          unit: { type: ['string', 'null'] },
          sure: { type: 'boolean' },
        },
        required: ['product', 'price', 'normal_price', 'unit', 'sure'],
        additionalProperties: false,
      },
    },
  },
  required: ['valid_from', 'valid_to', 'offers'],
  additionalProperties: false,
};

const instructions = (store: string, today: string) =>
  `Du får en dansk tilbudsavis fra ${store}. I dag er det ${today}. Skriv de fakta af, der står i avisen, og intet andet.\n` +
  '- valid_from og valid_to: perioden avisen gælder, som datoer (YYYY-MM-DD). Står der kun ugedage, så regn dem ud fra i dag. Står der ingen periode, så null.\n' +
  '- offers: én linje pr. tilbud på mad, drikke og husholdningsvarer. Spring tøj, elektronik, møbler og lignende over.\n' +
  '- product: varen kort, som den står, med sort og vægt eller fedtprocent, fx "Hakket oksekød 8-12 %, 500 g".\n' +
  '- price: tilbudsprisen i kroner for den mængde, der står. normal_price: før-prisen eller "spar"-prisen lagt til, hvis den står der, ellers null.\n' +
  '- unit: mængden eller fx "pr. kg", "2 stk.", "medlemspris". Ellers null.\n' +
  '- sure: true kun når vare og pris står tydeligt. Er prisen "flere for", "fra" eller uklar, eller er du i tvivl, så false.\n' +
  'Opfind aldrig en pris eller vare. Er det ikke en tilbudsavis, så svar med en tom liste.';

type Content = Anthropic.Beta.Messages.BetaContentBlockParam;

async function readWithClaude(apiKey: string, content: Content[], store: string, today: string): Promise<ReadFlyer | null> {
  const client = new Anthropic({ apiKey });
  const response = await client.beta.messages
    .stream({
      model: 'claude-opus-5-6',
      max_tokens: 32000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: instructions(store, today),
      messages: [{ role: 'user', content }],
    })
    .finalMessage();
  if (response.stop_reason !== 'end_turn') {
    console.error('read-flyer stop', response.stop_reason);
    return null;
  }
  const text = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
  return JSON.parse(text) as ReadFlyer;
}

/** Henter avisen. En side uden PDF læses som tekst, hvis den ikke linker til en. */
async function flyerContent(url: URL): Promise<Content[] | null> {
  const first = await fetchBytes(url, { accept: 'application/pdf,text/html;q=0.9', agent: AGENT, maxBytes: MAX_PDF });
  if (!first) return null;
  let file = first;
  if (!isPdf(first.type, first.bytes)) {
    if (first.bytes.length > MAX_HTML) return null;
    const html = new TextDecoder().decode(first.bytes);
    const link = pdfLinkIn(html, first.url);
    const pdf = link ? await fetchBytes(link, { accept: 'application/pdf', agent: AGENT, maxBytes: MAX_PDF }) : null;
    if (!pdf || !isPdf(pdf.type, pdf.bytes)) {
      const text = html
        .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60000);
      return text.length < 200 ? null : [{ type: 'text', text }];
    }
    file = pdf;
  }
  return [
    { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: toBase64(file.bytes) } },
    { type: 'text', text: 'Her er avisen.' },
  ];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const body = await req.json().catch(() => ({}));
  if (typeof body.household_id !== 'string' || typeof body.source_id !== 'string') {
    return json({ error: 'invalid_request' }, 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth.user) return json({ error: 'not_authenticated' }, 401);

  const { data: member } = await admin
    .from('memberships')
    .select('role')
    .eq('household_id', body.household_id)
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (!member) return json({ error: 'not_found' }, 404);
  if (member.role !== 'owner' && member.role !== 'adult') return json({ error: 'forbidden' }, 403);

  if (!mayReadFlyers(Deno.env.get('FLYER_TESTERS'), body.household_id, auth.user.email)) {
    return json({ error: 'not_enabled' }, 403);
  }

  const { data: source } = await admin
    .from('flyer_sources')
    .select('id, store, url')
    .eq('id', body.source_id)
    .eq('household_id', body.household_id)
    .maybeSingle();
  if (!source) return json({ error: 'not_found' }, 404);

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return json({ error: 'not_configured' }, 503);

  const finish = async (status: string, count: number) => {
    await admin
      .from('flyer_sources')
      .update({ last_read_at: new Date().toISOString(), last_status: status, last_count: count })
      .eq('id', source.id);
  };

  const url = safeUrl(source.url);
  let content: Content[] | null = null;
  try {
    content = url ? await flyerContent(url) : null;
  } catch (e) {
    console.error('read-flyer hent', e instanceof Error ? e.message : e);
  }
  if (!content) {
    await finish('unreachable', 0);
    return json({ error: 'page_unreachable' }, 422);
  }

  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
  let read: ReadFlyer | null = null;
  try {
    read = await readWithClaude(apiKey, content, source.store, today);
  } catch (e) {
    console.error('read-flyer claude', e instanceof Error ? e.message : e);
  }
  if (!read) {
    await finish('failed', 0);
    return json({ error: 'read_failed' }, 422);
  }

  const period = flyerPeriod(read, today);
  if (!period) {
    await finish('old_flyer', 0);
    return json({ error: 'old_flyer' }, 422);
  }
  const rows = toOfferRows(read, period);
  if (rows.length === 0) {
    await finish('no_offers', 0);
    return json({ error: 'no_offers' }, 422);
  }

  // Avisens gamle tilbud erstattes af de nye.
  const { error: delError } = await admin.from('offers').delete().eq('flyer_source_id', source.id);
  const { error: insError } = delError
    ? { error: delError }
    : await admin.from('offers').insert(
        rows.map((r) => ({
          ...r,
          household_id: body.household_id,
          source: 'family',
          store: source.store,
          flyer_source_id: source.id,
          created_by: auth.user!.id,
        })),
      );
  if (insError) {
    console.error('read-flyer gem', insError.message);
    await finish('failed', 0);
    return json({ error: 'save_failed' }, 500);
  }

  await finish('ok', rows.length);
  return json({ count: rows.length, ...period });
});
