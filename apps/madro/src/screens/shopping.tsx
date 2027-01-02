import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { ProgressRing } from '@/components/brand/progress-ring';
import { Ring } from '@/components/brand/ring';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/notice';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ShoppingRow } from '@/components/shopping-row';
import { TextField } from '@/components/text-field';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useShoppingList } from '@/hooks/use-shopping-list';
import { today } from '@/lib/meal-plan';
import { addDays, mondayOf } from '@/planner/engine';
import { useHousehold } from '@/providers/household';
import { byAisle, CATEGORIES, isMainIngredient, keyOf, listAsText, substituteFor } from '@/shopping/list';

/** Ugens indkøbsliste, sorteret så I går gennem butikken én gang. */
export function Shopping() {
  const router = useRouter();
  const { household } = useHousehold();
  const thisWeek = mondayOf(today());
  const [weekStart, setWeekStart] = useState(thisWeek);
  const { items, plan, dishes, loading, offline, pending, error, add, update } = useShoppingList(weekStart);
  const [newItem, setNewItem] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [filled, setFilled] = useState<string[] | null>(null);
  const canEditStaples = household?.role === 'owner' || household?.role === 'adult';

  const visible = items.filter((i) => !i.removed_at);
  const toBuy = byAisle(visible.filter((i) => !i.checked_at));
  const inBasket = byAisle(visible.filter((i) => i.checked_at));
  const sections = CATEGORIES.map(([code, label]) => ({ label, items: toBuy.filter((i) => i.category === code) })).filter(
    (s) => s.items.length > 0,
  );

  // Retterne i planen, hvor varen er hovedingrediensen. Så kan retten byttes i stedet.
  const plannedDishes = (plan?.days ?? []).flatMap((d) => (d.dishId && dishes.get(d.dishId) ? [dishes.get(d.dishId)!] : []));
  const isMain = (name: string) =>
    plannedDishes.some(
      (dish) => isMainIngredient(name, dish.main_protein) && dish.ingredients.some((i) => keyOf(i) === keyOf(name)),
    );

  /** Hele listen i ét tryk: del den med en besked, en netbutik eller den, der handler. */
  async function sendList() {
    const message = listAsText(toBuy, weekStart === thisWeek ? 'Indkøb til denne uge' : 'Indkøb til næste uge');
    try {
      await Share.share({ message });
      setSent(null);
    } catch {
      // Browsere uden deling: så kopieres listen i stedet.
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(message);
          setSent('Listen er kopieret. Sæt den ind i en besked eller hos netbutikken.');
          return;
        } catch {}
      }
      setSent('Listen kunne ikke deles herfra. Prøv igen.');
    }
  }

  /** Når varerne er bestilt online, kommer de i kurven med ét tryk. Kan fortrydes. */
  function fillBasket() {
    const now = new Date().toISOString();
    const ids = toBuy.map((i) => i.id);
    ids.forEach((id) => update(id, { checked_at: now }));
    setFilled(ids);
  }

  function undoFill() {
    filled?.forEach((id) => update(id, { checked_at: null }));
    setFilled(null);
  }

  function onAdd() {
    add(newItem);
    setNewItem('');
  }

  const row = (item: (typeof visible)[number]) => (
    <ShoppingRow
      key={item.id}
      item={item}
      onChange={(changes) => update(item.id, changes)}
      substitute={substituteFor(item.name)}
      onSwapDish={item.source === 'plan' && isMain(item.name) ? () => router.navigate('/plan') : undefined}
    />
  );

  return (
    <Screen tabs>
      <TabHeader title="Indkøb" universe="indkob" />

      <ChipRow>
        <Chip label="Denne uge" selected={weekStart === thisWeek} onPress={() => setWeekStart(thisWeek)} />
        <Chip
          label="Næste uge"
          selected={weekStart !== thisWeek}
          onPress={() => setWeekStart(addDays(thisWeek, 7))}
        />
      </ChipRow>

      {(offline || pending > 0) && (
        <ThemedText type="sub" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {offline
            ? 'Uden net. Listen virker stadig, og ændringerne sendes, når der er forbindelse.'
            : 'Sender ændringer …'}
        </ThemedText>
      )}

      {visible.length > 0 && (
        <View style={styles.progress}>
          <ProgressRing
            value={inBasket.length / visible.length}
            label={`${inBasket.length} af ${visible.length} varer er i kurven`}>
            {toBuy.length === 0 ? <Icon name="check" size={28} /> : <ThemedText type="head">{toBuy.length}</ThemedText>}
          </ProgressRing>
          <View style={styles.grow}>
            <ThemedText type="title">{toBuy.length === 0 ? 'Alt er i kurven' : `${toBuy.length} ${toBuy.length === 1 ? 'vare' : 'varer'} tilbage`}</ThemedText>
            <ThemedText type="sub" themeColor="textSecondary" accessibilityLiveRegion="polite">
              {toBuy.length === 0
                ? `${visible.length === 1 ? 'Den ene vare' : `Alle ${visible.length} varer`} er med. God tur hjem.`
                : `${inBasket.length} af ${visible.length} er i kurven`}
            </ThemedText>
          </View>
        </View>
      )}

      {toBuy.length > 0 && (
        <View style={styles.oneTap}>
          <ThemedText type="sub" themeColor="textSecondary">
            Handler I på nettet, eller handler en anden? Send hele listen i ét tryk, og sæt alt i kurven, når det er
            bestilt.
          </ThemedText>
          <View style={styles.links}>
            <Button title="Send hele listen" onPress={sendList} style={styles.link} />
            <Button title="Alt er bestilt" variant="secondary" onPress={fillBasket} style={styles.link} />
          </View>
        </View>
      )}
      {sent && (
        <ThemedText type="sub" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {sent}
        </ThemedText>
      )}
      {filled && filled.length > 0 && (
        <View style={styles.undo}>
          <ThemedText type="sub" style={styles.grow} accessibilityLiveRegion="polite">
            {filled.length === 1 ? 'Varen er sat i kurven.' : `${filled.length} varer er sat i kurven.`}
          </ThemedText>
          <Button title="Fortryd" variant="secondary" onPress={undoFill} />
        </View>
      )}

      <View style={styles.addRow}>
        <View style={styles.grow}>
          <TextField
            label="Tilføj en vare"
            value={newItem}
            onChangeText={setNewItem}
            onSubmitEditing={onAdd}
            returnKeyType="done"
            placeholder="Fx bananer"
          />
        </View>
        <Button title="Tilføj" variant="secondary" onPress={onAdd} disabled={!newItem.trim()} />
      </View>

      {loading && visible.length === 0 ? (
        <Ring label="Henter indkøbslisten" />
      ) : visible.length === 0 ? (
        <EmptyState
          title="Listen er tom"
          body={
            plan
              ? 'Tilføj det, I mangler, eller læg faste varer på, som skal med hver uge.'
              : 'Lav ugens plan, så kommer varerne til aftensmaden på listen her.'
          }
          action={plan ? undefined : { title: 'Lav ugens plan', onPress: () => router.navigate('/plan') }}
        />
      ) : (
        <>
          {sections.map((section) => (
            <View key={section.label} style={styles.section}>
              <ThemedText type="cap" themeColor="textSecondary">
                {section.label}
              </ThemedText>
              {section.items.map(row)}
            </View>
          ))}
          {inBasket.length > 0 && (
            <View style={styles.section}>
              <ThemedText type="cap" themeColor="textSecondary">
                I kurven · {inBasket.length}
              </ThemedText>
              {inBasket.map(row)}
            </View>
          )}
        </>
      )}

      {error && <Notice>{error}</Notice>}

      {canEditStaples && (
        <View style={styles.links}>
          <Button title="Faste varer" variant="secondary" onPress={() => router.push('/faste-varer')} style={styles.link} />
          <Button title="Ugens tilbud" variant="secondary" onPress={() => router.push('/tilbud')} style={styles.link} />
        </View>
      )}
      <ThemedText type="foot" themeColor="textSecondary">
        Listen opdateres live for alle i husstanden. Varerne står i den rækkefølge, de fleste butikker har
        dem.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  link: {
    flexGrow: 1,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  oneTap: {
    gap: Spacing.two,
  },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.two,
  },
});
