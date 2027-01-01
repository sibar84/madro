import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { loginNotice } from '@/lib/account';
import { errorText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

// Login uden adgangskode: man får en 6-cifret kode på mail og skriver den her.
export function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice] = useState(() => loginNotice.take());
  // Sekunder til man må bede om en ny kode. Supabase tillader kun en ny kode hvert minut.
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim() });
    setBusy(false);
    if (error) setError(errorText(error));
    else {
      setStep('code');
      setWait(60);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    // Ved succes skifter navigationen selv, når sessionen kommer.
    if (error) setError(errorText(error));
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Logo height={48} style={styles.logo} />
        <ThemedText type="title" accessibilityRole="header">
          Familiens madplan, indkøb og budget ét sted.
        </ThemedText>
        <ThemedText themeColor="textSecondary">Log ind med din e-mail. Vi sender en kode, så du ikke skal huske en adgangskode.</ThemedText>
      </View>

      {notice && <Notice tone="info">{notice}</Notice>}

      {step === 'email' ? (
        <View style={styles.form}>
          <TextField
            label="Din e-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            onSubmitEditing={sendCode}
          />
          <Button title="Send kode" variant="ink" onPress={sendCode} loading={busy} disabled={!email.includes('@')} />
        </View>
      ) : (
        <View style={styles.form}>
          <ThemedText>
            Vi har sendt en kode med seks cifre til <ThemedText style={styles.strong}>{email.trim()}</ThemedText>. Kan du ikke
            finde mailen, så kig i spam.
          </ThemedText>
          <TextField
            label="Kode fra mailen"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            onSubmitEditing={verify}
          />
          <Button title="Log ind" variant="ink" onPress={verify} loading={busy} disabled={code.length !== 6} />
          <Button
            title={wait > 0 ? `Send en ny kode om ${wait} sek.` : 'Send en ny kode'}
            variant="secondary"
            onPress={sendCode}
            disabled={wait > 0 || busy}
          />
          <Button
            title="Brug en anden e-mail"
            variant="secondary"
            onPress={() => {
              setStep('email');
              setCode('');
              setError(null);
            }}
          />
        </View>
      )}

      {error && <Notice>{error}</Notice>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.two,
    marginTop: Spacing.five,
  },
  // Logoet får luft over titlen; det er skærmens ene rødbede-element, så knapperne er blæk.
  logo: {
    marginBottom: Spacing.four,
  },
  form: {
    gap: Spacing.three,
  },
  strong: {
    fontWeight: 600,
  },
});
