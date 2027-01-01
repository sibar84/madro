// Kopierer logofilerne fra /brand/logo ind i appen som tekst, så de kan vises med react-native-svg.
// Filerne bruges uændret; kun c2pa-metadata fjernes. Kør: node scripts/sync-logo.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, '../../../brand/logo');
const target = join(here, '../src/components/brand/logo-files.ts');

const variants = ['vandret', 'stablet', 'symbol', 'symbol-lille'];
const schemes = ['lys', 'mork'];

let out =
  '// Genereret af scripts/sync-logo.mjs fra /brand/logo. Ret ikke i hånden.\n' +
  '\nexport const LogoFiles = {\n';
for (const v of variants) {
  out += `  '${v}': {\n`;
  for (const s of schemes) {
    const svg = readFileSync(join(source, `madro-${v}-${s}.svg`), 'utf8')
      .replace(/<metadata>[\s\S]*?<\/metadata>/g, '')
      .replace(/\s+xmlns:c2pa="[^"]*"/, '')
      .trim();
    const [, , , w, h] = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/);
    out += `    ${s}: { ratio: ${(Number(w) / Number(h)).toFixed(4)}, xml: ${JSON.stringify(svg)} },\n`;
  }
  out += '  },\n';
}
out += '} as const;\n\nexport type LogoVariant = keyof typeof LogoFiles;\n';
writeFileSync(target, out);
console.log('Skrev', target);
