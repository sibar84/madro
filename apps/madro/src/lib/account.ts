import { deleteErrorText, type DeleteWhat } from '@/account/confirm';
import { supabase } from '@/lib/supabase';

// En kort besked, der vises på login-skærmen efter en sletning.
let notice: string | undefined;
export const loginNotice = {
  set(text: string) {
    notice = text;
  },
  take() {
    const text = notice;
    notice = undefined;
    return text;
  },
};

/** Antal medlemmer med konto i husstanden, så man kan se, om man er alene. */
export async function countMembers(householdId: string): Promise<number> {
  const { count, error } = await supabase
    .from('memberships')
    .select('user_id', { count: 'exact', head: true })
    .eq('household_id', householdId);
  if (error) throw error;
  return count ?? 0;
}

/** Sletter kontoen eller husstanden via Edge-funktionen. Kaster en tekst, man kan vise. */
export async function deleteData(what: DeleteWhat, householdId?: string): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', {
    body: what === 'household' ? { what, household_id: householdId } : { what },
  });
  if (!error) return;
  let code: string | undefined;
  const response = (error as { context?: unknown }).context;
  if (response instanceof Response) {
    code = await response
      .json()
      .then((body: { error?: string }) => body.error)
      .catch(() => undefined);
  }
  if (!code) console.error('Madro-fejl', 'delete-account', error.message);
  throw new Error(deleteErrorText(code));
}
