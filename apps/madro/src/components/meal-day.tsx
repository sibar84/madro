import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { DaySlice, Plate, PlateBand } from '@/components/brand/snit';
import { Button } from '@/components/button';
import { FamilyNote } from '@/components/family-note';
import { AllergyLine } from '@/components/allergy-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import type { CatalogDish, FamilyMember } from '@/lib/meal-plan';
import { eatersOnDay, offersFor, pantryFor, type Offer, type PantryFood, type PlannedDay, type Wish } from '@/planner/engine';
import { allergyText } from '@/household/people';
import { useTheme } from '@/hooks/use-theme';
import { mainReason, names, reasonText } from '@/planner/texts';

type MealDayProps = {
  label: string;
  day: PlannedDay;
  dish: CatalogDish | undefined;
  persons: FamilyMember[];
  /** Ugens tilbud, så begrundelsen kan sige hvilken vare og butik. */
  offers?: Offer[];
  /** Det, der er i huset, så begrundelsen kan sige hvad der skal bruges. */
  pantry?: PantryFood[];
  /** Familiens ønsker, så begrundelsen kan sige hvem der ønskede retten. */
  wishes?: Wish[];
  onSwap?: () => void;
  swapping?: boolean;
  /** Dagen efter spises der rester af retten, så den laves i dobbelt portion. */
  double?: boolean;
  /** Dagen i dag: kortet får en tydelig kant. */
  highlight?: boolean;
  /** En dag, der er gået: dæmpet og uden knapper. */
  past?: boolean;
  /**
   * band = tallerken i toppen af kortet, slice = dagens snit ved datoen,
   * plate = tallerken ved siden af retten (den valgte dag i ugen).
   */
  art?: 'band' | 'slice' | 'plate';
};

/**
 * Hvem der har allergier blandt dem, der spiser med, og om retten er fri for dem.
 * Ugeplanen vælger aldrig en ret med et allergen, men en ret kan være valgt i hånden.
 */
function allergyLine(dish: CatalogDish, eaters: FamilyMember[]) {
  const allergic = eaters.filter((p) => p.allergies.length > 0);
  if (allergic.length === 0) return null;
  const codes = [...new Set(allergic.flatMap((p) => p.allergies))];
  const contained = codes.filter((c) => dish.allergens.includes(c));
  if (contained.length > 0) {
    const who = allergic.filter((p) => p.allergies.some((c) => contained.includes(c)));
    return {
      safe: false,
      text: `Indeholder ${allergyText(contained)}, som ${names(who)} ikke tåler`,
    };
  }
  return {
    safe: true,
    text: `Fri for ${allergyText(codes)} · passer til ${names(allergic)}`,
  };
}

/** Hvem der spiser med, hvorfor retten er valgt, og om den passer til allergierne. */
export function dayFacts(
  day: PlannedDay,
  dish: CatalogDish | undefined,
  persons: FamilyMember[],
  offers: Offer[] = [],
  pantry: PantryFood[] = [],
  wishes: Wish[] = [],
) {
  const eaters = persons.filter((p) => day.eaters.includes(p.id));
  const missing = persons.filter((p) => !day.eaters.includes(p.id));
  const deal = dish ? offersFor(dish, offers, day.date)[0] : undefined;
  const used = dish ? pantryFor(dish, pantry, day.date) : [];
  const wishers = dish ? eaters.filter((p) => wishes.some((w) => w.dishId === dish.id && w.personId === p.id)) : [];
  const main = mainReason(day.reasons);
  const reason = main ? reasonText(main, eaters, deal, used, wishers) : null;
  const allergy = dish ? allergyLine(dish, eaters) : null;
  return { eaters, missing, reason, allergy };
}

/** Én dags aftensmad med begrundelser, hvem der spiser med, og knapper til at bytte og se opskriften. */
export function MealDay({
  label,
  day,
  dish,
  persons,
  offers = [],
  pantry = [],
  wishes = [],
  onSwap,
  swapping,
  double,
  highlight,
  past,
  art,
}: MealDayProps) {
  const theme = useTheme();
  // På smalle telefoner (320 pt) giver en mindre tallerken retten plads til at stå på få linjer.
  const { width } = useWindowDimensions();
  const plateSize = width < 380 ? 72 : 112;
  const { eaters, missing, reason, allergy } = dayFacts(day, dish, persons, offers, pantry, wishes);
  const title = dish?.name ?? (day.dishId ? 'Retten findes ikke længere' : 'Ingen aftensmad hjemme');
  // Dem, der plejer at spise med på ugedagen. Står dagen tom, kan de stadig vælge en ret.
  const home = eatersOnDay(persons, day.weekday);

  return (
    <ThemedView
      type="card"
      style={[styles.card, highlight && { borderColor: theme.text, borderWidth: 2 }, past && styles.past]}>
      {art === 'band' && dish && (
        <View style={styles.band}>
          <PlateBand dish={dish.name} />
        </View>
      )}
      {art === 'plate' ? (
        <View style={styles.plateRow}>
          {dish && <Plate dish={dish.name} size={plateSize} />}
          <View style={styles.plateText}>
            <ThemedText type="cap" themeColor={highlight ? 'text' : 'textSecondary'}>
              {label}
            </ThemedText>
            <ThemedText type="title">{title}</ThemedText>
          </View>
        </View>
      ) : (
        <>
          <View style={styles.labelRow}>
            {art === 'slice' && dish && <DaySlice dish={dish.name} size={32} today={highlight} />}
            <ThemedText type="cap" themeColor={highlight ? 'text' : 'textSecondary'}>
              {label}
            </ThemedText>
          </View>
          <ThemedText type="title">{title}</ThemedText>
        </>
      )}

      {reason && dish ? (
        <ThemedText type="sub" themeColor="textSecondary">
          {reason}
        </ThemedText>
      ) : null}
      {allergy && (
        <AllergyLine safe={allergy.safe} text={allergy.text} />
      )}
      {dish && missing.length > 0 && eaters.length > 0 && (
        <ThemedText type="sub" themeColor="textSecondary">
          Uden {names(missing)}
        </ThemedText>
      )}
      {dish && double && <ThemedText type="sub">Lav dobbelt portion. Dagen efter spiser I resterne.</ThemedText>}
      {dish?.note ? <ThemedText type="sub">{dish.note}</ThemedText> : null}
      {dish && <FamilyNote key={dish.id} dishId={dish.id} />}

      {!past && (onSwap || dish?.recipe_url) && (
        <View style={styles.actions}>
          {onSwap && (eaters.length > 0 || (!dish && home.length > 0)) && (
            <Button
              title={dish ? 'Byt ret' : 'Vælg en ret'}
              accessibilityHint={dish ? 'Byt retten, spis rester eller spis ude' : undefined}
              variant="secondary"
              onPress={onSwap}
              loading={swapping}
              style={styles.action}
            />
          )}
          {dish?.recipe_url && (
            <Button
              title="Se opskriften"
              variant="secondary"
              accessibilityHint="Åbner opskriften i browseren"
              onPress={() => WebBrowser.openBrowserAsync(dish.recipe_url!)}
              style={styles.action}
            />
          )}
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.two,
    overflow: 'hidden',
  },
  band: {
    marginTop: -Spacing.four,
    marginHorizontal: -Spacing.four,
    marginBottom: Spacing.two,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  plateText: {
    flex: 1,
    gap: Spacing.one,
  },
  past: {
    opacity: 0.6,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  action: {
    flexGrow: 1,
  },
});
