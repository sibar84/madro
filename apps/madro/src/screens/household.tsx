import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ListGroup, ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { kroner } from '@/economy/budget';
import { ageText, personSummary } from '@/household/people';
import { clock, shortTime } from '@/kitchen/timing';
import { errorText } from '@/lib/errors';
import { shareInvitation } from '@/lib/household';
import { fetchPersons, type FamilyMember } from '@/lib/meal-plan';
import { supabase } from '@/lib/supabase';
import { useHousehold } from '@/providers/household';

/**
 * Husstanden bag avataren: personerne (én side pr. person) og det, der gælder
 * for hele hjemmet. Alt, der før lå spredt på fanerne, findes her.
 */
export function Household() {
  const router = useRouter();
  const { household } = useHousehold();
  const [persons, setPersons] = useState<FamilyMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const adult = household?.role === 'owner' || household?.role === 'adult';
  const year = new Date().getFullYear();

  useFocusEffect(
    useCallback(() => {
      if (!household) return;
      fetchPersons(household.id)
        .then(setPersons)
        .catch((e) => setError(errorText(e)));
    }, [household]),
  );

  async function invite() {
    if (!household) return;
    setInviting(true);
    setError(null);
    try {
      await shareInvitation(household.id, household.name);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setInviting(false);
    }
  }

  if (!household) return null;

  const budget =
    household.food_budget === null
      ? 'Ikke sat'
      : `${kroner(household.food_budget)} om måneden · fra den ${household.payday}.`;

  return (
    <Screen>
      <View style={styles.head}>
        <ThemedText type="title" accessibilityRole="header">
          {household.name}
        </ThemedText>
        {persons && (
          <ThemedText type="sub" themeColor="textSecondary">
            {persons.length === 1 ? 'Én person' : `${persons.length} personer`} spiser med
          </ThemedText>
        )}
      </View>

      <ListGroup title="Personer">
        {persons === null ? (
          <ActivityIndicator accessibilityLabel="Henter husstanden" style={styles.loading} />
        ) : (
          persons.map((person) => {
            const mine = person.id === household.me?.id;
            const age = ageText(person.birth_year, year);
            const title = [person.display_name + (mine ? ' (dig)' : ''), age].filter(Boolean).join(' · ');
            return (
              <ListRow
                key={person.id}
                title={title}
                value={personSummary(person)}
                onPress={() => router.push({ pathname: '/person/[id]', params: { id: person.id } })}
              />
            );
          })
        )}
        {adult && <ListRow title="Tilføj et barn" onPress={() => router.push('/person/ny')} />}
        {adult && (
          <ListRow
            title={inviting ? 'Laver invitation …' : 'Invitér en voksen'}
            value="Den anden voksne får sin egen konto"
            onPress={inviting ? undefined : invite}
          />
        )}
      </ListGroup>

      {adult && (
        <ListGroup title="Hjemmet">
          <ListRow
            title="Spisetid og påmindelse"
            value={`Kl. ${clock(shortTime(household.dinner_time))}`}
            onPress={() => router.push('/spisetid')}
          />
          <ListRow title="Madbudget" value={budget} onPress={() => router.push('/budget')} />
          <ListRow
            title="Faste varer"
            value="Det, I altid skal have med hjem"
            onPress={() => router.push('/faste-varer')}
          />
        </ListGroup>
      )}

      <ListGroup>
        <ListRow title="Send fejl eller forslag" onPress={() => router.push('/feedback')} />
        <ListRow title="Din konto" value="Slet konto eller husstand" onPress={() => router.push('/konto')} />
        <ListRow title="Log ud" danger onPress={() => supabase.auth.signOut()} />
      </ListGroup>

      {error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {
    gap: Spacing.one,
  },
  loading: {
    padding: Spacing.four,
  },
});
