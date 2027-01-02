import { useKeepAwake } from 'expo-keep-awake';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Plate } from '@/components/brand/snit';
import { ProgressRing } from '@/components/brand/progress-ring';
import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Colors, Ease, Fonts, Motion, Radius, Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { today } from '@/lib/meal-plan';
import { fetchRecipe, importError, recipeFromDishLink, siteOf, type SavedRecipe } from '@/lib/recipes';
import { formatTimer, remainingSeconds, spoken, voiceCommand, type VoiceCommand } from '@/kitchen/cooking';
import { mondayOf } from '@/planner/engine';
import { useHousehold } from '@/providers/household';

// Madlavningen er altid mørk, som i prototypen: den lyser ikke køkkenet op om aftenen,
// og de store lyse bogstaver kan læses på en armslængdes afstand.
const C = Colors.dark;

/**
 * Lav mad, håndfri: ét trin ad gangen i stor skrift, skærmen holdes tændt, og
 * man kommer videre med et tryk hvor som helst i højre side, et stryg, piletasterne
 * eller (i browsere, der kan) ved at sige "næste". Timerne er rødbedens ring.
 */
export function Cooking() {
  const router = useRouter();
  const { household } = useHousehold();
  const date = today();
  const { plan, dishes, loading: planLoading } = useMealPlan(mondayOf(date));
  const dishId = plan?.days.find((d) => d.date === date)?.dishId ?? null;
  const dish = dishId ? dishes.get(dishId) : undefined;
  const [recipe, setRecipe] = useState<SavedRecipe | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Når retten ikke har en gemt opskrift, men har sit eget link, hentes opskriften derfra.
  const [importing, setImporting] = useState(false);
  const recipeUrl = dish?.recipe_url ?? null;

  useKeepAwake(undefined, { suppressDeactivateWarnings: true });

  useEffect(() => {
    if (planLoading || !household || !dishId) return;
    let current = true;
    (async () => {
      try {
        const saved = await fetchRecipe(household.id, dishId);
        if (saved || !recipeUrl) {
          if (current) setRecipe(saved);
          return;
        }
        if (current) setImporting(true);
        const fetched = await recipeFromDishLink(household.id, dishId, recipeUrl);
        if (current) setRecipe(fetched);
      } catch (e) {
        if (current) setError(await importError(e));
      } finally {
        if (current) {
          setImporting(false);
          setLoaded(true);
        }
      }
    })();
    return () => {
      current = false;
    };
  }, [household, dishId, planLoading, recipeUrl]);

  const waiting = planLoading || (!!household && !!dishId && !loaded);
  if (waiting)
    return (
      <View style={[styles.fill, styles.centered, { backgroundColor: C.background }]}>
        <StatusBar style="light" />
        <Ring label={importing && recipeUrl ? `Henter opskriften fra ${siteOf(recipeUrl)}` : 'Henter opskriften'} />
      </View>
    );

  if (!dishId) {
    return (
      <Screen title="Ingen aftensmad i dag">
        <ThemedText themeColor="textSecondary">Der står ingen ret på planen i dag.</ThemedText>
        <Button title="Gå til Plan" variant="secondary" onPress={() => router.navigate('/plan')} />
      </Screen>
    );
  }

  if (!recipe || recipe.steps.length === 0) {
    return (
      <Screen title={dish ? dish.name : 'Ingen opskrift'}>
        <ThemedText themeColor="textSecondary">
          {error
            ? `${error}${recipeUrl ? ' Du kan stadig åbne opskriften i browseren.' : ''}`
            : 'Retten har ingen opskrift endnu. Under Køkken kan du vælge én af Madros forslag eller sætte jeres eget link ind.'}
        </ThemedText>
        {recipeUrl && (
          <Button title="Se opskriften i browseren" onPress={() => WebBrowser.openBrowserAsync(recipeUrl)} />
        )}
        <Button title="Gå til Køkken" variant="secondary" onPress={() => router.navigate('/kokken')} />
      </Screen>
    );
  }

  return <HandsFree recipe={recipe} dishName={dish?.name} onClose={() => router.back()} onDone={() => router.navigate('/')} />;
}

function HandsFree({
  recipe,
  dishName,
  onClose,
  onDone,
}: {
  recipe: SavedRecipe;
  dishName?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  const still = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [showList, setShowList] = useState(false);
  // Slut for hvert trins nedtælling i ms. Et trin uden nøgle har ingen kørende timer.
  const [timers, setTimers] = useState<Record<number, number>>({});
  // Timere, der allerede har sagt til, så de kun vibrerer én gang.
  const rung = useRef(new Set<number>());
  const [now, setNow] = useState(() => Date.now());
  const count = recipe.steps.length;
  const step = recipe.steps[index];
  const last = index === count - 1;

  // Trinet glider ind fra den side, man går mod.
  const [slide] = useState(() => new Animated.Value(1));
  const [direction, setDirection] = useState(1);
  useEffect(() => {
    if (still) return;
    slide.setValue(0);
    const anim = Animated.timing(slide, { toValue: 1, duration: Motion.swap, easing: Easing.bezier(...Ease), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [index, slide, still]);

  const go = useCallback(
    (to: number) => {
      if (to >= count) {
        setDone(true);
        return;
      }
      if (to < 0) return;
      setDirection(to > index ? 1 : -1);
      setIndex(to);
    },
    [count, index],
  );

  const startTimer = useCallback(() => {
    const seconds = recipe.steps[index].timer_seconds;
    if (seconds === null || timers[index] !== undefined) return;
    setNow(Date.now());
    setTimers((t) => ({ ...t, [index]: Date.now() + seconds * 1000 }));
  }, [index, recipe.steps, timers]);

  // Uret går kun, mens en timer kører.
  const running = Object.keys(timers).length > 0;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);

  // Stemmen: læser trinet op og lytter efter "næste", "tilbage", "start timer" og "gentag".
  const voice = useVoice(
    useCallback(
      (command: VoiceCommand) => {
        if (command === 'next') go(index + 1);
        if (command === 'back') go(index - 1);
        if (command === 'timer') startTimer();
        if (command === 'repeat') say(recipe.steps[index].text);
      },
      [go, index, recipe.steps, startTimer],
    ),
  );
  useEffect(() => {
    if (voice.on && !done) say(step.text);
  }, [voice.on, step.text, done]);

  // Når en timer løber ud: vibration på telefonen, og stemmen siger det, hvis den er slået til.
  useEffect(() => {
    for (const [key, endAt] of Object.entries(timers)) {
      const i = Number(key);
      if (!rung.current.has(i) && remainingSeconds(endAt, now) === 0) {
        rung.current.add(i);
        if (Platform.OS !== 'web') Vibration.vibrate([0, 400, 200, 400]);
        if (voice.on) say(`Tiden er gået for trin ${i + 1}`);
      }
    }
  }, [now, timers, voice.on]);

  // Tastatur på web: pilene og mellemrum bladrer, T starter timeren.
  useEffect(() => {
    if (Platform.OS !== 'web' || done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === ' ') go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
      else if (e.key.toLowerCase() === 't') startTimer();
      else if (e.key === 'Escape') onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index, startTimer, done, onClose]);

  // Stryg mod venstre for næste trin, mod højre for forrige. Fedtede fingre skal ikke ramme en knap.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -60) go(index + 1);
          else if (g.dx > 60) go(index - 1);
        },
      }),
    [go, index],
  );

  if (done) {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: C.background }]}>
        <StatusBar style="light" />
        <View style={[styles.fill, styles.centered, styles.doneWrap]}>
          {dishName && <Plate dish={dishName} size={wide ? 240 : 180} />}
          <ThemedText type="large" style={[styles.center, { color: C.text }]} accessibilityLiveRegion="polite">
            Velbekomme
          </ThemedText>
          <ThemedText style={[styles.center, { color: C.textSecondary }]}>
            Alle {count} trin er lavet. I morgen spørger Madro, hvordan det smagte.
          </ThemedText>
          <View style={styles.doneActions}>
            <BigButton title="Tilbage til I dag" onPress={onDone} primary />
            <BigButton title="Se trinene igen" onPress={() => setDone(false)} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const endAt = timers[index];
  const left = endAt === undefined ? null : remainingSeconds(endAt, now);
  const others = Object.entries(timers)
    .map(([k, end]) => ({ i: Number(k), left: remainingSeconds(end, now) }))
    .filter((t) => t.i !== index);
  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [direction * 28, 0] });
  const textSize = wide ? 48 : width < 380 ? 28 : 34;

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: C.background }]}>
      <StatusBar style="light" />
      <View style={[styles.page, wide && styles.pageWide]}>
        {/* Top: luk, hvor langt man er, ingredienser og stemme. */}
        <View style={styles.top}>
          <IconButton label="Luk madlavningen" onPress={onClose}>
            <Icon name="close" tint={C.text} />
          </IconButton>
          <View style={styles.title}>
            <ThemedText type="cap" style={{ color: C.textSecondary }} numberOfLines={1}>
              {recipe.title}
            </ThemedText>
            <ThemedText type="head" style={{ color: C.text }}>
              Trin {index + 1} af {count}
            </ThemedText>
          </View>
          <Chip label="Ingredienser" selected={showList} onPress={() => setShowList(!showList)} />
          {voice.supported && (
            <Chip label={voice.on ? 'Stemme til' : 'Stemme'} selected={voice.on} onPress={voice.toggle} />
          )}
        </View>

        <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {recipe.steps.map((_, i) => (
            <View key={i} style={[styles.segment, { backgroundColor: i <= index ? C.text : C.line }]} />
          ))}
        </View>

        {voice.on && (
          <ThemedText type="foot" style={{ color: C.textSecondary }} accessibilityLiveRegion="polite">
            {voice.listening ? 'Lytter. Sig "næste", "tilbage", "start timer" eller "gentag".' : 'Stemmen starter …'}
          </ThemedText>
        )}

        {showList ? (
          <ScrollView style={styles.fill} contentContainerStyle={styles.list}>
            {recipe.ingredients.map((item, i) => (
              <ThemedText key={i} style={[styles.ingredient, { color: C.text, borderColor: C.line }]}>
                {item}
              </ThemedText>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.fill} {...swipe.panHandlers}>
            <ScrollView style={styles.fill} contentContainerStyle={styles.stepWrap}>
              <Animated.View style={{ opacity: still ? 1 : slide, transform: [{ translateX: still ? 0 : translateX }] }}>
                <ThemedText
                  accessibilityLiveRegion="polite"
                  style={[styles.stepText, { color: C.text, fontSize: textSize, lineHeight: Math.round(textSize * 1.22) }]}>
                  {step.text}
                </ThemedText>
              </Animated.View>

              {step.timer_seconds !== null && (
                <View style={styles.timer}>
                  {left === null ? (
                    <BigButton title={`Start timer · ${spoken(step.timer_seconds)}`} onPress={startTimer} />
                  ) : (
                    <ProgressRing
                      value={1 - left / step.timer_seconds}
                      size={wide ? 220 : 168}
                      stroke={wide ? 18 : 14}
                      color={C.beet}
                      track={C.line}
                      label={left > 0 ? `${formatTimer(left)} tilbage af timeren` : 'Tiden er gået'}>
                      <ThemedText
                        style={[styles.timerText, { color: left > 0 ? C.text : C.beet, fontSize: wide ? 44 : 34 }]}
                        accessibilityRole={left > 0 ? 'timer' : 'alert'}>
                        {left > 0 ? formatTimer(left) : 'Nu!'}
                      </ThemedText>
                    </ProgressRing>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {others.length > 0 && (
          <View style={styles.others}>
            {others.map((t) => (
              <Chip
                key={t.i}
                label={`Trin ${t.i + 1} · ${t.left > 0 ? formatTimer(t.left) : 'tiden er gået'}`}
                alert={t.left === 0}
                onPress={() => go(t.i)}
              />
            ))}
          </View>
        )}

        <View style={styles.nav}>
          <BigButton title="Tilbage" onPress={() => go(index - 1)} disabled={index === 0} />
          <BigButton title={last ? 'Færdig' : 'Næste trin'} onPress={() => go(index + 1)} primary grow />
        </View>
        {Platform.OS === 'web' && wide && (
          <ThemedText type="foot" style={[styles.center, { color: C.textSecondary }]}>
            Piletasterne bladrer, T starter timeren, Esc lukker.
          </ThemedText>
        )}
      </View>
    </SafeAreaView>
  );
}

/** Læser en tekst op på dansk (web). Stopper det, der blev læst før. */
function say(text: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'da-DK';
  window.speechSynthesis.speak(u);
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

/**
 * Stemmestyring med browserens talegenkendelse (Chrome, Edge, Safari). Findes den
 * ikke, er knappen der ikke. Genkendelsen genstartes, når browseren stopper den.
 */
function useVoice(onCommand: (c: VoiceCommand) => void) {
  const Ctor =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ??
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
      : undefined;
  const supported = typeof Ctor === 'function';
  const [on, setOn] = useState(false);
  const [listening, setListening] = useState(false);
  const handler = useRef(onCommand);
  useEffect(() => {
    handler.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    if (!on || !supported) return;
    let active = true;
    const rec = new (Ctor as new () => Recognition)();
    rec.lang = 'da-DK';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue;
        const command = voiceCommand(e.results[i][0].transcript);
        if (command) handler.current(command);
      }
    };
    rec.onerror = (e) => {
      // Uden lov til mikrofonen giver det ingen mening at blive ved.
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        active = false;
        setOn(false);
      }
    };
    rec.onend = () => {
      setListening(false);
      if (active) rec.start();
    };
    rec.start();
    return () => {
      active = false;
      rec.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [on, supported, Ctor]);

  return { supported, on, listening, toggle: () => setOn((v) => !v) };
}

function BigButton({
  title,
  onPress,
  primary,
  disabled,
  grow,
}: {
  title: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  grow?: boolean;
}) {
  // Primær er kerne på mørkt, ikke rødbede: skærmens ene rødbede er timerens ring.
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.big,
        grow && styles.grow,
        primary ? { backgroundColor: C.text } : { borderColor: C.line, borderWidth: 2 },
        (pressed || disabled) && { opacity: disabled ? 0.35 : 0.75 },
      ]}>
      <ThemedText type="head" style={{ color: primary ? C.background : C.text }}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

function Chip({ label, selected, alert, onPress }: { label: string; selected?: boolean; alert?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected ? { backgroundColor: C.text, borderColor: C.text } : { borderColor: alert ? C.beet : C.line },
        pressed && { opacity: 0.75 },
      ]}>
      <ThemedText type="sub" style={{ color: selected ? C.background : alert ? C.beet : C.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function IconButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { borderColor: C.line }, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  page: {
    flex: 1,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  pageWide: {
    paddingHorizontal: Spacing.five,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  // Titlen får plads til "Trin 10 af 12" på én linje; ellers går knapperne ned på næste linje.
  title: {
    flexGrow: 1,
    flexBasis: 180,
    minWidth: 0,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: Radius.pill,
  },
  stepWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.five,
    paddingVertical: Spacing.four,
  },
  stepText: {
    fontFamily: Fonts.display,
    fontWeight: 700,
    letterSpacing: -0.3,
  },
  timer: {
    alignItems: 'center',
  },
  timerText: {
    fontFamily: Fonts.display,
    fontWeight: 700,
    fontVariant: ['tabular-nums'],
  },
  others: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  nav: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  big: {
    minHeight: 64,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingVertical: Spacing.three,
  },
  ingredient: {
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  doneWrap: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  doneActions: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
});
