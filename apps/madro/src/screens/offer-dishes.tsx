import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { errorText } from '@/lib/errors';
import { addDishFromRecipe, fetchOwnDishNames } from '@/lib/new-dishes';
import type { OfferRow } from '@/lib/offers';
import { findRecipes, importError, importRecipe, type RecipeSuggestion } from '@/lib/recipes';
import { isMainIngredient, offerKey } from '@/planner/new-dish';

/** Højst så mange tilbudsvarer vises, så kortet ikke bliver en lang liste. */
const MAX_OFFERS = 4;

/**
 * Nye retter ud fra ugens tilbud på kød og fisk. Madro finder opskrifter hos
 * danske opskriftssider, og ét tryk lægger retten i husstandens retter, så
 * planen kan vælge den, mens tilbuddet gælder.
 */
export function OfferDishes({ householdId, offers }: { householdId: string; offers: OfferRow[] }) {
  const mains = pickMains(offers);
  const [open, setOpen] = useState<string | null>(null);
  const [found, setFound] = useState<Record<string, RecipeSuggestion[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);

  if (mains.length === 0) return null;

  async function onFind(offer: OfferRow) {
    setMessage(null);
    setOpen(offer.id);
    if (found[offer.id]) return;
    setBusy(offer.id);
    try {
      const list = await findRecipes(householdId, `${offerKey(offer.product)} aftensmad`);
      setFound((f) => ({ ...f, [offer.id]: list }));
    } catch (e) {
      setOpen(null);
      setMessage({ tone: 'error', text: `Madro kunne ikke søge efter opskrifter. ${errorText(e)}` });
    } finally {
      setBusy(null);
    }
  }

  async function onAdd(offer: OfferRow, s: RecipeSuggestion) {
    setMessage(null);
    setBusy(s.url);
    try {
      const recipe = await importRecipe(householdId, s.url);
      const names = await fetchOwnDishNames(householdId);
      if (names.has(recipe.title.trim().toLowerCase())) {
        setMessage({ tone: 'info', text: `${recipe.title} er allerede blandt jeres retter.` });
      } else {
        const name = await addDishFromRecipe(householdId, s.url, recipe, offer.product);
        setMessage({ tone: 'info', text: `${name} er lagt i jeres retter med opskriften. Laver I planen igen, kan den komme med.` });
      }
      setAdded((a) => new Set(a).add(s.url));
    } catch (e) {
      setMessage({ tone: 'error', text: await importError(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <ThemedView type="card" style={styles.card}>
      <ThemedText type="head">Nye retter med ugens tilbud</ThemedText>
      <ThemedText themeColor="textSecondary">
        Madro finder opskrifter på Mambeno, Madbanditten og andre danske sider. Vælg en, så kommer den med i planen.
      </ThemedText>

      {mains.map((offer) => (
        <View key={offer.id} style={styles.offer}>
          <View style={styles.row}>
            <View style={styles.grow}>
              <ThemedText>{offerKey(offer.product)}</ThemedText>
              <ThemedText type="foot" themeColor="textSecondary">
                {offer.store}
              </ThemedText>
            </View>
            {open !== offer.id && (
              <Button title="Find retter" variant="secondary" onPress={() => onFind(offer)} disabled={busy !== null} />
            )}
          </View>

          {open === offer.id &&
            (busy === offer.id ? (
              <Ring label={`Leder efter retter med ${offerKey(offer.product)}`} />
            ) : (found[offer.id] ?? []).length === 0 ? (
              <ThemedText type="foot" themeColor="textSecondary">
                Madro fandt ingen opskrifter lige nu.
              </ThemedText>
            ) : (
              found[offer.id].map((s) => (
                <View key={s.url} style={[styles.row, styles.suggestion]}>
                  <View style={styles.grow}>
                    <ThemedText>{s.title}</ThemedText>
                    <ThemedText type="foot" themeColor="textSecondary">
                      {s.site}
                    </ThemedText>
                  </View>
                  <Button
                    title={added.has(s.url) ? 'Tilføjet' : 'Tilføj'}
                    variant="secondary"
                    accessibilityLabel={`Tilføj ${s.title} til jeres retter`}
                    onPress={() => onAdd(offer, s)}
                    loading={busy === s.url}
                    disabled={added.has(s.url) || (busy !== null && busy !== s.url)}
                  />
                </View>
              ))
            ))}
        </View>
      ))}

      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </ThemedView>
  );
}

/** De tilbud på kød og fisk, der gælder nu, én pr. vare, de største rabatter først. */
export function pickMains(offers: OfferRow[]): OfferRow[] {
  const seen = new Set<string>();
  return offers
    .filter((o) => isMainIngredient(o.product))
    .sort((a, b) => rabat(b) - rabat(a))
    .filter((o) => {
      const key = offerKey(o.product).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_OFFERS);
}

const rabat = (o: OfferRow) => (o.normal_price && o.normal_price > o.price ? 1 - o.price / o.normal_price : 0.25);

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  offer: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  suggestion: {
    paddingLeft: Spacing.three,
  },
  grow: {
    flex: 1,
  },
});
