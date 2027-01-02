#!/bin/sh
# Netlify-bygning: offentlige sider plus webversionen af appen under /app/.
set -eu

rm -rf _site
mkdir -p _site
cp -r index.html prototype pitch brand _site/

# Supabase-adressen og den offentlige anon/publishable-nøgle sættes som
# miljøvariabler i Netlify. Hemmelige nøgler hører aldrig hjemme her.
if [ -z "${EXPO_PUBLIC_SUPABASE_URL:-}" ] || [ -z "${EXPO_PUBLIC_SUPABASE_ANON_KEY:-}" ]; then
  echo "EXPO_PUBLIC_SUPABASE_URL og EXPO_PUBLIC_SUPABASE_ANON_KEY mangler i Netlify. Appen bygges ikke."
  exit 1
fi

case "$EXPO_PUBLIC_SUPABASE_URL" in
  *"<"* | *">"*)
    echo "EXPO_PUBLIC_SUPABASE_URL er stadig eksemplet. Sæt projektets rigtige Project URL ind i Netlify."
    exit 1
    ;;
  https://*) ;;
  *)
    echo "EXPO_PUBLIC_SUPABASE_URL skal starte med https:// (fx https://<ref>.supabase.co). Ret værdien i Netlify."
    exit 1
    ;;
esac

cd apps/madro
npm ci
# Tree shaking fjerner ubrugt kode fra pakkerne (især Sentry og Supabase): 3,5 MB -> 2,7 MB,
# 905 -> 745 KB gzip (målt 2027-01-01). Slå de to linjer fra, hvis webappen opfører sig mærkeligt.
EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1 EXPO_UNSTABLE_TREE_SHAKING=1 \
  npx expo export --platform web --output-dir ../../_site/app

# Appen er på dansk. Expo skriver lang="en" i skabelonen, så skærmlæsere læste
# dansk med engelsk udtale, og lange ord blev ikke delt med bindestreg.
sed -i 's/<html lang="en"/<html lang="da"/' ../../_site/app/index.html
grep -q '<html lang="da"' ../../_site/app/index.html
