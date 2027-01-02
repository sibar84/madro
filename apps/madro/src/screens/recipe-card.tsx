import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { Notice } from '@/components/notice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { errorText } from '@/lib/errors';
import {
  deleteRecipe,
  fetchRecipe,
  findRecipes,
  importError,
  importRecipe,
  recipeFromDishLink,
  saveRecipe,
  siteOf,
  type Recipe,
  type RecipeSuggestion,
  type SavedRecipe,
} from '@/lib/recipes';
import { useHousehold } from '@/providers/household';

/** Opskriften til dagens ret: hent den fra et link, gem den, og gå i gang med madlavningstilstanden. */
export function RecipeCard({
  dishId,
  dishName,
  recipeUrl,
}: {
  dishId: string;
  dishName: string;
  /** Rettens eget link. Så hentes opskriften derfra i stedet for at søge efter en. */
  recipeUrl?: string | null;
}) {
  const { household } = useHousehold();
  const [saved, setSaved] = useState<SavedRecipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState('');
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!household) return;
    fetchRecipe(household.id, dishId)
      .then(setSaved)
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [household, dishId]);

  useEffect(load, [load]);

  // Uden gemt opskrift finder Madro selv forslag hos danske opskriftssider.
  const [found, setFound] = useState<{ dish: string; list: RecipeSuggestion[] } | null>(null);
  useEffect(() => {
    if (!household || loading || saved || recipeUrl) return;
    let current = true;
    findRecipes(household.id, dishName)
      .then((list) => current && setFound({ dish: dishName, list }))
      .catch(() => current && setFound({ dish: dishName, list: [] }));
    return () => {
      current = false;
    };
  }, [household, dishName, loading, saved, recipeUrl]);
  const suggestions = found?.dish === dishName ? found.list : null;
  const searching = !saved && !recipeUrl && suggestions === null;

  async function onFetchOwn() {
    if (!household || !recipeUrl) return;
    setBusy(true);
    setError(null);
    try {
      setSaved(await recipeFromDishLink(household.id, dishId, recipeUrl));
    } catch (e) {
      setError(await importError(e));
    } finally {
      setBusy(false);
    }
  }

  async function onFetch(link = url) {
    if (!household) return;
    setUrl(link);
    setBusy(true);
    setError(null);
    try {
      setDraft(await importRecipe(household.id, link));
    } catch (e) {
      setError(await importError(e));
    } finally {
      setBusy(false);
    }
  }

  async function onSave() {
    if (!household || !draft) return;
    setBusy(true);
    setError(null);
    try {
      await saveRecipe(household.id, dishId, url.trim(), draft);
      setDraft(null);
      setUrl('');
      load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    if (!saved) return;
    setBusy(true);
    setError(null);
    try {
      await deleteRecipe(saved.id);
      setSaved(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;

  return (
    <ThemedView type="card" style={styles.card}>
      <ThemedText type="head">Opskrift</ThemedText>

      {saved ? (
        <>
          <ThemedText>
            {saved.title}: {saved.ingredients.length} ingredienser og {saved.steps.length} trin. Den er klar til Lav maden.
          </ThemedText>
          <Button title="Fjern opskriften" variant="secondary" onPress={onRemove} loading={busy} />
        </>
      ) : draft ? (
        <>
          <ThemedText type="title">{draft.title}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {draft.ingredients.length} ingredienser og {draft.steps.length} trin
            {draft.servings ? `, til ${draft.servings} personer` : ''}.
          </ThemedText>
          <ThemedText type="foot" themeColor="textSecondary">
            Tjek, at det ligner opskriften. Gemmes den, bliver den opskriften til {dishName}.
          </ThemedText>
          <Button title="Gem til retten" onPress={onSave} loading={busy} />
          <Button title="Prøv et andet link" variant="secondary" onPress={() => setDraft(null)} />
        </>
      ) : (
        <>
          {recipeUrl ? (
            <>
              <ThemedText themeColor="textSecondary">
                Retten har en opskrift på {siteOf(recipeUrl)}. Hent den ind, så får du den trin for trin med timere.
              </ThemedText>
              <Button title="Hent opskriften" variant="secondary" onPress={onFetchOwn} loading={busy} />
            </>
          ) : searching ? (
            <View style={styles.searching}>
              <ActivityIndicator accessibilityLabel="Leder efter opskrifter" />
              <ThemedText themeColor="textSecondary">Leder efter opskrifter på {dishName} …</ThemedText>
            </View>
          ) : suggestions && suggestions.length > 0 ? (
            <>
              <ThemedText themeColor="textSecondary">Her er opskrifter på {dishName}. Vælg én, så får du den trin for trin med timere.</ThemedText>
              {suggestions.map((s) => (
                <View key={s.url} style={styles.suggestion}>
                  <View style={styles.grow}>
                    <ThemedText>{s.title}</ThemedText>
                    <ThemedText type="foot" themeColor="textSecondary">
                      {s.site}
                    </ThemedText>
                  </View>
                  <Button
                    title="Vælg"
                    variant="secondary"
                    accessibilityLabel={`Vælg ${s.title} fra ${s.site}`}
                    onPress={() => onFetch(s.url)}
                    disabled={busy}
                  />
                </View>
              ))}
            </>
          ) : (
            <ThemedText themeColor="textSecondary">
              Sæt et link ind til opskriften på {dishName}, så får du den trin for trin med timere.
            </ThemedText>
          )}
          <TextField
            label={recipeUrl || (suggestions && suggestions.length > 0) ? 'Eller sæt jeres eget link ind' : 'Link til opskriften'}
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://"
          />
          <View>
            <Button
              title="Hent fra linket"
              variant="secondary"
              onPress={() => onFetch()}
              loading={busy}
              disabled={url.trim().length < 8}
            />
          </View>
        </>
      )}

      {error && <Notice>{error}</Notice>}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  searching: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  grow: {
    flex: 1,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.three,
  },
});
