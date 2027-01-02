import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { deleteConsequences, DELETE_CONFIRM_WORD, isDeleteConfirmed, type DeleteWhat } from '@/account/confirm';
import { Button } from '@/components/button';
import { PasswordField } from '@/components/password-field';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { countMembers, deleteData, loginNotice } from '@/lib/account';
import { PASSWORD_MIN, passwordProblem } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useHousehold } from '@/providers/household';
import { useSession } from '@/providers/session';

/** Din konto: log ud, slet husstanden (ejer) eller slet kontoen. */
export function Account() {
  const router = useRouter();
  const { session } = useSession();
  const { household, refresh } = useHousehold();
  const [members, setMembers] = useState<number | null>(null);
  const [open, setOpen] = useState<DeleteWhat | null>(null);
  const owner = household?.role === 'owner';

  useEffect(() => {
    if (!household) return;
    countMembers(household.id)
      .then(setMembers)
      .catch(() => setMembers(null));
  }, [household]);

  // Uden svar regnes man for ikke at være alene. Så lover teksten ikke for meget.
  const alone = !household || members === 1;

  async function confirmDelete(what: DeleteWhat) {
    await deleteData(what, household?.id);
    if (what === 'account') {
      loginNotice.set('Din konto er slettet.');
      // Kontoen findes ikke længere, så der logges kun ud på denne enhed.
      await supabase.auth.signOut({ scope: 'local' });
      return;
    }
    await refresh();
    router.replace('/onboarding');
  }

  return (
    <Screen title="Din konto">
      <ThemedView type="card" style={styles.card}>
        <ThemedText type="cap" themeColor="textSecondary">
          Logget ind som
        </ThemedText>
        <ThemedText type="head">{session?.user.email}</ThemedText>
        {household && (
          <ThemedText themeColor="textSecondary">
            {household.name} · {owner ? 'ejer' : household.role === 'adult' ? 'voksen' : 'teenager'}
          </ThemedText>
        )}
      </ThemedView>

      <Button title="Log ud" variant="secondary" onPress={() => supabase.auth.signOut()} />

      <PasswordPanel google={!!session?.user.identities?.some((i) => i.provider === 'google')} />

      <View style={styles.section}>
        <ThemedText type="title">Slet data</ThemedText>
        <ThemedText themeColor="textSecondary">
          Du kan altid slette dine data i Madro. Sletningen sker med det samme.
        </ThemedText>
      </View>

      {household && owner && (
        <DeletePanel
          title="Slet husstanden"
          lines={deleteConsequences('household', { alone, owner })}
          open={open === 'household'}
          onOpen={() => setOpen('household')}
          onCancel={() => setOpen(null)}
          onConfirm={() => confirmDelete('household')}
        />
      )}

      <DeletePanel
        title="Slet min konto"
        lines={deleteConsequences('account', { alone, owner })}
        open={open === 'account'}
        onOpen={() => setOpen('account')}
        onCancel={() => setOpen(null)}
        onConfirm={() => confirmDelete('account')}
      />
    </Screen>
  );
}

/** Vælg eller skift adgangskode, så man også kan logge ind uden en kode på mail. */
function PasswordPanel({ google }: { google: boolean }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const problem = password ? passwordProblem(password) : null;

  async function save() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setError(errorText(error));
      return;
    }
    setSaved(true);
    setOpen(false);
    setPassword('');
  }

  return (
    <View style={styles.section}>
      <ThemedText type="title">Login</ThemedText>
      <ThemedText themeColor="textSecondary">
        {google ? 'Du kan logge ind med Google. ' : ''}Med en adgangskode kan du logge ind med din e-mail uden at vente på en kode.
      </ThemedText>
      {saved && <Notice tone="info">Adgangskoden er gemt.</Notice>}
      {open ? (
        <View style={styles.form}>
          <PasswordField
            kind="new"
            label="Ny adgangskode"
            hint={problem ?? `Mindst ${PASSWORD_MIN} tegn.`}
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            onSubmitEditing={() => !passwordProblem(password) && save()}
          />
          <Button title="Gem adgangskoden" variant="ink" onPress={save} loading={busy} disabled={!!passwordProblem(password)} />
          <Button title="Fortryd" variant="secondary" onPress={() => setOpen(false)} disabled={busy} />
          {error && <Notice>{error}</Notice>}
        </View>
      ) : (
        <Button
          title="Vælg en ny adgangskode …"
          variant="secondary"
          onPress={() => {
            setOpen(true);
            setSaved(false);
          }}
        />
      )}
    </View>
  );
}

function DeletePanel({
  title,
  lines,
  open,
  onOpen,
  onCancel,
  onConfirm,
}: {
  title: string;
  lines: string[];
  open: boolean;
  onOpen: () => void;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  if (!open) return <Button title={`${title} …`} variant="secondary" onPress={onOpen} />;
  // Panelet bygges på ny hver gang, det åbnes, så ordet og fejlen starter tomme.
  return <ConfirmPanel title={title} lines={lines} onCancel={onCancel} onConfirm={onConfirm} />;
}

function ConfirmPanel({
  title,
  lines,
  onCancel,
  onConfirm,
}: {
  title: string;
  lines: string[];
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <ThemedView type="badSoft" style={styles.card}>
      <ThemedText type="title">{title}</ThemedText>
      {lines.map((line) => (
        <ThemedText key={line}>• {line}</ThemedText>
      ))}
      <TextField
        label={`Skriv ${DELETE_CONFIRM_WORD} for at bekræfte`}
        value={word}
        onChangeText={setWord}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!busy}
        onSubmitEditing={() => isDeleteConfirmed(word) && confirm()}
      />
      <Button title={title} variant="danger" onPress={confirm} loading={busy} disabled={!isDeleteConfirmed(word)} />
      <Button title="Fortryd" variant="secondary" onPress={onCancel} disabled={busy} />
      {error && <Notice>{error}</Notice>}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  form: {
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  section: {
    gap: Spacing.one,
    marginTop: Spacing.three,
  },
});
