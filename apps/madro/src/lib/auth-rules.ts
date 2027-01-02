// Regler for login uden afhængigheder, så de kan testes med node.

/** Mindste længde på en adgangskode. Samme tal som `minimum_password_length` i supabase/config.toml. */
export const PASSWORD_MIN = 8;

/** Hvad der er galt med en ny adgangskode, eller null, hvis den kan bruges. */
export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Adgangskoden skal have mindst ${PASSWORD_MIN} tegn.`;
  return null;
}

export function looksLikeEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Parametre fra både ?query og #fragment, fordi Supabase bruger begge afhængigt af flowet. */
export function authParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  for (const part of [query, hash]) {
    for (const [key, value] of new URLSearchParams(part)) out[key] = value;
  }
  return out;
}

