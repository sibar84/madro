import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Plate } from '@/components/brand/snit';
import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { dayFacts } from '@/components/meal-day';
import { RateMeal } from '@/components/rate-meal';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { clock, startTime, type Effort } from '@/kitchen/timing';
import { today } from '@/lib/meal-plan';
import { mondayOf } from '@/planner/engine';
import { names } from '@/planner/texts';
import { useHousehold } from '@/providers/household';
import { useTheme } from '@/hooks/use-theme';

// I dag: aftenens ret som en tallerken på bordet, hvornår man skal i gang, og hvem der spiser med.
// Efter maden spørger kortet nederst, hvordan den smagte. Husstand og indstillinger ligger bag avataren.
export function Today() {
  const router = useRouter();
  const theme = useTheme();
  const { household } = useHousehold();
  const date = today();
  const meal = useMealPlan(mondayOf(date));
  const tonight = meal.plan?.days.find((d) => d.date === date);
  const dish = tonight?.dishId ? meal.dishes.get(tonight.dishId) : undefined;
  const canEdit = household?.role === 'owner' || household?.role === 'adult';
  const facts = tonight ? dayFacts(tonight, dish, meal.persons, meal.offers) : null;
  const dinner = household?.dinner_time;
  const effort = (dish?.effort ?? 'mellem') as Effort;

  return (
    <Screen tabs>
      <TabHeader title="I dag" />

      {meal.loading ? (
        <Ring label="Henter aftenens ret" />
      ) : tonight && facts ? (
        <View style={styles.hero}>
          {dish && <Plate dish={dish.name} size={176} />}
          <ThemedText type="cap" themeColor="textSecondary" style={styles.center}>
            {meal.plan?.agreedAt ? 'I aften' : 'I aften · forslag'}
          </ThemedText>
          <ThemedText type="large" style={styles.center}>
            {dish?.name ?? (tonight.dishId ? 'Retten findes ikke længere' : 'Ingen aftensmad i aften')}
          </ThemedText>
          {facts.reasons.length > 0 && (
            <ThemedText type="sub" themeColor="textSecondary" style={styles.center}>
              {facts.reasons.join(' · ')}
            </ThemedText>
          )}
          {facts.allergy && (
            <ThemedText
              type="sub"
              themeColor={facts.allergy.safe ? 'leaf' : 'bad'}
              style={[styles.center, styles.bold]}>
              {facts.allergy.safe ? '✓ ' : '! '}
              {facts.allergy.text}
            </ThemedText>
          )}

          {dish && (
            <ThemedView type="card" style={styles.facts}>
              {dinner && (
                <View style={styles.fact}>
                  <ThemedText type="cap" themeColor="textSecondary">
                    Gå i gang
                  </ThemedText>
                  <ThemedText type="title">kl. {clock(startTime(dinner, effort))}</ThemedText>
                  <ThemedText type="foot" themeColor="textSecondary">
                    Spisetid {clock(dinner)}
                  </ThemedText>
                </View>
              )}
              {dinner && <View style={[styles.rule, { backgroundColor: theme.line }]} />}
              <View style={styles.fact}>
                <ThemedText type="cap" themeColor="textSecondary">
                  Ved bordet
                </ThemedText>
                <ThemedText type="title">{facts.eaters.length}</ThemedText>
                <ThemedText type="foot" themeColor="textSecondary" numberOfLines={2}>
                  {facts.eaters.length > 0 ? names(facts.eaters) : 'Ingen spiser med'}
                  {facts.missing.length > 0 && facts.eaters.length > 0 ? ` · uden ${names(facts.missing)}` : ''}
                </ThemedText>
              </View>
            </ThemedView>
          )}

          {dish?.note ? (
            <ThemedText type="sub" style={styles.center}>
              {dish.note}
            </ThemedText>
          ) : null}

          <View style={styles.actions}>
            {dish && (
              <Button
                title="Lav maden"
                onPress={() => router.push('/lav-mad')}
                accessibilityHint="Åbner opskriften trin for trin"
              />
            )}
            {dish?.recipe_url && (
              <Button
                title="Opskrift"
                variant="secondary"
                accessibilityHint="Åbner opskriften i browseren"
                onPress={() => WebBrowser.openBrowserAsync(dish.recipe_url!)}
              />
            )}
            {canEdit && facts.eaters.length > 0 && (
              <Button
                title="Holder det ikke i aften?"
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/byt-ret', params: { uge: mondayOf(date), dag: date } })
                }
              />
            )}
          </View>
        </View>
      ) : (
        <ThemedView type="card" style={styles.card}>
          <ThemedText type="title">Ugens plan mangler</ThemedText>
          <ThemedText themeColor="textSecondary">
            Vælg de dage, I har travlt, så får I et forslag til ugens aftensmad. I bytter det, I vil have noget andet.
          </ThemedText>
          {canEdit && <Button title="Lav et forslag til ugen" onPress={() => router.navigate('/plan')} />}
        </ThemedView>
      )}

      {!meal.loading && <RateMeal dishes={meal.dishes} persons={meal.persons} />}

      {meal.error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {meal.error}
        </ThemedText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  center: {
    textAlign: 'center',
    maxWidth: 480,
  },
  bold: {
    fontWeight: 600,
  },
  facts: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    borderRadius: Radius.card,
    padding: Spacing.three,
    marginTop: Spacing.two,
  },
  fact: {
    flex: 1,
    gap: 2,
    paddingHorizontal: Spacing.two,
  },
  rule: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
  },
  actions: {
    alignSelf: 'stretch',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.two,
  },
});
