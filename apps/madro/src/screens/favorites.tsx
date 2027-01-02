import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Plate } from '@/components/brand/snit';
import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { fetchRatings } from '@/lib/household';
import { today, type CatalogDish } from '@/lib/meal-plan';
import { MAX_WISHES } from '@/lib/wishes';
import { addDays, dishFit, mondayOf, type Rating } from '@/planner/engine';
import { useHousehold } from '@/providers/household';
import { useSession } from '@/providers/session';

/** Retter med tommel op og ingen tommel ned, flest tomler først. */
export function familyFavorites(ratings: Rating[]): { dishId: string; up: number }[] {
  const byDish = new Map<string, { up: number; down: number }>();
  for (const r of ratings) {
    const d = byDish.get(r.dishId) ?? { up: 0, down: 0 };
    if (r.rating > 0) d.up++;
    else d.down++;
    byDish.set(r.dishId, d);
  }
  return [...byDish.entries()]
    .filter(([, d]) => d.up > 0 && d.down === 0)
    .map(([dishId, d]) => ({ dishId, up: d.up }))
    .sort((a, b) => b.up - a.up);
}

/**
 * Favoritter: det, familien har givet tommel op efter maden, dine egne, og
 * børnenes favoritter fra retterne. Et tryk ønsker retten til næste uge, og
 * planen tager ønsker med, når den laves.
 */
export function Favorites() {
  const router = useRouter();
  const { household } = useHousehold();
  const userId = useSession().session?.user.id;
  const nextWeek = addDays(mondayOf(today()), 7);
  const { persons, dishes, loading, wishes, toggleWish } = useMealPlan(nextWeek);
  const [ratings, setRatings] = useState<Rating[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!household) return;
      fetchRatings(household.id)
        .then(setRatings)
        .catch((e) => {
          setRatings([]);
          setError(errorText(e));
        });
    }, [household]),
  );

  if (loading || ratings === null) {
    return (
      <Screen title="Favoritter">
        <Ring label="Henter favoritterne" />
      </Screen>
    );
  }

  const me = persons.find((p) => p.user_id && p.user_id === userId);
  const myWishes = me ? wishes.filter((w) => w.personId === me.id).map((w) => w.dishId) : [];
  const family = familyFavorites(ratings)
    .map((f) => ({ dish: dishes.get(f.dishId), up: f.up }))
    .filter((f): f is { dish: CatalogDish; up: number } => !!f.dish)
    .slice(0, 12);
  const mine = me
    ? ratings
        .filter((r) => r.personId === me.id && r.rating > 0)
        .map((r) => dishes.get(r.dishId))
        .filter((d): d is CatalogDish => !!d)
    : [];
  const children = persons.filter((p) => !p.user_id);
  const kids = [...dishes.values()]
    .filter((d) => d.kid_favorite && (children.length === 0 || dishFit(d, children).allergic.length === 0))
    .slice(0, 12);

  async function wish(dish: CatalogDish) {
    if (!me) return;
    setError(null);
    const on = !myWishes.includes(dish.id);
    if (on && myWishes.length >= MAX_WISHES) {
      setError(`Du har ønsket ${MAX_WISHES} retter til næste uge. Fjern et ønske under Ønsker for at vælge et andet.`);
      return;
    }
    const failed = await toggleWish(me.id, dish.id);
    if (failed) setError(failed);
  }

  const row = (dish: CatalogDish, note: string) => (
    <FavoriteRow
      key={dish.id}
      dish={dish}
      note={note}
      wished={myWishes.includes(dish.id)}
      onWish={me ? () => wish(dish) : undefined}
    />
  );

  return (
    <Screen
      title="Favoritter"
      subtitle="Giv tommel op efter maden på I dag, så kommer retten her og oftere i planen. Ønsk en favorit, så kommer den med i næste uges plan.">
      {error && <Notice>{error}</Notice>}

      <Section title="Familiens favoritter">
        {family.length > 0 ? (
          family.map((f) => row(f.dish, f.up === 1 ? '1 tommel op' : `${f.up} tomler op`))
        ) : (
          <ThemedText themeColor="textSecondary">
            Ingen endnu. Når I giver tommel op efter maden, samles familiens favoritter her.
          </ThemedText>
        )}
      </Section>

      {me && (
        <Section title="Dine favoritter">
          {mine.length > 0 ? (
            mine.map((d) => row(d, 'Du gav tommel op'))
          ) : (
            <ThemedText themeColor="textSecondary">Du har ikke givet tommel op til en ret endnu.</ThemedText>
          )}
        </Section>
      )}

      {kids.length > 0 && <Section title="Børnenes favoritter">{kids.map((d) => row(d, 'Fra retterne'))}</Section>}

      <Button
        title="Se alle ønsker til næste uge"
        variant="secondary"
        onPress={() => router.push({ pathname: '/oensker', params: { uge: nextWeek } })}
      />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="head" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

function FavoriteRow({
  dish,
  note,
  wished,
  onWish,
}: {
  dish: CatalogDish;
  note: string;
  wished: boolean;
  onWish?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: theme.card, borderColor: theme.line }]}>
      <Plate dish={dish.name} size={44} />
      <View style={styles.grow}>
        <ThemedText type="head">{dish.name}</ThemedText>
        <ThemedText type="sub" themeColor="textSecondary">
          {wished ? `${note} · ønsket til næste uge` : note}
        </ThemedText>
      </View>
      {onWish && (
        <Button
          title={wished ? 'Ønsket' : 'Ønsk'}
          variant="secondary"
          accessibilityLabel={wished ? `Fjern ønsket om ${dish.name}` : `Ønsk ${dish.name} til næste uge`}
          onPress={onWish}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
  },
  grow: {
    flex: 1,
    gap: Spacing.half,
  },
});
