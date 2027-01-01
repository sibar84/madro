import { Tabs, TabList, TabTrigger, TabSlot, type TabTriggerSlotProps, type TabListProps } from 'expo-router/ui';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing, Universe, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// I dag hører ikke til et univers og har derfor ingen prik.
const tabs: readonly { name: string; label: string; href: '/' | '/plan' | '/indkob' | '/kokken' | '/okonomi'; marker?: ThemeColor }[] = [
  { name: 'index', label: 'I dag', href: '/' },
  { name: 'plan', label: 'Plan', href: '/plan', marker: Universe.plan },
  { name: 'indkob', label: 'Indkøb', href: '/indkob', marker: Universe.indkob },
  { name: 'kokken', label: 'Køkken', href: '/kokken', marker: Universe.kokken },
  { name: 'okonomi', label: 'Økonomi', href: '/okonomi', marker: Universe.okonomi },
];

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          {tabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton marker={tab.marker}>{tab.label}</TabButton>
            </TabTrigger>
          ))}
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

// Den aktive fane er en rolig flade med universets prik ovenover. Rødbede er
// forbeholdt skærmens ene hovedknap.
function TabButton({ children, isFocused, marker, ref: _ref, ...props }: TabTriggerSlotProps & { marker?: ThemeColor }) {
  const theme = useTheme();
  // På en smal telefon (320 px) bliver fanenavnene mindre, så "I dag" og "Økonomi" kan stå på én linje.
  const narrow = useWindowDimensions().width < 360;
  return (
    <Pressable
      {...props}
      aria-current={isFocused ? 'page' : undefined}
      style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
      <ThemedView type={isFocused ? 'background' : 'card'} style={styles.tabButton}>
        <View
          style={[styles.dot, { backgroundColor: isFocused && marker ? theme[marker] : 'transparent' }]}
          aria-hidden
        />
        <ThemedText
          type={narrow ? 'foot' : 'sub'}
          numberOfLines={1}
          themeColor={isFocused ? 'text' : 'textSecondary'}
          style={isFocused && styles.focused}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

function CustomTabList(props: TabListProps) {
  return (
    <View {...props} role="navigation" aria-label="Faner" style={styles.container}>
      <ThemedView type="card" style={styles.inner}>
        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: Spacing.three,
    alignItems: 'center',
  },
  inner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.one,
    padding: Spacing.two,
    borderRadius: Radius.pill,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  // Fanerne deler bredden, så de også kan være på en smal telefon.
  tab: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  tabButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingBottom: Spacing.one,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.pill,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: Spacing.half,
  },
  focused: {
    fontWeight: 600,
  },
  pressed: {
    opacity: 0.7,
  },
});
