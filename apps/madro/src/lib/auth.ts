import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { authParams } from '@/lib/auth-rules';
import { supabase } from '@/lib/supabase';
import { withSessionHold } from '@/providers/session';

export { authParams, looksLikeEmail, PASSWORD_MIN, passwordProblem } from '@/lib/auth-rules';

const projectUrl = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'http://localhost').origin;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/**
 * Er login med Google slået til i Supabase? Knappen vises kun, når det er, så
 * ingen trykker på en knap, der ender i en fejl, før Google er sat op.
 */
export async function googleEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${projectUrl}/auth/v1/settings`, { headers: { apikey: anonKey } });
    if (!res.ok) return false;
    const body = (await res.json()) as { external?: Record<string, boolean> };
    return !!body.external?.google;
  } catch {
    return false;
  }
}

/** Adressen, Google sender tilbage til. På web er det appens egen side, i appen et dybt link. */
export function oauthRedirect(): string {
  if (Platform.OS === 'web') return `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/`;
  return Linking.createURL('auth-callback');
}

/**
 * Log ind med Google. På web skifter siden til Google og kommer tilbage med
 * sessionen i adressen, som Supabase selv læser. I appen åbnes Google i et
 * login-vindue, og sessionen hentes fra adressen, vinduet lukker med.
 */
export async function signInWithGoogle(): Promise<void> {
  const redirectTo = oauthRedirect();
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw error;
    return;
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  // Lukker man vinduet uden at logge ind, sker der ingenting.
  if (result.type === 'success') await sessionFromUrl(result.url);
}

/** Laver en session ud fra adressen, Google sendte tilbage til. Gør ingenting, hvis adressen ikke har en. */
export async function sessionFromUrl(url: string): Promise<boolean> {
  const params = authParams(url);
  if (params.error || params.error_code) {
    const err = new Error(params.error_description || params.error) as Error & { code?: string };
    err.code = params.error_code || params.error;
    throw err;
  }
  if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error) throw error;
    return true;
  }
  if (params.access_token && params.refresh_token) {
    const { error } = await supabase.auth.setSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
    });
    if (error) throw error;
    return true;
  }
  return false;
}

/** Det, man skal gøre, efter at have bedt om at oprette en konto. */
export type SignUpResult = 'verify' | 'signed_in' | 'exists';

/**
 * Opret en konto med e-mail og adgangskode. Supabase sender en kode med seks
 * cifre, som bekræfter, at e-mailen er ens egen, før kontoen kan bruges.
 */
export async function signUpWithPassword(email: string, password: string): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) throw error;
  if (data.session) return 'signed_in';
  // Supabase svarer uden fejl, når e-mailen allerede har en bekræftet konto, men uden identiteter.
  if (data.user && data.user.identities?.length === 0) return 'exists';
  return 'verify';
}

export type CodePurpose = 'login' | 'signup' | 'recovery';

/** Sender (igen) en kode med seks cifre til e-mailen, til det formål koden skal bruges til. */
export async function sendCode(email: string, purpose: CodePurpose): Promise<void> {
  const address = email.trim();
  const { error } =
    purpose === 'login'
      ? await supabase.auth.signInWithOtp({ email: address })
      : purpose === 'signup'
        ? await supabase.auth.resend({ type: 'signup', email: address })
        : await supabase.auth.resetPasswordForEmail(address);
  if (error) throw error;
}

/**
 * Tjekker koden. Ved "glemt adgangskode" logger koden ind, og den nye
 * adgangskode gemmes lige bagefter.
 */
export async function verifyCode(email: string, code: string, purpose: CodePurpose, newPassword?: string) {
  if (purpose === 'recovery' && newPassword) return withSessionHold(() => recover(email, code, newPassword));
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: 'email',
  });
  if (error) throw error;
}

// Koden logger ind; den nye adgangskode gemmes, før appen skifter skærm. Fejler det, logges der ud
// igen, så man bliver på skærmen, ser fejlen og kan prøve igen med en ny kode.
async function recover(email: string, code: string, newPassword: string) {
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: 'recovery',
  });
  if (error) throw error;
  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
  if (updateError) {
    await supabase.auth.signOut({ scope: 'local' });
    throw updateError;
  }
}
