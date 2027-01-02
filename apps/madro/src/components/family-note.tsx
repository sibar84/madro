import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { fetchDishNote, saveDishNote, type DishNote } from '@/lib/dish-notes';
import { errorText } from '@/lib/errors';
import { useHousehold } from '@/providers/household';

/**
 * Familiens egen note på retten, fx "Mormors, med persille". Alle i husstanden
 * kan skrive den, og den følger retten fra uge til uge. Giv den key={dishId},
 * så den starter forfra, når retten skiftes.
 */
export function FamilyNote({ dishId }: { dishId: string }) {
  const { household } = useHousehold();
  const householdId = household?.id;
  const [note, setNote] = useState<DishNote | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!householdId) return;
    let current = true;
    fetchDishNote(householdId, dishId)
      .then((n) => current && setNote(n))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [householdId, dishId]);

  if (!householdId) return null;

  async function save() {
    if (draft === null || !householdId) return;
    setSaving(true);
    setError(null);
    try {
      await saveDishNote(householdId, dishId, draft);
      setNote(draft.trim() ? { note: draft.trim(), updatedBy: null, updatedAt: new Date().toISOString() } : null);
      setDraft(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  if (draft !== null) {
    return (
      <View style={styles.edit}>
        <TextField
          label="Jeres note"
          value={draft}
          onChangeText={setDraft}
          placeholder="Fx Mormors, eller dobbelt op til madpakker"
          maxLength={280}
          multiline
          autoFocus
        />
        {error && <Notice>{error}</Notice>}
        <View style={styles.actions}>
          <Button title="Gem noten" variant="ink" onPress={save} loading={saving} style={styles.action} />
          <Button title="Fortryd" variant="secondary" onPress={() => setDraft(null)} style={styles.action} />
        </View>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={note ? `Jeres note: ${note.note}. Ret noten` : 'Skriv en note til retten'}
      onPress={() => setDraft(note?.note ?? '')}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {note ? (
        <ThemedText type="sub">
          <ThemedText type="sub" style={styles.strong}>
            Jeres note:{' '}
          </ThemedText>
          {note.note}
        </ThemedText>
      ) : (
        <ThemedText type="sub" themeColor="textSecondary" style={styles.link}>
          Skriv en note til retten
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  strong: {
    fontWeight: 600,
  },
  link: {
    textDecorationLine: 'underline',
  },
  edit: {
    gap: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  action: {
    flexGrow: 1,
  },
});
