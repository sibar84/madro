import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Ring } from '@/components/brand/ring';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { backOr } from '@/lib/navigation';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { daysText, searchAllergens } from '@/household/people';
import { errorText } from '@/lib/errors';
import { addChild, removePerson, updatePerson, type PersonChanges } from '@/lib/household';
import { fetchPersons, type FamilyMember } from '@/lib/meal-plan';
import { ALLERGENS, DISLIKES, WEEKDAYS, WEEKDAYS_SHORT } from '@/planner/texts';
import { useHousehold } from '@/providers/household';

const allergenLabel = new Map<string, string>(ALLERGENS);

function parseYear(text: string): number | null {
  const value = Number(text);
  return Number.isInteger(value) && value > 1900 && value <= new Date().getFullYear() ? value : null;
}

/**
 * Alt om én person på én side. Kun det, personen har valgt, vises fra start;
 * listerne at vælge fra åbnes først, når man vil tilføje noget.
 */
export function Person({ id }: { id: string }) {
  const router = useRouter();
  const { household } = useHousehold();
  const [person, setPerson] = useState<FamilyMember | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<'allergies' | 'dislikes' | 'days' | 'remove' | null>(null);
  const adult = household?.role === 'owner' || household?.role === 'adult';
  const mine = household?.me?.id === id;
  const editable = adult || mine;

  useFocusEffect(
    useCallback(() => {
      if (!household) return;
      fetchPersons(household.id)
        .then((list) => {
          const found = list.find((p) => p.id === id) ?? null;
          setPerson(found);
          setMissing(!found);
        })
        .catch((e) => setError(errorText(e)));
    }, [household, id]),
  );

  // Gemmer med det samme og ruller tilbage, hvis det ikke lykkes.
  async function change(changes: PersonChanges) {
    if (!person) return;
    const before = person;
    setPerson({ ...person, ...changes });
    setError(null);
    try {
      await updatePerson(person.id, changes);
    } catch (e) {
      setPerson(before);
      setError(errorText(e));
    }
  }

  async function remove() {
    if (!person) return;
    setError(null);
    try {
      await removePerson(person.id);
      backOr(router, '/husstand');
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (missing) {
    return (
      <Screen title="Personen findes ikke længere">
        <ThemedText themeColor="textSecondary">Måske er de fjernet fra husstanden på en anden telefon.</ThemedText>
        <Button title="Tilbage" variant="secondary" onPress={() => backOr(router, '/husstand')} />
      </Screen>
    );
  }
  if (!person) {
    return (
      <Screen>
        {error ? <Notice>{error}</Notice> : <Ring label="Henter personen" />}
      </Screen>
    );
  }

  const toggleOpen = (part: NonNullable<typeof open>) => setOpen(open === part ? null : part);

  return (
    <Screen title={person.display_name}>
      <Stack.Screen options={{ title: person.display_name }} />
      <NameAndYear key={person.id} person={person} editable={editable} onChange={change} />

      <Part
        title="Allergier"
        summary={person.allergies.length === 0 ? 'Ingen allergier' : undefined}>
        {person.allergies.length > 0 && (
          <ChipRow>
            {person.allergies.map((code) => {
              const label = allergenLabel.get(code) ?? code;
              return (
                <Chip
                  key={code}
                  label={label}
                  removable={editable}
                  accessibilityLabel={editable ? `Fjern ${label}` : label}
                  selected
                  disabled={!editable}
                  onPress={() => change({ allergies: person.allergies.filter((a) => a !== code) })}
                />
              );
            })}
          </ChipRow>
        )}
        {editable && (
          <AddToggle label="Tilføj allergi" open={open === 'allergies'} onPress={() => toggleOpen('allergies')} />
        )}
        {open === 'allergies' && (
          <AllergenPicker selected={person.allergies} onPick={(code) => change({ allergies: [...person.allergies, code] })} />
        )}
      </Part>

      <Part
        title="Kan ikke lide"
        summary={person.dislikes.length === 0 ? 'Spiser det hele' : undefined}>
        {person.dislikes.length > 0 && (
          <ChipRow>
            {person.dislikes.map((word) => (
              <Chip
                key={word}
                label={word}
                removable={editable}
                accessibilityLabel={editable ? `Fjern ${word}` : word}
                selected
                disabled={!editable}
                onPress={() => change({ dislikes: person.dislikes.filter((d) => d !== word) })}
              />
            ))}
          </ChipRow>
        )}
        {editable && (
          <AddToggle label="Tilføj noget" open={open === 'dislikes'} onPress={() => toggleOpen('dislikes')} />
        )}
        {open === 'dislikes' && (
          <DislikePicker
            selected={person.dislikes}
            onPick={(word) => change({ dislikes: [...person.dislikes, word] })}
          />
        )}
      </Part>

      <Part
        title="Spiser med"
        summary={
          person.away_days.length === 0
            ? 'Alle dage'
            : person.away_days.length === 7
              ? 'Ingen dage'
              : `Ikke ${daysText(person.away_days)}`
        }>
        {editable && <AddToggle label="Ret dage" open={open === 'days'} onPress={() => toggleOpen('days')} />}
        {open === 'days' && (
          <>
            <ThemedText type="sub" themeColor="textSecondary">
              Vælg de dage, {person.display_name} ikke spiser med, fx ved samvær eller træning.
            </ThemedText>
            <ChipRow>
              {WEEKDAYS_SHORT.map((label, i) => (
                <Chip
                  key={label}
                  label={label}
                  accessibilityLabel={`Ikke med ${WEEKDAYS[i].toLowerCase()}`}
                  selected={person.away_days.includes(i + 1)}
                  onPress={() =>
                    change({
                      away_days: (person.away_days.includes(i + 1)
                        ? person.away_days.filter((d) => d !== i + 1)
                        : [...person.away_days, i + 1]
                      ).sort((a, b) => a - b),
                    })
                  }
                />
              ))}
            </ChipRow>
          </>
        )}
      </Part>

      <ThemedText type="foot" themeColor="textSecondary">
        Allergenerne i retterne er udledt af ingredienslisten. Tjek altid opskriften, før I laver maden.
      </ThemedText>

      {adult && !person.user_id && (
        <View style={styles.part}>
          {open === 'remove' ? (
            <ThemedView type="card" style={styles.confirm}>
              <ThemedText>Fjern {person.display_name} fra husstanden? Planen tager ikke længere hensyn til dem.</ThemedText>
              <View style={styles.actions}>
                <Button title={`Fjern ${person.display_name}`} variant="danger" onPress={remove} style={styles.action} />
                <Button title="Behold" variant="secondary" onPress={() => setOpen(null)} style={styles.action} />
              </View>
            </ThemedView>
          ) : (
            <Button title={`Fjern ${person.display_name}`} variant="secondary" onPress={() => setOpen('remove')} />
          )}
        </View>
      )}

      {error && <Notice>{error}</Notice>}
    </Screen>
  );
}

function NameAndYear({
  person,
  editable,
  onChange,
}: {
  person: FamilyMember;
  editable: boolean;
  onChange: (changes: PersonChanges) => void;
}) {
  const [name, setName] = useState(person.display_name);
  const [year, setYear] = useState(person.birth_year ? String(person.birth_year) : '');

  function saveName() {
    const next = name.trim();
    if (next && next !== person.display_name) onChange({ display_name: next });
    else setName(person.display_name);
  }

  function saveYear() {
    const next = year.trim() === '' ? null : (parseYear(year) ?? person.birth_year);
    if (next !== person.birth_year) onChange({ birth_year: next });
    setYear(next ? String(next) : '');
  }

  return (
    <View style={styles.row}>
      <View style={styles.name}>
        <TextField
          label="Navn"
          value={name}
          onChangeText={setName}
          onBlur={saveName}
          onSubmitEditing={saveName}
          maxLength={60}
          editable={editable}
        />
      </View>
      <View style={styles.year}>
        <TextField
          label="Født"
          value={year}
          onChangeText={setYear}
          onBlur={saveYear}
          onSubmitEditing={saveYear}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="År"
          editable={editable}
        />
      </View>
    </View>
  );
}

function Part({ title, summary, children }: { title: string; summary?: string; children?: ReactNode }) {
  return (
    <View style={styles.part}>
      <ThemedText type="head" accessibilityRole="header">
        {title}
      </ThemedText>
      {summary && <ThemedText themeColor="textSecondary">{summary}</ThemedText>}
      {children}
    </View>
  );
}

function AddToggle({ label, open, onPress }: { label: string; open: boolean; onPress: () => void }) {
  return (
    <Button
      title={open ? 'Færdig' : label}
      variant="secondary"
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={styles.toggle}
    />
  );
}

function AllergenPicker({ selected, onPick }: { selected: string[]; onPick: (code: string) => void }) {
  const [query, setQuery] = useState('');
  const hits = searchAllergens(query, selected);

  return (
    <View style={styles.picker}>
      <TextField label="Søg" value={query} onChangeText={setQuery} placeholder="Fx nødder" autoCorrect={false} />
      {hits.length === 0 ? (
        <ThemedText type="sub" themeColor="textSecondary">
          Ingen af de 14 allergener passer til søgningen.
        </ThemedText>
      ) : (
        <ChipRow>
          {hits.map(([code, label]) => (
            <Chip key={code} label={`+ ${label}`} accessibilityLabel={`Tilføj ${label}`} selected={false} onPress={() => onPick(code)} />
          ))}
        </ChipRow>
      )}
    </View>
  );
}

function DislikePicker({ selected, onPick }: { selected: string[]; onPick: (word: string) => void }) {
  const [word, setWord] = useState('');
  const suggestions = DISLIKES.filter((d) => !selected.includes(d));
  const own = word.trim().toLowerCase();

  function addOwn() {
    if (own && !selected.includes(own)) onPick(own);
    setWord('');
  }

  return (
    <View style={styles.picker}>
      {suggestions.length > 0 && (
        <ChipRow>
          {suggestions.map((d) => (
            <Chip key={d} label={`+ ${d}`} accessibilityLabel={`Tilføj ${d}`} selected={false} onPress={() => onPick(d)} />
          ))}
        </ChipRow>
      )}
      <TextField
        label="Eller skriv selv"
        value={word}
        onChangeText={setWord}
        onSubmitEditing={addOwn}
        placeholder="Fx rosiner"
        returnKeyType="done"
        maxLength={40}
      />
      {own.length > 0 && <Button title={`Tilføj "${own}"`} variant="secondary" onPress={addOwn} />}
    </View>
  );
}

/** Et nyt barn: kun navn og fødselsår. Resten sættes på barnets egen side bagefter. */
export function NewChild() {
  const router = useRouter();
  const { household } = useHousehold();
  const [name, setName] = useState('');
  const [year, setYear] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!household) return;
    setSaving(true);
    setError(null);
    try {
      const id = await addChild(household.id, name.trim(), parseYear(year));
      router.replace({ pathname: '/person/[id]', params: { id } });
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  }

  return (
    <Screen title="Tilføj et barn">
      <ThemedText themeColor="textSecondary">Børn har ingen konto. I styrer deres allergier og dage herfra.</ThemedText>
      <TextField label="Navn" value={name} onChangeText={setName} maxLength={60} autoFocus />
      <TextField
        label="Fødselsår"
        value={year}
        onChangeText={setYear}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="Fx 2021"
      />
      <Button title="Tilføj" onPress={add} loading={saving} disabled={!name.trim()} />
      {error && <Notice>{error}</Notice>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  name: {
    flex: 1,
  },
  year: {
    width: 96,
  },
  part: {
    gap: Spacing.two,
  },
  toggle: {
    alignSelf: 'flex-start',
    minHeight: 44,
  },
  picker: {
    gap: Spacing.three,
  },
  confirm: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  action: {
    flexGrow: 1,
  },
});
