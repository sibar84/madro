import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Plate } from '@/components/brand/snit';
import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { useTheme } from '@/hooks/use-theme';
import { searchDishes } from '@/household/people';
import type { CatalogDish } from '@/lib/meal-plan';
import { today } from '@/lib/meal-plan';
import { MAX_WISHES } from '@/lib/wishes';
import { dishFit, mondayOf } from '@/planner/engine';

/** Samme rækkefølge hele ugen, ny rækkefølge næste uge og for hver runde. */
function shuffleKey(seed: string, id: string): number {
  let h = 2166136261;
  for (const ch of `${seed}|${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * Familien stemmer: hver person ønsker op til tre retter til ugen. Børn trykker
 * selv eller får hjælp. Planen tager ønskerne med, når den laves næste gang.
 */
export function Wishes({ weekStart }: { weekStart: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { persons, dishes, plan, loading, wishes, toggleWish } = useMealPlan(weekStart);
  const [who, setWho] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const thisWeek = mondayOf(today());

  if (loading) {
    return (
      <Screen title="Ønsker til ugen">
        <Ring label="Henter retterne" />
      </Screen>
    );
  }

  const person = persons.find((p) => p.id === who) ?? persons[0];
  if (!person) {
    return (
      <Screen title="Ønsker til ugen">
        <ThemedText themeColor="textSecondary">Der er ingen i husstanden endnu.</ThemedText>
      </Screen>
    );
  }

  const month = Number(weekStart.slice(5, 7));
  const mine = wishes.filter((w) => w.personId === person.id).map((w) => w.dishId);
  const full = mine.length >= MAX_WISHES;
  const fits = (d: CatalogDish) => {
    const fit = dishFit(d, [person]);
    return fit.allergic.length === 0 && fit.disliked.length === 0;
  };
  const all = [...dishes.values()].filter(fits);
  const picked = mine.map((id) => dishes.get(id)).filter((d): d is CatalogDish => !!d);
  const choices = query.trim()
    ? searchDishes(all, query, 12)
    : all
        .filter((d) => d.months.includes(month) && !mine.includes(d.id))
        .sort((a, b) => shuffleKey(`${weekStart}|${person.id}|${round}`, a.id) - shuffleKey(`${weekStart}|${person.id}|${round}`, b.id))
        .slice(0, 9);
  const shown = query.trim() ? choices : [...picked, ...choices];

  async function toggle(dish: CatalogDish) {
    setError(null);
    const on = !mine.includes(dish.id);
    if (on && full) {
      setError(`${person.display_name} har ønsket ${MAX_WISHES} retter. Fjern et ønske for at vælge et andet.`);
      return;
    }
    const failed = await toggleWish(person.id, dish.id);
    if (failed) setError(failed);
  }

  const counts = persons.map((p) => ({ p, n: wishes.filter((w) => w.personId === p.id).length }));

  return (
    <Screen
      title="Ønsker til ugen"
      subtitle={`${weekStart === thisWeek ? 'Denne uge' : 'Næste uge'}. Hver kan ønske ${MAX_WISHES} retter, og planen tager dem med.`}>
      <ChipRow>
        {counts.map(({ p, n }) => (
          <Chip
            key={p.id}
            label={n > 0 ? `${p.display_name} · ${n}` : p.display_name}
            accessibilityLabel={`${p.display_name}, ${n} af ${MAX_WISHES} ønsker`}
            selected={p.id === person.id}
            onPress={() => {
              setWho(p.id);
              setError(null);
            }}
          />
        ))}
      </ChipRow>

      <ThemedText type="title" accessibilityLiveRegion="polite">
        {mine.length === 0
          ? `Hvad vil ${person.display_name} gerne have?`
          : full
            ? `${person.display_name} har ønsket ${MAX_WISHES} retter`
            : `${person.display_name} har ønsket ${mine.length} af ${MAX_WISHES}`}
      </ThemedText>

      <View style={styles.grid}>
        {shown.map((dish) => {
          const on = mine.includes(dish.id);
          return (
            <Pressable
              key={dish.id}
              role="checkbox"
              aria-checked={on}
              accessibilityLabel={dish.name}
              accessibilityHint={on ? 'Fjerner ønsket' : `Ønsker retten for ${person.display_name}`}
              onPress={() => toggle(dish)}
              style={({ pressed }) => [
                styles.tile,
                { borderColor: on ? theme.text : 'transparent', backgroundColor: on ? theme.card : 'transparent' },
                !on && full && styles.dim,
                pressed && styles.pressed,
              ]}>
              <View>
                <Plate dish={dish.name} size={76} />
                {on && (
                  <View style={[styles.check, { backgroundColor: theme.text }]}>
                    <ThemedText type="foot" style={[styles.checkMark, { color: theme.background }]}>
                      ✓
                    </ThemedText>
                  </View>
                )}
              </View>
              <ThemedText type="sub" numberOfLines={4} style={styles.name}>
                {dish.name}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {error && <Notice>{error}</Notice>}

      {!query.trim() && (
        <Button title="Vis andre retter" variant="secondary" onPress={() => setRound(round + 1)} />
      )}
      <TextField label="Søg efter en ret" value={query} onChangeText={setQuery} placeholder="Fx pizza" returnKeyType="search" />

      <ThemedText type="foot" themeColor="textSecondary">
        {plan
          ? 'Ugens forslag er allerede lavet. Ønskerne kommer med, når I laver et nyt forslag under Plan eller bytter en ret.'
          : 'Ønskerne kommer med, når I laver ugens forslag under Plan.'}
      </ThemedText>
      {plan && <Button title="Til Plan" variant="secondary" onPress={() => router.navigate('/plan')} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tile: {
    width: 108,
    alignItems: 'center',
    gap: Spacing.one,
    padding: Spacing.two,
    borderRadius: Radius.card,
    borderWidth: 2,
  },
  dim: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.7,
  },
  check: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    fontWeight: 700,
  },
  name: {
    textAlign: 'center',
    // Lange danske ord ("Hytteostpizza") deles med bindestreg i stedet for midt i ordet.
    ...(Platform.OS === 'web' ? ({ hyphens: 'auto' } as object) : null),
  },
});
