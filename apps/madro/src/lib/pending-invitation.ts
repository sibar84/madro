// En invitation fra et link huskes, mens brugeren logger ind, og bruges i onboarding.
let pending: string | undefined;

export const pendingInvitation = {
  set(token: string) {
    pending = token;
  },
  take() {
    const token = pending;
    pending = undefined;
    return token;
  },
};

/** Hvor web-appen ligger. Links i invitationer peger hertil, så de også virker uden appen. */
const APP_URL = process.env.EXPO_PUBLIC_APP_URL ?? 'https://madro-vij0.netlify.app/app';

/** Et link, der virker i en browser og åbner invitationen. */
export function invitationLink(token: string) {
  return `${APP_URL}/invitation?token=${token}`;
}

/**
 * Finder invitationen i det, brugeren indsætter: selve koden, linket eller hele beskeden.
 * Koden er 64 tegn (0-9 og a-f).
 */
export function findInvitationToken(text: string): string | null {
  return text.match(/[0-9a-f]{64}/i)?.[0].toLowerCase() ?? null;
}
