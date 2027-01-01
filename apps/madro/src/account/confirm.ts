// Sletning kan ikke fortrydes, så man skal skrive et ord for at bekræfte.

export const DELETE_CONFIRM_WORD = 'SLET';

export function isDeleteConfirmed(input: string): boolean {
  return input.trim().toUpperCase() === DELETE_CONFIRM_WORD;
}

export type DeleteWhat = 'account' | 'household';

/** Hvad der sker, skrevet så man ved det, før man trykker. */
export function deleteConsequences(what: DeleteWhat, opts: { alone: boolean; owner: boolean }): string[] {
  if (what === 'household') {
    return [
      'Madplaner, indkøbsliste, faste varer, kvitteringer og budget slettes for hele husstanden.',
      'Alle i husstanden mister adgangen. Deres konti bliver, og de kan oprette eller gå med i en ny husstand.',
      'Det kan ikke fortrydes.',
    ];
  }
  const lines = ['Din login og dine oplysninger (navn, allergier, hvad du ikke kan lide) slettes.'];
  if (opts.alone) {
    lines.push('Du er alene i husstanden, så den slettes også med madplaner, indkøb, kvitteringer og budget.');
  } else {
    lines.push('Husstanden bliver hos de andre, med børnene og det, I har lavet sammen.');
    if (opts.owner) lines.push('Er du den eneste ejer, bliver den voksne, der har været med længst, ejer.');
  }
  lines.push('Det kan ikke fortrydes.');
  return lines;
}

/** Fejlkoderne fra Edge-funktionen delete-account. */
export function deleteErrorText(code: string | undefined): string {
  switch (code) {
    case 'not_allowed':
      return 'Kun husstandens ejer kan slette den.';
    case 'not_authenticated':
      return 'Du er ikke logget ind længere. Log ind igen, og prøv så igen.';
    default:
      return 'Sletningen blev ikke færdig. Prøv igen om lidt. Det, der allerede er slettet, bliver ikke hentet tilbage.';
  }
}
