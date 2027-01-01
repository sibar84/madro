import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Appear } from '@/components/appear';
import { Logo } from '@/components/brand/logo';
import { Plate } from '@/components/brand/snit';
import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Fonts, MaxContentWidth, Motion, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { clock, DINNER_TIMES } from '@/kitchen/timing';
import { saveHouseholdSettings } from '@/lib/economy';
import { errorText } from '@/lib/errors';
import { addChild } from '@/lib/household';
import { findInvitationToken } from '@/lib/pending-invitation';
import { supabase } from '@/lib/supabase';
import { useHousehold } from '@/providers/household';

type Child = { name: string; year: number | null };
type Step = 'name' | 'household' | 'dinner' | 'children' | 'invitation';

/** Retterne på det dækkede bord, når husstanden er klar. Kun til illustration. */
const TABLE = [
  'Tacosuppe',
  'Pasta med spinat og fløde',
  'Fiskefrikadeller med kartofler',
  'Kyllingegryde med ris',
  'Fredagspizza',
  'Rødbedesuppe med rugbrød',
  'Frikadeller med rødkål',
];

/** "Silas'" og "Maries": ejefald, som man skriver det på dansk. */
export function genitive(name: string): string {
  const n = name.trim();
  return /[sxz]$/i.test(n) ? `${n}'` : `${n}s`;
}

function parseYear(text: string): number | null {
  const value = Number(text);
  return Number.isInteger(value) && value > 1900 && value <= new Date().getFullYear() ? value : null;
}

/**
 * Første gang efter login, som en kort samtale: ét spørgsmål ad gangen, svarene
 * står som små bobler, og man kan trykke på et svar for at rette det. Husstanden
 * oprettes først til sidst, så intet halvt bliver gemt undervejs.
 */
export function Onboarding({ initialToken }: { initialToken?: string }) {
  const router = useRouter();
  const { refresh } = useHousehold();
  const [mode, setMode] = useState<'create' | 'join'>(initialToken ? 'join' : 'create');
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [dinner, setDinner] = useState<string | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [childName, setChildName] = useState('');
  const [childYear, setChildYear] = useState('');
  const [token, setToken] = useState(initialToken ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Syv tallerkener skal stå på én række, også på en smal telefon.
  const { width } = useWindowDimensions();
  const plate = Math.min(56, Math.floor((Math.min(width, MaxContentWidth) - 2 * Spacing.four - 6 * Spacing.one) / 7));

  const steps: Step[] = mode === 'create' ? ['name', 'household', 'dinner', 'children'] : ['name', 'invitation'];
  const index = steps.indexOf(step);
  const first = name.trim().split(/\s+/)[0] ?? '';

  // Man kan indsætte koden, linket eller hele beskeden. Koden findes i teksten.
  const foundToken = findInvitationToken(token);
  const tokenHint =
    token.trim() && !foundToken ? 'Madro kan ikke finde en invitation i teksten. Kopiér hele beskeden eller linket igen.' : null;

  const question: Record<Step, string> = {
    name: 'Hej. Hvad hedder du?',
    household: `Hvad skal jeres husstand hedde, ${first}?`,
    dinner: 'Hvornår spiser I aftensmad på en hverdag?',
    children: 'Er der børn, der spiser med?',
    invitation: `Indsæt invitationen, du har fået, ${first}.`,
  };
  const answer: Partial<Record<Step, string>> = {
    name: name.trim(),
    household: householdName.trim(),
    dinner: dinner ? `Kl. ${clock(dinner)}` : 'Det finder vi ud af',
    children: children.length ? children.map((c) => c.name).join(', ') : 'Ingen børn',
  };

  function next() {
    setError(null);
    const after = steps[index + 1];
    if (after) setStep(after);
    else finish();
  }

  function addKid() {
    if (!childName.trim()) return;
    setChildren([...children, { name: childName.trim(), year: parseYear(childYear) }]);
    setChildName('');
    setChildYear('');
  }

  async function finish() {
    setBusy(true);
    setError(null);
    if (mode === 'join') {
      const { error } = await supabase.rpc('accept_invitation', { p_token: foundToken, p_display_name: name.trim() });
      setBusy(false);
      if (error) return setError(errorText(error));
      setDone(true);
      return;
    }

    const { data: householdId, error } = await supabase.rpc('create_household', {
      p_name: householdName.trim(),
      p_display_name: name.trim(),
    });
    if (error || !householdId) {
      setBusy(false);
      return setError(error ? errorText(error) : 'Husstanden blev ikke oprettet. Prøv igen.');
    }

    // Husstanden findes nu. Går resten galt, fortsætter vi og siger, hvor det kan rettes.
    const missed: string[] = [];
    if (dinner) {
      try {
        await saveHouseholdSettings(householdId as string, { dinner_time: dinner, food_budget: null, payday: 1 });
      } catch {
        missed.push('spisetiden');
      }
    }
    for (const child of children) {
      try {
        await addChild(householdId as string, child.name, child.year);
      } catch {
        missed.push(child.name);
      }
    }
    if (missed.length) setWarning(`Madro kunne ikke gemme ${missed.join(' og ')}. Du kan tilføje det under Husstand.`);
    setBusy(false);
    setDone(true);
  }

  // Husstanden hentes først nu, for så skifter appen til fanerne.
  async function enter() {
    setLeaving(true);
    await refresh();
    router.replace(mode === 'create' ? '/plan' : '/');
  }

  const canGo: Record<Step, boolean> = {
    name: !!name.trim(),
    household: !!householdName.trim(),
    dinner: true,
    children: !childName.trim(),
    invitation: !!foundToken,
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Logo variant="symbol" height={40} />
        {!done && <Dots count={steps.length} at={index} />}
      </View>

      <View style={styles.log} accessibilityLiveRegion="polite">
        {steps.slice(0, done ? steps.length : index).map((s) => (
          <Answered key={s} question={question[s]} answer={s === 'invitation' ? 'Invitation indsat' : answer[s] ?? ''} onEdit={done ? undefined : () => setStep(s)} />
        ))}

        {done ? (
          <Appear key="done" style={styles.done}>
            <ThemedText type="large" accessibilityRole="header">
              {mode === 'create' ? `Tak, ${first}. Bordet er dækket.` : `Velkommen, ${first}.`}
            </ThemedText>
            {mode === 'create' && (
              <View style={styles.table} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {TABLE.map((dish, i) => (
                  <Appear key={dish} delay={200 + i * Motion.stagger} rise={14} style={styles.seat}>
                    <Plate dish={dish} size={plate} />
                  </Appear>
                ))}
              </View>
            )}
            <ThemedText themeColor="textSecondary">
              {mode === 'create'
                ? `${householdName.trim()} er oprettet. Nu lægger Madro jeres første uge, og bagefter kan du invitere den anden voksne.`
                : 'Du er med i husstanden og ser den samme plan og indkøbsliste som resten.'}
            </ThemedText>
            {warning && <Notice tone="info">{warning}</Notice>}
            <Button
              title={mode === 'create' ? 'Lav jeres første uge' : 'Gå til I dag'}
              variant="ink"
              onPress={enter}
              loading={leaving}
            />
          </Appear>
        ) : (
          <Appear key={step} style={styles.current}>
            <ThemedText type="large" accessibilityRole="header">
              {question[step]}
            </ThemedText>

            {step === 'name' && (
              <TextField
                label="Dit navn"
                value={name}
                onChangeText={setName}
                autoComplete="given-name"
                textContentType="givenName"
                autoFocus
                maxLength={60}
                returnKeyType="next"
                onSubmitEditing={() => canGo.name && next()}
              />
            )}

            {step === 'household' && (
              <>
                <TextField
                  label="Husstandens navn"
                  placeholder="Fx Familien Jensen"
                  value={householdName}
                  onChangeText={setHouseholdName}
                  autoFocus
                  maxLength={60}
                  returnKeyType="next"
                  onSubmitEditing={() => canGo.household && next()}
                />
                <ChipRow>
                  {[`${genitive(first)} hjem`, 'Hjemme hos os'].map((s) => (
                    <Chip key={s} label={s} selected={householdName === s} onPress={() => setHouseholdName(s)} />
                  ))}
                </ChipRow>
              </>
            )}

            {step === 'dinner' && (
              <>
                <ChipRow>
                  {DINNER_TIMES.map((t) => (
                    <Chip key={t} label={clock(t)} selected={dinner === t} onPress={() => setDinner(t)} />
                  ))}
                </ChipRow>
                <ThemedText type="sub" themeColor="textSecondary">
                  Madro siger til, når det er tid at gå i gang. Fredag og weekend kan I rette senere.
                </ThemedText>
              </>
            )}

            {step === 'children' && (
              <>
                {children.length > 0 && (
                  <ChipRow>
                    {children.map((c, i) => (
                      <Chip
                        key={`${c.name}-${i}`}
                        label={c.year ? `${c.name}, ${c.year}` : c.name}
                        accessibilityLabel={`Fjern ${c.name}`}
                        selected
                        removable
                        onPress={() => setChildren(children.filter((_, j) => j !== i))}
                      />
                    ))}
                  </ChipRow>
                )}
                <View style={styles.childRow}>
                  <View style={styles.grow}>
                    <TextField label="Barnets navn" value={childName} onChangeText={setChildName} maxLength={60} onSubmitEditing={addKid} />
                  </View>
                  <View style={styles.year}>
                    <TextField
                      label="Født"
                      value={childYear}
                      onChangeText={(v) => setChildYear(v.replace(/\D/g, '').slice(0, 4))}
                      keyboardType="number-pad"
                      placeholder="2018"
                      maxLength={4}
                      onSubmitEditing={addKid}
                    />
                  </View>
                </View>
                <Button title="Tilføj barnet" variant="secondary" onPress={addKid} disabled={!childName.trim()} />
                <ThemedText type="sub" themeColor="textSecondary">
                  Børn har ingen konto. Allergier og det, de ikke kan lide, kan du skrive på bagefter.
                </ThemedText>
              </>
            )}

            {step === 'invitation' && (
              <>
                <TextField
                  label="Invitation"
                  placeholder="Indsæt linket eller beskeden"
                  value={token}
                  onChangeText={setToken}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                />
                {tokenHint && <Notice>{tokenHint}</Notice>}
              </>
            )}

            {error && <Notice>{error}</Notice>}

            <Button
              title={
                step === 'dinner' && !dinner
                  ? 'Det finder vi ud af senere'
                  : step === 'children'
                    ? children.length
                      ? 'Opret husstanden'
                      : 'Ingen børn, opret husstanden'
                    : step === 'invitation'
                      ? 'Gå med i husstanden'
                      : 'Videre'
              }
              variant={step === 'dinner' && !dinner ? 'secondary' : 'ink'}
              onPress={next}
              loading={busy}
              disabled={!canGo[step]}
            />
          </Appear>
        )}
      </View>

      {!done && (
        <View style={styles.links}>
          {index <= 1 && (
            <LinkButton
              title={mode === 'create' ? 'Jeg har en invitation' : 'Opret en ny husstand i stedet'}
              onPress={() => {
                const to = mode === 'create' ? 'join' : 'create';
                setMode(to);
                setError(null);
                if (step !== 'name') setStep(to === 'join' ? 'invitation' : 'household');
              }}
            />
          )}
          <LinkButton title="Din konto: log ud eller slet" onPress={() => router.navigate('/konto')} />
        </View>
      )}
    </Screen>
  );
}

/** Et besvaret spørgsmål: spørgsmålet lille og svaret som en boble. Tryk for at rette. */
function Answered({ question, answer, onEdit }: { question: string; answer: string; onEdit?: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.answered}>
      <ThemedText type="sub" themeColor="textSecondary" style={styles.pastQuestion}>
        {question}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${answer}. Ret svaret`}
        disabled={!onEdit}
        onPress={onEdit}
        style={({ pressed }) => [styles.bubble, { backgroundColor: theme.text }, pressed && styles.pressed]}>
        <ThemedText themeColor="background" numberOfLines={2}>
          {answer}
        </ThemedText>
      </Pressable>
    </View>
  );
}

function Dots({ count, at }: { count: number; at: number }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Spørgsmål ${at + 1} af ${count}`} style={styles.dots}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[styles.dot, { width: i === at ? 20 : 6, backgroundColor: i <= at ? theme.text : theme.line }]}
        />
      ))}
    </View>
  );
}

function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <ThemedText type="sub" themeColor="textSecondary" style={styles.underline}>
        {title}
      </ThemedText>
      <Icon name="chevron-right" size={16} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.three,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  log: {
    gap: Spacing.three,
  },
  // Besvarede spørgsmål fylder én linje hver, så det aktuelle spørgsmål bliver på skærmen.
  answered: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  pastQuestion: {
    flex: 1,
    fontFamily: Fonts.display,
    fontWeight: 700,
  },
  bubble: {
    maxWidth: '50%',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 20,
    borderBottomRightRadius: 6,
  },
  current: {
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  done: {
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  table: {
    flexDirection: 'row',
    gap: Spacing.one,
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  seat: {
    alignItems: 'center',
  },
  childRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  year: {
    width: 104,
  },
  links: {
    gap: Spacing.one,
    alignItems: 'flex-start',
  },
  link: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
  },
  underline: {
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.6,
  },
});
