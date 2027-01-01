// Sletter brugerens konto, eller husstanden, hvis brugeren er ejer.
//
// Kaldes af appen med { what: 'account' } eller { what: 'household', household_id }.
// Funktionen tjekker selv brugerens login. Databasefunktionerne afgør, hvad der
// slettes, og om brugeren må. Bagefter fjernes de slettede husstandes
// kvitteringsbilleder i lageret, og ved kontosletning til sidst selve login-kontoen.
// Service-nøglen findes kun her og aldrig i appen.

import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

import { filesIn, parseRequest } from './request.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PAGE = 100;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const request = parseRequest(await req.json().catch(() => null));
  if (!request) return json({ error: 'invalid_request' }, 400);

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth.user) return json({ error: 'not_authenticated' }, 401);
  const userId = auth.user.id;

  // 1. Databasen. Fejler noget her, er intet slettet.
  const { data: deleted, error } =
    request.what === 'household'
      ? await admin.rpc('delete_household_as', { p_user: userId, p_household: request.household_id })
      : await admin.rpc('delete_account_data', { p_user: userId });
  if (error) {
    if (error.message === 'not_allowed') return json({ error: 'not_allowed' }, 403);
    console.error('delete-account: database', error.message);
    return json({ error: 'failed' }, 500);
  }
  const households: string[] = Array.isArray(deleted) ? deleted : deleted ? [deleted] : [];

  // 2. Kvitteringsbillederne. Husstanden findes ikke længere, så ingen andre
  //    end service-nøglen kan se dem. Et svigt logges, men stopper ikke sletningen.
  for (const household of households) {
    try {
      const paths = await filesIn(
        household,
        async (folder, offset) => {
          const { data, error } = await admin.storage.from('receipts').list(folder, { limit: PAGE, offset });
          if (error) throw error;
          return data ?? [];
        },
        PAGE,
      );
      for (let i = 0; i < paths.length; i += PAGE) {
        const { error } = await admin.storage.from('receipts').remove(paths.slice(i, i + PAGE));
        if (error) throw error;
      }
    } catch (e) {
      console.error('delete-account: billeder i', household, e instanceof Error ? e.message : e);
    }
  }

  // 3. Login-kontoen. Resten af brugerens rækker (indstillinger, feedback) følger med.
  if (request.what === 'account') {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      console.error('delete-account: login', error.message);
      return json({ error: 'failed' }, 500);
    }
  }

  return json({ deleted: request.what });
});
