import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { errorText } from '@/lib/errors';
import { findInvitationToken } from '@/lib/pending-invitation';
import { supabase } from '@/lib/supabase';
import { useHousehold } from '@/providers/household';

// Første gang efter login: opret en husstand, eller gå med i en med en invitation.
export function Onboarding({ initialToken }: { initialToken?: string }) {
  const router = useRouter();
  const { refresh } = useHousehold();
  const [mode, setMode] = useState<'create' | 'join'>(initialToken ? 'join' : 'create');
  const [name, setName] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [token, setToken] = useState(initialToken ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Man kan indsætte koden, linket eller hele beskeden. Koden findes i teksten.
  const foundToken = findInvitationToken(token);
  const tokenHint = token.trim() && !foundToken ? 'Madro kan ikke finde en invitation i teksten. Kopiér hele beskeden eller linket igen.' : null;

  async function submit() {
    setBusy(true);
    setError(null);
    const { error } =
      mode === 'create'
        ? await supabase.rpc('create_household', { p_name: householdName.trim(), p_display_name: name.trim() })
        : await supabase.rpc('accept_invitation', { p_token: foundToken, p_display_name: name.trim() });
    if (error) {
      setBusy(false);
      setError(errorText(error));
      return;
    }
    await refresh();
  }

  const ready = name.trim() && (mode === 'create' ? householdName.trim() : !!foundToken);

  return (
    <Screen>
      <View style={styles.header}>
        <Logo variant="symbol" height={56} style={styles.logo} />
        <ThemedText type="large" accessibilityRole="header">
          Velkommen
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          {mode === 'create'
            ? 'Opret jeres husstand. Bagefter kan du invitere den anden voksne og tilføje børnene.'
            : 'Indsæt invitationen, du har fået fra din husstand.'}
        </ThemedText>
      </View>

      <View style={styles.form}>
        <TextField label="Dit navn" value={name} onChangeText={setName} autoComplete="given-name" />
        {mode === 'create' ? (
          <TextField
            label="Husstandens navn"
            placeholder="Fx Familien Jensen"
            value={householdName}
            onChangeText={setHouseholdName}
          />
        ) : (
          <TextField
            label="Invitation"
            placeholder="Indsæt linket eller beskeden"
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
        {mode === 'join' && tokenHint && (
          <ThemedText type="sub" themeColor="bad" accessibilityRole="alert">
            {tokenHint}
          </ThemedText>
        )}
        <Button
          title={mode === 'create' ? 'Opret husstand' : 'Gå med i husstanden'}
          variant="ink"
          onPress={submit}
          loading={busy}
          disabled={!ready}
        />
        <Button
          variant="secondary"
          title={mode === 'create' ? 'Jeg har en invitation' : 'Opret en ny husstand i stedet'}
          onPress={() => {
            setMode(mode === 'create' ? 'join' : 'create');
            setError(null);
          }}
        />
      </View>

      {error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}

      <Button variant="secondary" title="Din konto: log ud eller slet" onPress={() => router.navigate('/konto')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.two,
    marginTop: Spacing.five,
  },
  logo: {
    marginBottom: Spacing.two,
  },
  form: {
    gap: Spacing.three,
  },
});
