import { useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";

import { Plate } from "@/components/brand/snit";
import { ThemedText } from "@/components/themed-text";
import { Ease, Motion, Radius, Spacing } from "@/constants/theme";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useTheme } from "@/hooks/use-theme";
import type { CatalogDish } from "@/lib/meal-plan";
import type { PlannedDay } from "@/planner/engine";
import { WEEKDAYS, WEEKDAYS_SHORT } from "@/planner/texts";

type WeekStripProps = {
  days: PlannedDay[];
  dishes: Map<string, CatalogDish>;
  /** Datoen, der vises under striben. */
  selected: string;
  today: string;
  onSelect: (date: string) => void;
  /**
   * Tæller op, når familien siger ja til ugen. Så bliver de syv tallerkener sat
   * på bordet én efter én, mandag først: ugen er klar.
   */
  settle?: number;
};

/**
 * Ugen som syv små tallerkener. Tryk på en dag for at se den under striben.
 * Dage, der er gået, er dæmpede, og i dag har en prik.
 */
export function WeekStrip({
  days,
  dishes,
  selected,
  today,
  onSelect,
  settle = 0,
}: WeekStripProps) {
  const theme = useTheme();

  return (
    <View style={styles.row} role="tablist" aria-label="Ugens dage">
      {days.map((day, index) => {
        const dish = day.dishId ? dishes.get(day.dishId) : undefined;
        const isSelected = day.date === selected;
        const isToday = day.date === today;
        const past = day.date < today;
        const when = isToday ? ", i dag" : past ? ", har været" : "";
        return (
          <Pressable
            key={day.date}
            role="tab"
            aria-selected={isSelected}
            accessibilityLabel={`${WEEKDAYS[day.weekday - 1]}: ${dish?.name ?? "ingen aftensmad"}${when}`}
            onPress={() => onSelect(day.date)}
            style={({ pressed }) => [
              styles.day,
              isSelected && { backgroundColor: theme.card },
              pressed && styles.pressed,
            ]}
          >
            {/* Dage, der har været, dæmpes på tallerkenen, ikke i teksten, så ugedagen stadig kan læses. */}
            <View style={past && !isSelected && styles.past}>
              {dish ? (
                <SetDown settle={settle} delay={index * Motion.stagger}>
                  <Plate dish={dish.name} size={38} />
                </SetDown>
              ) : (
                <View style={[styles.empty, { borderColor: theme.line }]} />
              )}
            </View>
            <ThemedText
              type="foot"
              themeColor={isToday || isSelected ? "text" : "textSecondary"}
              style={isToday && styles.bold}
            >
              {WEEKDAYS_SHORT[day.weekday - 1]}
            </ThemedText>
            <View
              style={[
                styles.dot,
                { backgroundColor: isToday ? theme.text : "transparent" },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * En tallerken, der løftes lidt og sættes ned igen. Kører kun, når `settle` skifter,
 * ikke når skærmen åbnes. Ved reduceret bevægelse står den stille.
 */
function SetDown({
  settle,
  delay,
  children,
}: {
  settle: number;
  delay: number;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  const [t] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (settle === 0 || still) return;
    t.setValue(0);
    const anim = Animated.timing(t, {
      toValue: 1,
      duration: Motion.move,
      delay,
      easing: Easing.bezier(...Ease),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [settle, still, delay, t]);

  const translateY = t.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 0],
  });
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] });
  return (
    <Animated.View style={{ transform: [{ translateY }, { scale }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 2,
  },
  day: {
    flex: 1,
    minHeight: 80,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    borderRadius: Radius.small + 6,
  },
  empty: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  past: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
  bold: {
    fontWeight: 700,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
