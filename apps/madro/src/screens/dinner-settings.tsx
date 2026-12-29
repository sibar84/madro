import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useReminders } from '@/hooks/use-reminders';
import { clock, DINNER_TIMES, shortTime } from '@/kitchen/timing';
import { saveHouseholdSettings } from '@/lib/economy';
import { errorText } from '@/lib/errors';
import { remindersSupported } from '@/lib/reminders';
import { useHousehold } from '@/providers/household';

/** Hvornår familien spiser, og om telefonen skal minde om at gå i gang. */
export function DinnerSettings() {
  const { household, refresh } = useHousehold();
  const reminder = useReminders();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canEdit = household?.role === 'owner' || household?.role === 'adult';
  const dinner = shortTime(household?.dinner_time ?? '17:30');

  async function onDinner(time: string) {
    if (!household || time === dinner) return;
    setSaving(true);
    setError(null);
    try {
      await saveHouseholdSettings(household.id, {
        dinner_time: time,
        food_budget: household.food_budget,
        payday: household.payday,
      });
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  async function onRemind() {
    setError(null);
    if (!(await reminder.toggle())) {
      setError('Telefonen giver ikke lov til beskeder. Slå det til under Indstillinger på telefonen.');
    }
  }

  return (
    <Screen>
      <View style={styles.section}>
        <ThemedText type="head" accessibilityRole="header">
          Spisetid
        </ThemedText>
        <ChipRow>
          {DINNER_TIMES.map((time) => (
            <Chip
              key={time}
              label={clock(time)}
              accessibilityLabel={`Spisetid ${clock(time)}`}
              selected={dinner === time}
              disabled={!canEdit || saving}
              onPress={() => onDinner(time)}
            />
          ))}
        </ChipRow>
        {!canEdit && (
          <ThemedText type="sub" themeColor="textSecondary">
            En voksen kan ændre spisetiden.
          </ThemedText>
        )}
      </View>

      <View style={styles.section}>
        <ThemedText type="head" accessibilityRole="header">
          Påmindelse
        </ThemedText>
        {remindersSupported ? (
          <>
            <ThemedText themeColor="textSecondary">
              Telefonen giver besked, når det er tid at gå i gang med aftensmaden. Det gælder kun denne telefon.
            </ThemedText>
            <Button
              title={reminder.on ? 'Slå påmindelser fra' : 'Påmind mig'}
              variant="secondary"
              accessibilityState={{ checked: reminder.on }}
              onPress={onRemind}
            />
          </>
        ) : (
          <ThemedText themeColor="textSecondary">Påmindelser virker i appen på telefonen.</ThemedText>
        )}
      </View>

      {error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
});
