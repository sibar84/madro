import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ListGroup, ListRow } from '@/components/list-row';
import { QrCode } from '@/components/qr-code';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { kroner } from '@/economy/budget';
import { ageText, allergyText, daysText } from '@/household/people';
import { useTheme } from '@/hooks/use-theme';
import { clock, shortTime } from '@/kitchen/timing';
import { errorText } from '@/lib/errors';
import { createInvitationLink, shareInvitation } from '@/lib/household';
import { fetchPersons, type FamilyMember } from '@/lib/meal-plan';
import { supabase } from '@/lib/supabase';
import { useHousehold } from '@/providers/household';

/**
 * Husstanden bag avataren, som "dækket bord"-prototypen: familien som en række
 * avatarer øverst, og det vigtigste om den valgte person lige under. Hjemmets
 * indstillinger og kontoen står nederst.
 */
export function Household() {
  const router = useRouter();
  const { household } = useHousehold();
  const [persons, setPersons] = useState<FamilyMember[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviting, setInviting] = useState<'share' | 'qr' | null>(null);
  const [qrLink, setQrLink] = useState<string | null>(null);
  const adult = household?.role === 'owner' || household?.role === 'adult';
  const year = new Date().getFullYear();

  const load = useCallback(() => {
    if (!household) return;
    setError(null);
    fetchPersons(household.id)
      .then(setPersons)
      .catch((e) => setError(errorText(e)));
  }, [household]);
  useFocusEffect(load);

  // Begge veje laver en ny invitation. QR-koden er til, når den anden voksne står ved siden af.
  async function invite(how: 'share' | 'qr') {
    if (!household) return;
    setInviting(how);
    setError(null);
    try {
      const link = await createInvitationLink(household.id);
      if (how === 'qr') setQrLink(link);
      else await shareInvitation(household.name, link);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setInviting(null);
    }
  }

  if (!household) return null;

  const budget =
    household.food_budget === null
      ? 'Ikke sat endnu'
      : `${kroner(household.food_budget)} om måneden · fra den ${household.payday}.`;
  // Man selv er valgt fra start; ellers den første i husstanden.
  const person = persons?.find((p) => p.id === selected) ?? persons?.find((p) => p.id === household.me?.id) ?? persons?.[0];

  return (
    <Screen title="Hjemme hos os" subtitle={household.name}>
      {persons === null ? (
        error ? (
          <Notice action={{ title: 'Prøv igen', onPress: load }}>{error}</Notice>
        ) : (
          <Ring label="Henter husstanden" />
        )
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="tablist"
            aria-label="Personer i husstanden"
            style={styles.peopleScroll}
            contentContainerStyle={styles.people}>
            {persons.map((p) => (
              <Avatar
                key={p.id}
                name={p.display_name}
                you={p.id === household.me?.id}
                selected={p.id === person?.id}
                onPress={() => setSelected(p.id)}
              />
            ))}
            {adult && <AddAvatar onPress={() => router.push('/person/ny')} />}
          </ScrollView>

          {person && (
            <PersonFacts
              person={person}
              you={person.id === household.me?.id}
              year={year}
              onOpen={() => router.push({ pathname: '/person/[id]', params: { id: person.id } })}
            />
          )}

          {adult && (
            <ListGroup>
              <ListRow
                title={inviting === 'share' ? 'Laver invitationen …' : 'Invitér en voksen'}
                value="Den anden voksne får sin egen konto og ser den samme plan"
                onPress={inviting ? undefined : () => invite('share')}
                leading={<Icon name="plus" size={22} />}
              />
              <ListRow
                title={inviting === 'qr' ? 'Laver QR-koden …' : 'Vis en QR-kode'}
                value="Den anden voksne scanner den med sin telefon"
                onPress={inviting ? undefined : () => invite('qr')}
                leading={<Icon name="qr" size={22} />}
              />
            </ListGroup>
          )}

          {adult && qrLink && (
            <View style={styles.qr}>
              <QrCode value={qrLink} label="QR-kode med invitationen til husstanden" />
              <ThemedText type="sub" themeColor="textSecondary" style={styles.qrText}>
                Scan med kameraet på den anden voksnes telefon. Koden virker i 7 dage.
              </ThemedText>
              <Button title="Skjul QR-koden" variant="secondary" onPress={() => setQrLink(null)} />
            </View>
          )}
        </>
      )}

      {persons !== null && error && <Notice>{error}</Notice>}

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

      <ListGroup title="Dig">
        <ListRow title="Send fejl eller forslag" onPress={() => router.push('/feedback')} />
        <ListRow title="Din konto" value="Log ud, slet konto eller husstand" onPress={() => router.push('/konto')} />
        <ListRow title="Log ud" danger onPress={() => supabase.auth.signOut()} />
      </ListGroup>
    </Screen>
  );
}

function Avatar({ name, you, selected, onPress }: { name: string; you: boolean; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const first = name.trim().split(/\s+/)[0] ?? name;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      aria-selected={selected}
      accessibilityLabel={you ? `${name}, dig` : name}
      onPress={onPress}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
      <View
        style={[
          styles.avatar,
          selected
            ? { backgroundColor: theme.text, borderColor: theme.background, outlineColor: theme.text }
            : { backgroundColor: theme.card, borderColor: theme.line },
          selected && styles.avatarSelected,
        ]}>
        <ThemedText themeColor={selected ? 'background' : 'text'} style={styles.initial}>
          {first.charAt(0).toUpperCase()}
        </ThemedText>
      </View>
      <ThemedText type="sub" numberOfLines={1} style={[styles.personName, selected && styles.strong]}>
        {you ? `${first} (dig)` : first}
      </ThemedText>
    </Pressable>
  );
}

function AddAvatar({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Tilføj et barn"
      onPress={onPress}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
      <View style={[styles.avatar, styles.dashed, { borderColor: theme.textSecondary }]}>
        <Icon name="plus" size={26} color="textSecondary" />
      </View>
      <ThemedText type="sub" themeColor="textSecondary" numberOfLines={1} style={styles.personName}>
        Tilføj barn
      </ThemedText>
    </Pressable>
  );
}

/** Det vigtigste om én person, så man kan se det uden at åbne siden. */
function PersonFacts({ person, you, year, onOpen }: { person: FamilyMember; you: boolean; year: number; onOpen: () => void }) {
  const theme = useTheme();
  const age = ageText(person.birth_year, year);
  const role = [person.user_id ? 'Voksen' : 'Barn', age].filter(Boolean).join(' · ');
  const first = person.display_name.trim().split(/\s+/)[0] ?? person.display_name;
  const eats =
    person.away_days.length === 0
      ? 'Alle dage'
      : person.away_days.length === 7
        ? 'Spiser ikke med lige nu'
        : `Ikke ${daysText(person.away_days)}`;
  const facts: [string, string][] = [
    ['Tåler ikke', person.allergies.length ? capital(allergyText(person.allergies)) : 'Intet'],
    ['Kan ikke lide', person.dislikes.length ? capital(person.dislikes.join(', ')) : 'Spiser det hele'],
    ['Spiser med', eats],
  ];

  return (
    <View style={styles.facts} accessibilityRole="summary">
      <View style={styles.factsHead}>
        <ThemedText type="title" accessibilityRole="header">
          {person.display_name}
          {you ? ' (dig)' : ''}
        </ThemedText>
        <ThemedText type="sub" themeColor="textSecondary">
          {role}
        </ThemedText>
      </View>
      <View style={[styles.table, { borderTopColor: theme.line }]}>
        {facts.map(([k, v]) => (
          <View key={k} style={[styles.fact, { borderBottomColor: theme.line }]}>
            <ThemedText type="sub" themeColor="textSecondary" style={styles.factKey}>
              {k}
            </ThemedText>
            <ThemedText style={styles.factValue}>{v}</ThemedText>
          </View>
        ))}
      </View>
      {person.allergies.length > 0 && (
        <ThemedText type="sub" themeColor="textSecondary">
          Planen undgår retter med {allergyText(person.allergies)}, når {first} spiser med. Tjek altid opskriften.
        </ThemedText>
      )}
      <Button title={you ? 'Ret dine oplysninger' : `Ret ${first}`} variant="secondary" onPress={onOpen} />
    </View>
  );
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const styles = StyleSheet.create({
  qr: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  qrText: {
    textAlign: 'center',
    maxWidth: 320,
  },
  // Rækken må gå ud til skærmkanten og rulles, så en stor familie ikke bryder i to linjer.
  peopleScroll: {
    marginHorizontal: -Spacing.four,
    flexGrow: 0,
  },
  people: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  person: {
    width: 72,
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Den valgte person får en ring i blæk med luft imellem, som i prototypen.
  avatarSelected: {
    borderWidth: 3,
    outlineWidth: 2,
    outlineStyle: 'solid',
  },
  dashed: {
    borderStyle: 'dashed',
    borderWidth: 1.5,
  },
  initial: {
    fontFamily: Fonts.display,
    fontWeight: 700,
    fontSize: 26,
    lineHeight: 30,
  },
  personName: {
    maxWidth: 72,
    textAlign: 'center',
  },
  strong: {
    fontWeight: 600,
  },
  pressed: {
    opacity: 0.7,
  },
  facts: {
    gap: Spacing.three,
  },
  factsHead: {
    gap: Spacing.half,
  },
  table: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  fact: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  factKey: {
    width: 112,
  },
  factValue: {
    flex: 1,
  },
});
