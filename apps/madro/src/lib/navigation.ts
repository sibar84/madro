import type { Href, useRouter } from 'expo-router';

/** Går tilbage, eller til fallback hvis siden blev åbnet direkte (fx fra et link på web). */
export function backOr(router: ReturnType<typeof useRouter>, fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
