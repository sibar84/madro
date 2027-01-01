import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/button';
import { GoogleButton } from '@/components/google-button';
import { Notice } from '@/components/notice';
import { PasswordField } from '@/components/password-field';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { loginNotice } from '@/lib/account';
import {
  authParams,
  googleEnabled,
  looksLikeEmail,
  PASSWORD_MIN,
  passwordProblem,
  sendCode,
  signInWithGoogle,
  signUpWithPassword,
  verifyCode,
  type CodePurpose,
} from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

type Mode = 'login' | 'signup' | 'otp' | 'forgot' | 'verify';

const intro: Record<Mode, string> = {
  login: 'Log ind med din e-mail og adgangskode.',
  signup: 'Opret en konto med din e-mail. Vi sender en kode, så vi ved, at e-mailen er din.',
  otp: 'Vi sender en kode til din e-mail, så du ikke skal huske en adgangskode.',
  forgot: 'Skriv din e-mail. Vi sender en kode, så du kan vælge en ny adgangskode.',
  verify: '',
};

function title(mode: Mode, purpose: CodePurpose) {
  if (mode === 'signup' || (mode === 'verify' && purpose === 'signup')) return 'Opret en konto';
  if (mode === 'forgot' || (mode === 'verify' && purpose === 'recovery')) return 'Glemt adgangskode';
  return 'Familiens madplan, indkøb og budget ét sted.';
}

/**
 * Login og oprettelse: Google, e-mail med adgangskode, eller e-mail med en kode
 * på seks cifre. Alle tre ender i samme konto, når e-mailen er den samme.
 */
export function Login() {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>('login');
  const [purpose, setPurpose] = useState<CodePurpose>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<null | 'main' | 'google' | 'resend'>(null);
  const [error, setError] = useState<string | null>(googleReturnError);
  const [info, setInfo] = useState<string | null>(() => loginNotice.take() ?? null);
  const [google, setGoogle] = useState(false);
  // Sekunder til man må bede om en ny kode. Supabase tillader kun en ny kode hvert minut.
  const [wait, setWait] = useState(0);

  useEffect(() => {
    let live = true;
    googleEnabled().then((on) => live && setGoogle(on));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  function go(next: Mode) {
    setMode(next);
    setError(null);
    setInfo(null);
    setCode('');
    if (next !== 'login') setPassword('');
  }

  function toVerify(p: CodePurpose) {
    setPurpose(p);
    setMode('verify');
    setCode('');
    setPassword('');
    setError(null);
    setWait(60);
  }

  async function run(kind: 'main' | 'google' | 'resend', task: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  const logIn = () =>
    run('main', async () => {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (!error) return; // Navigationen skifter selv, når sessionen kommer.
      if (error.code === 'email_not_confirmed') {
        await sendCode(email, 'signup');
        setInfo('Du mangler at bekræfte din e-mail. Vi har sendt en ny kode.');
        toVerify('signup');
        return;
      }
      throw error;
    });

  const signUp = () =>
    run('main', async () => {
      const result = await signUpWithPassword(email, password);
      if (result === 'exists') {
        setMode('login');
        setInfo('Der er allerede en konto med den e-mail. Log ind, eller vælg "Glemt adgangskode".');
        return;
      }
      if (result === 'verify') toVerify('signup');
    });

  const requestCode = (p: CodePurpose) =>
    run('main', async () => {
      await sendCode(email, p);
      toVerify(p);
    });

  const resend = () =>
    run('resend', async () => {
      await sendCode(email, purpose);
      setWait(60);
    });

  const verify = () =>
    run('main', async () => {
      await verifyCode(email, code, purpose, purpose === 'recovery' ? password : undefined);
    });

  const emailOk = looksLikeEmail(email);
  const newPasswordProblem = password ? passwordProblem(password) : null;

  const emailField = (onSubmit: () => void) => (
    <TextField
      label="Din e-mail"
      value={email}
      onChangeText={setEmail}
      autoCapitalize="none"
      autoComplete="email"
      keyboardType="email-address"
      textContentType="emailAddress"
      inputMode="email"
      onSubmitEditing={onSubmit}
    />
  );

  return (
    <Screen>
      <View style={styles.header}>
        <Logo height={48} style={styles.logo} />
        <ThemedText type="title" accessibilityRole="header">
          {title(mode, purpose)}
        </ThemedText>
        {mode !== 'verify' && <ThemedText themeColor="textSecondary">{intro[mode]}</ThemedText>}
      </View>

      {info && <Notice tone="info">{info}</Notice>}

      {google && (mode === 'login' || mode === 'signup') && (
        <View style={styles.form}>
          <GoogleButton loading={busy === 'google'} onPress={() => run('google', signInWithGoogle)} />
          <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.rule, { backgroundColor: theme.line }]} />
            <ThemedText type="sub" themeColor="textSecondary">
              eller
            </ThemedText>
            <View style={[styles.rule, { backgroundColor: theme.line }]} />
          </View>
        </View>
      )}

      {mode === 'login' && (
        <View style={styles.form}>
          {emailField(() => {})}
          <PasswordField kind="current" label="Adgangskode" value={password} onChangeText={setPassword} onSubmitEditing={logIn} />
          <Button
            title="Log ind"
            variant="ink"
            onPress={logIn}
            loading={busy === 'main'}
            disabled={!emailOk || !password}
          />
          <View style={styles.links}>
            <TextLink title="Glemt adgangskode?" onPress={() => go('forgot')} />
            <TextLink title="Få en kode på mail i stedet" onPress={() => go('otp')} />
          </View>
          <View style={styles.switch}>
            <ThemedText themeColor="textSecondary">Ny i Madro?</ThemedText>
            <Button title="Opret en konto" variant="secondary" onPress={() => go('signup')} />
          </View>
        </View>
      )}

      {mode === 'signup' && (
        <View style={styles.form}>
          {emailField(() => {})}
          <PasswordField
            kind="new"
            label="Vælg en adgangskode"
            hint={newPasswordProblem ?? `Mindst ${PASSWORD_MIN} tegn.`}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => emailOk && !passwordProblem(password) && signUp()}
          />
          <Button
            title="Opret konto"
            variant="ink"
            onPress={signUp}
            loading={busy === 'main'}
            disabled={!emailOk || !!passwordProblem(password)}
          />
          <View style={styles.links}>
            <TextLink title="Har du en konto? Log ind" onPress={() => go('login')} />
          </View>
        </View>
      )}

      {(mode === 'otp' || mode === 'forgot') && (
        <View style={styles.form}>
          {emailField(() => emailOk && requestCode(mode === 'otp' ? 'login' : 'recovery'))}
          <Button
            title="Send kode"
            variant="ink"
            onPress={() => requestCode(mode === 'otp' ? 'login' : 'recovery')}
            loading={busy === 'main'}
            disabled={!emailOk}
          />
          <View style={styles.links}>
            <TextLink title={mode === 'otp' ? 'Log ind med adgangskode' : 'Tilbage til log ind'} onPress={() => go('login')} />
          </View>
        </View>
      )}

      {mode === 'verify' && (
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
            onSubmitEditing={() => purpose !== 'recovery' && code.length === 6 && verify()}
          />
          {purpose === 'recovery' && (
            <PasswordField
              kind="new"
              label="Ny adgangskode"
              hint={newPasswordProblem ?? `Mindst ${PASSWORD_MIN} tegn.`}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={() => code.length === 6 && !passwordProblem(password) && verify()}
            />
          )}
          <Button
            title={purpose === 'recovery' ? 'Gem og log ind' : purpose === 'signup' ? 'Bekræft og log ind' : 'Log ind'}
            variant="ink"
            onPress={verify}
            loading={busy === 'main'}
            disabled={code.length !== 6 || (purpose === 'recovery' && !!passwordProblem(password))}
          />
          <Button
            title={wait > 0 ? `Send en ny kode om ${wait} sek.` : 'Send en ny kode'}
            variant="secondary"
            onPress={resend}
            loading={busy === 'resend'}
            disabled={wait > 0 || !!busy}
          />
          <View style={styles.links}>
            <TextLink title="Brug en anden e-mail" onPress={() => go(purpose === 'signup' ? 'signup' : purpose === 'recovery' ? 'forgot' : 'otp')} />
          </View>
        </View>
      )}

      {error && <Notice>{error}</Notice>}
    </Screen>
  );
}

// Kommer man tilbage fra Google med en fejl på web, står den i adressen. Vis den, og ryd adressen.
function googleReturnError(): string | null {
  if (Platform.OS !== 'web') return null;
  const params = authParams(window.location.href);
  if (!params.error && !params.error_code) return null;
  window.history.replaceState(null, '', window.location.pathname);
  return errorText({ code: params.error_code || params.error, message: params.error_description || params.error });
}

function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <ThemedText style={styles.underline}>{title}</ThemedText>
    </Pressable>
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
  or: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  rule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  links: {
    alignItems: 'flex-start',
  },
  link: {
    minHeight: 44,
    justifyContent: 'center',
  },
  switch: {
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  strong: {
    fontWeight: 600,
  },
  underline: {
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.6,
  },
});
