import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { kroner, parseKroner, shortDate } from '@/economy/budget';
import { errorText } from '@/lib/errors';
import { today } from '@/lib/meal-plan';
import { addOffer, fetchOffers, removeOffer, type OfferRow } from '@/lib/offers';
import { addDays, mondayOf } from '@/planner/engine';
import { useHousehold } from '@/providers/household';

/** De butikker, de fleste handler i. Man kan også skrive en anden. */
const STORES = ['Netto', 'Rema 1000', 'Føtex', 'Lidl', 'Bilka', 'Coop 365', 'Meny', 'Brugsen'] as const;

type Period = 'denne' | 'naeste';

function periodDates(period: Period): { valid_from: string; valid_to: string } {
  const monday = mondayOf(today());
  return period === 'denne'
    ? { valid_from: today(), valid_to: addDays(monday, 6) }
    : { valid_from: addDays(monday, 7), valid_to: addDays(monday, 13) };
}

/** Tilbud, familien selv taster ind. Planen vælger oftere retter med varer på tilbud. */
export function Offers() {
  const { household } = useHousehold();
  const canEdit = household?.role === 'owner' || household?.role === 'adult';
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [product, setProduct] = useState('');
  const [store, setStore] = useState('');
  const [price, setPrice] = useState('');
  const [normal, setNormal] = useState('');
  const [period, setPeriod] = useState<Period>('denne');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchOffers(today(), addDays(today(), 60))
      .then((list) => {
        setOffers(list);
        setError(null);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(load);

  async function onAdd() {
    if (!household) return;
    const offerPrice = parseKroner(price);
    const normalPrice = normal.trim() ? parseKroner(normal) : null;
    if (!product.trim()) return setFormError('Skriv hvilken vare, der er på tilbud.');
    if (!store.trim()) return setFormError('Vælg eller skriv butikken.');
    if (offerPrice === null) return setFormError('Skriv tilbudsprisen i kroner, fx 35 eller 35,50.');
    if (normal.trim() && normalPrice === null) return setFormError('Skriv normalprisen i kroner, eller lad feltet stå tomt.');
    if (normalPrice !== null && normalPrice <= offerPrice) return setFormError('Normalprisen skal være højere end tilbudsprisen.');

    setFormError(null);
    setSaving(true);
    try {
      await addOffer(household.id, {
        product: product.trim(),
        store: store.trim(),
        price: offerPrice,
        normal_price: normalPrice,
        ...periodDates(period),
      });
      setProduct('');
      setPrice('');
      setNormal('');
      load();
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  async function onRemove(offer: OfferRow) {
    const before = offers;
    setOffers(offers.filter((o) => o.id !== offer.id));
    try {
      await removeOffer(offer.id);
    } catch (e) {
      setOffers(before);
      setError(errorText(e));
    }
  }

  return (
    <Screen>
      <ThemedText themeColor="textSecondary">
        Tast ugens tilbud ind fra avisen eller butikken. Når I laver planen, vælger Madro oftere retter med varerne, og
        ugen bliver billigere.
      </ThemedText>

      {canEdit && (
        <ThemedView type="card" style={styles.card}>
          <TextField
            label="Vare"
            value={product}
            onChangeText={setProduct}
            placeholder="Fx hakket oksekød 8-12 %"
            autoCapitalize="sentences"
          />

          <View style={styles.gap}>
            <TextField label="Butik" value={store} onChangeText={setStore} placeholder="Fx Netto" />
            <ChipRow>
              {STORES.map((s) => (
                <Chip key={s} label={s} selected={store === s} onPress={() => setStore(s)} />
              ))}
            </ChipRow>
          </View>

          <View style={styles.fields}>
            <View style={styles.grow}>
              <TextField label="Tilbudspris i kr." value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="35" />
            </View>
            <View style={styles.grow}>
              <TextField
                label="Normalpris, hvis I ved den"
                value={normal}
                onChangeText={setNormal}
                keyboardType="decimal-pad"
                placeholder="50"
              />
            </View>
          </View>

          <View style={styles.gap}>
            <ThemedText type="sub" themeColor="textSecondary">
              Gælder
            </ThemedText>
            <ChipRow>
              <Chip label="Resten af denne uge" selected={period === 'denne'} onPress={() => setPeriod('denne')} />
              <Chip label="Næste uge" selected={period === 'naeste'} onPress={() => setPeriod('naeste')} />
            </ChipRow>
          </View>

          {formError && (
            <ThemedText themeColor="bad" accessibilityRole="alert">
              {formError}
            </ThemedText>
          )}
          <Button title="Gem tilbud" onPress={onAdd} loading={saving} />
        </ThemedView>
      )}

      {loading ? (
        <ActivityIndicator accessibilityLabel="Henter tilbud" />
      ) : offers.length === 0 ? (
        <ThemedText themeColor="textSecondary">Der er ingen tilbud endnu.</ThemedText>
      ) : (
        <ThemedView type="card" style={styles.card}>
          {offers.map((offer) => (
            <View key={offer.id} style={styles.row}>
              <View style={styles.grow}>
                <ThemedText>{offer.product}</ThemedText>
                <ThemedText type="foot" themeColor="textSecondary">
                  {offer.store} · {kroner(offer.price)}
                  {offer.normal_price ? ` (normalt ${kroner(offer.normal_price)})` : ''} ·{' '}
                  {offer.valid_from > today() ? `${shortDate(offer.valid_from)} til ` : 'til '}
                  {shortDate(offer.valid_to)}
                </ThemedText>
              </View>
              {canEdit && offer.source === 'family' && (
                <Button
                  title="Fjern"
                  variant="secondary"
                  accessibilityLabel={`Fjern tilbuddet på ${offer.product}`}
                  onPress={() => onRemove(offer)}
                />
              )}
            </View>
          ))}
        </ThemedView>
      )}

      {error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}

      <ThemedText type="foot" themeColor="textSecondary">
        Laver I planen igen efter at have tastet tilbud ind, kommer tilbuddene med.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  gap: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  fields: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.three,
  },
  grow: {
    flex: 1,
  },
});
