import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { kroner } from '@/economy/budget';
import { useTheme } from '@/hooks/use-theme';
import type { ReceiptLine } from '@/lib/economy';

const TOOTH = 9;

/** Den takkede kant forneden, som på en bon fra kassen. */
function Teeth({ color, width }: { color: string; width: number }) {
  if (width <= 0) return null;
  let d = `M0 0 H${width} V2`;
  for (let x = width; x > 0; x -= TOOTH) d += ` L${Math.max(0, x - TOOTH / 2)} 8 L${Math.max(0, x - TOOTH)} 2`;
  d += ' Z';
  return (
    <Svg width={width} height={8} aria-hidden>
      <Path d={d} fill={color} />
    </Svg>
  );
}

/**
 * En kvittering som en strimmel papir. Tryk for at se varerne på den.
 * Uden varer (læses stadig eller fejlede) kan den ikke foldes ud.
 */
export function ReceiptStrip({ lines, children }: { lines: ReceiptLine[]; children: ReactNode }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(0);
  const canOpen = lines.length > 0;

  const body = (
    <>
      {children}
      {open && (
        <View style={[styles.lines, { borderTopColor: theme.line }]}>
          {lines.map((l) => (
            <View key={l.id} style={styles.line}>
              <ThemedText type="sub" style={styles.grow} numberOfLines={1}>
                {l.text}
              </ThemedText>
              <ThemedText type="sub" style={styles.amount}>
                {kroner(l.amount)}
              </ThemedText>
            </View>
          ))}
        </View>
      )}
    </>
  );

  return (
    <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {canOpen ? (
        <Pressable
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityHint={open ? 'Skjuler varerne' : 'Viser varerne på kvitteringen'}
          style={({ pressed }) => [styles.paper, { backgroundColor: theme.card }, pressed && styles.pressed]}>
          {body}
        </Pressable>
      ) : (
        <View style={[styles.paper, { backgroundColor: theme.card }]}>{body}</View>
      )}
      <Teeth color={theme.card} width={width} />
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.8,
  },
  lines: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    paddingTop: Spacing.two,
    gap: Spacing.one,
  },
  line: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  amount: {
    fontVariant: ['tabular-nums'],
  },
});
