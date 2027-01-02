/**
 * Laver en ny ret til husstanden ud fra en opskrift, Madro har fundet til en vare
 * på tilbud. Samme regler som startkataloget (supabase/catalog/build.py), så
 * regelmotoren kan bruge retten som alle andre: hovedprotein, allergener og
 * nøgleingredienser til tilbudsmatch.
 *
 * Filen må ikke importere andre filer, så testene kan køre direkte i Node.
 */

export type NewDishInput = {
  title: string;
  ingredients: string[];
  steps: { text: string; timer_seconds: number | null }[];
};

export type NewDish = {
  name: string;
  main_protein: string;
  protein_tags: string[];
  ingredients: string[];
  allergens: string[];
  kid_friendly: 'ja' | 'delvist';
  effort: 'hurtig' | 'mellem' | 'lang';
};

// Rækkefølgen bestemmer hovedproteinet, som i startkataloget.
const PROTEINS: [string, RegExp][] = [
  ['kylling', /kylling|høns|chicken/],
  ['okse', /okse/],
  ['lam', /\blam(me)?\b/],
  ['svin', /svin|mørbrad|kotelet|flæsk|spareribs|skinke|bacon|pølse|medister|chorizo/],
  ['hakket', /hakket|kødbolle|\bkød\b|fars\b/],
  ['laks', /laks/],
  ['fisk', /fisk|\btun\b|tunbøf|kuller|torsk|rødspætte|sej\b/],
  ['skaldyr', /reje|musling/],
  ['and', /^and\b|andebryst|andelår/],
  ['aeg', /\bæg\b/],
];

// Bevidst forsigtig: hellere ét allergen for meget end ét for lidt. En opskrift fra
// nettet har hele ingredienslisten, så reglerne ser på alle linjerne.
const ALLERGENS: [string, RegExp][] = [
  ['jordnoedder', /peanut|jordnød/],
  ['noedder', /nød|cashew|mandel|hasselnød|pistacie|pekan/],
  ['skaldyr', /reje|musling|hummer|krabbe/],
  ['bloeddyr', /blæksprutte|musling|snegl/],
  ['fisk', /fisk|laks|\btun|kuller|torsk|ansjos|fiskesauce|sej\b|rødspætte/],
  ['aeg', /\bæg|mayo|remoulade|pasta fresca|æggeblomme|æggehvide/],
  ['maelk', /fløde|\bost\b|oste|parmesan|smør|yoghurt|mælk|creme|cheddar|feta|mozzarella|mascarpone|ricotta|skyr|kvark|bechamel/],
  ['gluten', /\bmel\b|hvede|pasta|spaghetti|lasagne|nudle|brød|bolle|pizza|tortilla|wrap|rasp|bulgur|couscous|pita|burger|soja|\bbyg\b|rug|spelt|panko|tortellini|orzo/],
  ['soja', /soja|edamame|teriyaki|tofu|miso/],
  ['sesam', /sesam|tahin/],
  ['sennep', /sennep|dijon|remoulade/],
  ['selleri', /selleri|bouillon|fond\b/],
  ['sulfit', /hvidvin|rødvin|\bvin\b|eddike/],
];

/** Varen på skiltet uden vægt, procent og pris: "Hakket oksekød 8-12 %, 500 g" bliver "Hakket oksekød". */
export function offerKey(product: string): string {
  return product
    .split(/[,(]/)[0]
    .replace(/\d+([.,]\d+)?\s*(-\s*\d+([.,]\d+)?)?\s*(%|g|kg|gr|stk\.?|ml|cl|l|pk\.?)?(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Er varen kød eller fisk, som en ret kan bygges op om? */
export function isMainIngredient(product: string): boolean {
  const text = product.toLowerCase();
  return PROTEINS.some(([, re]) => re.test(text));
}

const tagsOf = (text: string, rules: [string, RegExp][]) => rules.filter(([, re]) => re.test(text)).map(([name]) => name);

/**
 * Den nye ret. Tilbudsvaren bliver første nøgleingrediens, så planen matcher den
 * til tilbuddet. Tiden regnes af trinenes timere: højst 30 min er hurtig, over
 * 75 min er lang. Børnevenlig sættes til "delvist", til familien har prøvet den.
 */
export function dishFromRecipe(recipe: NewDishInput, offerProduct: string): NewDish {
  const key = offerKey(offerProduct);
  const text = [recipe.title, offerProduct, ...recipe.ingredients].join(' ').toLowerCase();
  const protein_tags = tagsOf(text, PROTEINS);
  const minutes = recipe.steps.reduce((sum, s) => sum + (s.timer_seconds ?? 0), 0) / 60;
  return {
    name: recipe.title.replace(/\s+/g, ' ').trim().slice(0, 120),
    main_protein: protein_tags[0] ?? '',
    protein_tags,
    ingredients: [key, ...keyIngredients(recipe.ingredients, key)].slice(0, 8),
    allergens: tagsOf(text, ALLERGENS),
    kid_friendly: 'delvist',
    effort: minutes <= 30 ? 'hurtig' : minutes > 75 ? 'lang' : 'mellem',
  };
}

const SKIP = /^(salt|peber|vand|olie|olivenolie|rapsolie|smør|sukker|krydderier|evt\.?)$/;

/**
 * Korte nøgleingredienser ud fra opskriftens linjer: mængde og enhed fjernes, og
 * salt, peber, olie og lignende springes over. "2 dl fløde" bliver "fløde".
 */
export function keyIngredients(lines: string[], skip = ''): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const word = line
      .toLowerCase()
      .split(/[,(]/)[0]
      .replace(/^[\d\s.,/½¼¾-]+/, '')
      .replace(/^(g|kg|gram|dl|l|ml|cl|tsk|spsk|stk\.?|fed|dåse|dåser|pakke|pk\.?|bundt|knivspids|håndfuld|skiver?)\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!word || SKIP.test(word) || word.length > 40) continue;
    if (skip && (skip.toLowerCase().includes(word) || word.includes(skip.toLowerCase()))) continue;
    if (!out.includes(word)) out.push(word);
  }
  return out;
}
