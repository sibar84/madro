import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, WideContentWidth } from '@/constants/theme';

type ScreenProps = {
  children: ReactNode;
  tabs?: boolean;
  /**
   * Skærmens titel i Bricolage, som på fanerne. Bruges på sider under
   * navigationen, hvor bjælken kun har tilbage-knappen.
   */
  title?: string;
  /** En linje under titlen, fx husstandens navn. */
  subtitle?: string;
  /** Skærmen bruger <Columns>, så den må blive bredere på store skærme. */
  wide?: boolean;
};

/** Fælles ramme for en skærm: sikker afstand til kanter og en læsevenlig bredde på web. */
export function Screen({ children, tabs = false, title, subtitle, wide = false }: ScreenProps) {
  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={tabs ? ['top'] : title ? ['bottom'] : ['top', 'bottom']}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            wide && { maxWidth: WideContentWidth },
            tabs && { paddingBottom: BottomTabInset + Spacing.four },
          ]}>
          {title && (
            <View style={styles.title}>
              <ThemedText type="large" accessibilityRole="header">
                {title}
              </ThemedText>
              {subtitle && <ThemedText themeColor="textSecondary">{subtitle}</ThemedText>}
            </View>
          )}
          {children}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  title: {
    gap: Spacing.one,
  },
});
