import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { backOr } from '@/lib/navigation';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { useTheme } from '@/hooks/use-theme';
import { searchDishes } from '@/household/people';
import type { CatalogDish } from '@/lib/meal-plan';
import { dishFit, eatersOnDay } from '@/planner/engine';
import { names, reasonText, WEEKDAYS } from '@/planner/texts';

const EFFORT = { hurtig: 'Hurtig', mellem: 'Almindelig', lang: 'Tager tid' } as const;

/**
 * "Byt ret": tre forslag, der passer til alle ved bordet, eller en søgning i
 * alle retter. Familien vælger selv.
 */
export function SwapDish({ weekStart, date }: { weekStart: string; date: string }) {
  const router = useRouter();
  const { plan, dishes, persons, loading, saving, error, options, choose, leftovers, eatOut } = useMealPlan(weekStart);
  const [round, setRound] = useState(0);
  const [query, setQuery] = useState('');
  const [picking, setPicking] = useState<string | null>(null);

  const day = plan?.days.find((d) => d.date === date);
  if (loading) {
    return (
      <Screen>
        <Ring label="Henter forslag" />
      </Screen>
    );
  }
  if (!plan || !day) {
    return (
      <Screen>
        <ThemedText type="title">Dagen findes ikke i planen</ThemedText>
        <Button title="Tilbage" variant="secondary" onPress={() => backOr(router, '/plan')} />
      </Screen>
    );
  }

  const current = day.dishId ? dishes.get(day.dishId) : undefined;
  const eaters = eatersOnDay(persons, day.weekday);
  const suggestions = options(date, round);
  const inWeek = new Set(plan.days.map((d) => d.dishId));
  const hits = searchDishes([...dishes.values()], query).filter((d) => d.id !== day.dishId);

  const index = plan.days.findIndex((d) => d.date === date);
  const yesterday = index > 0 ? plan.days[index - 1] : undefined;
  const yesterdayDish = yesterday?.dishId ? dishes.get(yesterday.dishId) : undefined;
  const isLeftovers = day.reasons.includes('rester');

  async function other(kind: 'rester' | 'ude') {
    setPicking(kind);
    const ok = kind === 'rester' ? await leftovers(date) : await eatOut(date);
    setPicking(null);
    if (ok) backOr(router, '/plan');
  }

  async function pick(dish: CatalogDish) {
    setPicking(dish.id);
    const ok = await choose(date, dish.id);
    setPicking(null);
    if (ok) backOr(router, '/plan');
  }

  return (
    <Screen>
      <View style={styles.head}>
        <ThemedText type="cap" themeColor="textSecondary">
          {WEEKDAYS[day.weekday - 1]}
        </ThemedText>
        <ThemedText type="title">{current ? `I stedet for ${current.name}` : 'Vælg en ret'}</ThemedText>
        {eaters.length > 0 && (
          <ThemedText type="sub" themeColor="textSecondary">
            Til {names(eaters)}
          </ThemedText>
        )}
      </View>

      {eaters.length > 0 && (
        <View style={styles.section}>
          <ThemedText type="head" accessibilityRole="header">
            Ingen ny ret
          </ThemedText>
          {yesterdayDish && !isLeftovers && (
            <OtherRow
              title={`Rester af ${yesterdayDish.name}`}
              note={`${WEEKDAYS[yesterday!.weekday - 1]} laves der dobbelt portion`}
              loading={picking === 'rester'}
              disabled={saving}
              onPress={() => other('rester')}
            />
          )}
          {day.dishId && (
            <OtherRow
              title="Vi spiser ude"
              note="Eller hos andre. Dagen står uden aftensmad, og varerne kommer af listen."
              loading={picking === 'ude'}
              disabled={saving}
              onPress={() => other('ude')}
            />
          )}
        </View>
      )}

      <View style={styles.section}>
        <ThemedText type="head" accessibilityRole="header">
          Forslag
        </ThemedText>
        {suggestions.length === 0 ? (
          <ThemedText themeColor="textSecondary">Ingen andre retter passer til alle den dag. Søg selv nedenfor.</ThemedText>
        ) : (
          suggestions.map((option) => {
            const dish = dishes.get(option.dishId);
            if (!dish) return null;
            const reason = option.reasons.map((r) => reasonText(r, eaters)).find(Boolean);
            return (
              <DishRow
                key={dish.id}
                dish={dish}
                note={[EFFORT[dish.effort], reason].filter(Boolean).join(' · ')}
                loading={picking === dish.id}
                disabled={saving}
                onPress={() => pick(dish)}
              />
            );
          })
        )}
        {suggestions.length > 0 && (
          <Button title="Vis andre forslag" variant="secondary" onPress={() => setRound(round + 1)} />
        )}
      </View>

      <View style={styles.section}>
        <TextField
          label="Eller find en ret"
          value={query}
          onChangeText={setQuery}
          placeholder="Fx frikadeller"
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.trim() !== '' && hits.length === 0 && (
          <ThemedText themeColor="textSecondary">{`Ingen retter hedder noget med „${query.trim()}“.`}</ThemedText>
        )}
        {hits.map((dish) => {
          const fit = dishFit(dish, eaters);
          const blocked = fit.allergic.length > 0;
          const note = blocked
            ? `${names(fit.allergic)} tåler den ikke`
            : [
                EFFORT[dish.effort],
                fit.disliked.length > 0 && `${names(fit.disliked)} kan ikke lide den`,
                inWeek.has(dish.id) && 'Er allerede i ugen',
              ]
                .filter(Boolean)
                .join(' · ');
          return (
            <DishRow
              key={dish.id}
              dish={dish}
              note={note}
              warn={blocked}
              disabled={blocked || saving}
              loading={picking === dish.id}
              onPress={() => pick(dish)}
            />
          );
        })}
      </View>

      {error && <Notice>{error}</Notice>}
    </Screen>
  );
}

function OtherRow({
  title,
  note,
  disabled,
  loading,
  onPress,
}: {
  title: string;
  note: string;
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? theme.surface : theme.card, borderColor: theme.line },
      ]}>
      <View style={styles.rowText}>
        <ThemedText type="head">{title}</ThemedText>
        <ThemedText type="sub" themeColor="textSecondary">
          {note}
        </ThemedText>
      </View>
      {loading ? <Ring label="Gemmer" size={20} /> : <ThemedText themeColor="textSecondary">Vælg</ThemedText>}
    </Pressable>
  );
}

function DishRow({
  dish,
  note,
  warn,
  disabled,
  loading,
  onPress,
}: {
  dish: CatalogDish;
  note: string;
  warn?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dish.name}. ${note}`}
      accessibilityHint={disabled ? undefined : 'Sætter retten på dagen'}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? theme.surface : theme.card, borderColor: theme.line },
        disabled && !loading && styles.dimmed,
      ]}>
      <View style={styles.rowText}>
        <ThemedText type="head">{dish.name}</ThemedText>
        {note ? (
          <ThemedText type="sub" themeColor={warn ? 'bad' : 'textSecondary'}>
            {note}
          </ThemedText>
        ) : null}
      </View>
      {loading ? <Ring label="Bytter retten" size={20} /> : <ThemedText themeColor="textSecondary">Vælg</ThemedText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: {
    gap: Spacing.one,
  },
  section: {
    gap: Spacing.two,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  dimmed: {
    opacity: 0.6,
  },
});
