import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { OfferDishes } from '@/screens/offer-dishes';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { kroner, parseKroner, shortDate } from '@/economy/budget';
import { errorText } from '@/lib/errors';
import { today } from '@/lib/meal-plan';
import {
  addFlyerSource,
  fetchFlyerSources,
  flyerStatusText,
  readErrorText,
  readFlyer,
  refreshStaleFlyers,
  removeFlyerSource,
  type FlyerSource,
} from '@/lib/flyers';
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

  const [sources, setSources] = useState<FlyerSource[]>([]);
  const [sourceStore, setSourceStore] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [reading, setReading] = useState<string | null>(null);
  const [flyerMessage, setFlyerMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchOffers(today(), addDays(today(), 60))
      .then((list) => {
        setOffers(list);
        setError(null);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
    if (household) fetchFlyerSources(household.id).then(setSources).catch(() => setSources([]));
  }, [household]);

  useFocusEffect(load);

  // Aviser over tre dage gamle læses af sig selv, når skærmen åbnes.
  useFocusEffect(
    useCallback(() => {
      if (!household || !canEdit) return;
      let current = true;
      refreshStaleFlyers(household.id)
        .then(() => current && load())
        .catch(() => {});
      return () => {
        current = false;
      };
    }, [household, canEdit, load]),
  );

  async function onAddSource() {
    if (!household) return;
    const url = sourceUrl.trim();
    if (!sourceStore.trim()) return setFlyerMessage('Vælg eller skriv butikken.');
    if (!/^https:\/\/\S+\.\S+/.test(url)) return setFlyerMessage('Linket skal starte med https://.');
    setFlyerMessage(null);
    setReading('ny');
    try {
      await addFlyerSource(household.id, sourceStore.trim(), url);
      setSourceUrl('');
      setSourceStore('');
      const list = await fetchFlyerSources(household.id);
      setSources(list);
      const added = list.find((s) => s.url === url);
      if (added) await readOne(added);
    } catch (e) {
      setFlyerMessage(/duplicate|unique/i.test(String((e as Error)?.message)) ? 'Der er allerede en avis for den butik.' : errorText(e));
    } finally {
      setReading(null);
    }
  }

  async function readOne(source: FlyerSource) {
    if (!household) return;
    setReading(source.id);
    const result = await readFlyer(household.id, source.id);
    setFlyerMessage(
      result.ok ? `${result.count} tilbud fra ${source.store} er med i planen nu.` : `${source.store}: ${readErrorText(result.code)}`,
    );
    load();
  }

  async function onReadAll() {
    if (!household) return;
    setFlyerMessage(null);
    let total = 0;
    const problems: string[] = [];
    for (const source of sources) {
      setReading(source.id);
      const result = await readFlyer(household.id, source.id);
      if (result.ok) total += result.count;
      else {
        problems.push(`${source.store}: ${readErrorText(result.code)}`);
        if (result.code === 'not_enabled') break;
      }
    }
    setReading(null);
    setFlyerMessage([total > 0 ? `${total} tilbud fra ugens aviser er hentet.` : null, ...problems].filter(Boolean).join('\n'));
    load();
  }

  async function onRemoveSource(source: FlyerSource) {
    try {
      await removeFlyerSource(source.id);
      load();
    } catch (e) {
      setFlyerMessage(errorText(e));
    }
  }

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
    <Screen title="Tilbud">
      <ThemedText themeColor="textSecondary">
        Madro læser ugens aviser fra jeres butikker og vælger oftere retter med varer på tilbud, så ugen bliver
        billigere. I kan også taste et tilbud ind selv.
      </ThemedText>

      <ThemedView type="card" style={styles.card}>
        <ThemedText type="head">Ugens aviser</ThemedText>
        {sources.length === 0 ? (
          <ThemedText themeColor="textSecondary">
            Gem et link til avisen for hver butik, I handler i. Madro læser den af sig selv, når der kommer en ny.
          </ThemedText>
        ) : (
          sources.map((source) => (
            <View key={source.id} style={styles.row}>
              <View style={styles.grow}>
                <ThemedText>{source.store}</ThemedText>
                <ThemedText type="foot" themeColor="textSecondary">
                  {reading === source.id ? 'Læser avisen …' : flyerStatusText(source)}
                </ThemedText>
              </View>
              {canEdit && (
                <Button
                  title="Fjern"
                  variant="secondary"
                  accessibilityLabel={`Fjern avisen fra ${source.store}`}
                  onPress={() => onRemoveSource(source)}
                  disabled={reading !== null}
                />
              )}
            </View>
          ))
        )}

        {canEdit && sources.length > 0 && (
          <Button title="Hent ugens tilbud nu" variant="secondary" onPress={onReadAll} loading={reading !== null && reading !== 'ny'} />
        )}

        {canEdit && (
          <View style={styles.gap}>
            <TextField label="Butik" value={sourceStore} onChangeText={setSourceStore} placeholder="Fx Rema 1000" />
            <ChipRow>
              {STORES.filter((s) => !sources.some((x) => x.store.toLowerCase() === s.toLowerCase())).map((s) => (
                <Chip key={s} label={s} selected={sourceStore === s} onPress={() => setSourceStore(s)} />
              ))}
            </ChipRow>
            <TextField
              label="Link til butikkens avis"
              value={sourceUrl}
              onChangeText={setSourceUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://"
            />
            <ThemedText type="foot" themeColor="textSecondary">
              Brug linket til avisen på butikkens egen side, gerne selve PDF’en. Madro gemmer kun vare, pris og periode.
            </ThemedText>
            <Button title="Gem avis" onPress={onAddSource} loading={reading === 'ny'} />
          </View>
        )}

        {flyerMessage && (
          <ThemedText accessibilityRole="alert" accessibilityLiveRegion="polite">
            {flyerMessage}
          </ThemedText>
        )}
      </ThemedView>

      {canEdit && household && <OfferDishes householdId={household.id} offers={offers} />}

      {canEdit && (
        <ThemedView type="card" style={styles.card}>
          <ThemedText type="head">Tast et tilbud selv</ThemedText>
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

          {formError && <Notice>{formError}</Notice>}
          <Button title="Gem tilbud" variant="secondary" onPress={onAdd} loading={saving} />
        </ThemedView>
      )}

      {loading ? (
        <Ring label="Henter tilbud" />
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
                  {offer.flyer_source_id ? ' · fra avisen' : ''}
                </ThemedText>
              </View>
              {canEdit && offer.source === 'family' && !offer.flyer_source_id && (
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

      {error && <Notice>{error}</Notice>}

      <ThemedText type="foot" themeColor="textSecondary">
        Laver I planen igen efter nye tilbud, kommer tilbuddene med.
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
