import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Spacing, WideBreakpoint } from '@/constants/theme';

/** Sand på skærme, der er brede nok til to spalter (tablet på tværs, computer). */
export function useWide() {
  return useWindowDimensions().width >= WideBreakpoint;
}

type ColumnsProps = {
  /** Hovedindholdet. Står til venstre på brede skærme og først på telefonen. */
  start: ReactNode;
  /** Det, man handler på bagefter. Står til højre på brede skærme og under på telefonen. */
  end: ReactNode;
};

/**
 * To spalter på brede skærme, én på telefonen. Rækkefølgen er den samme,
 * så skærmlæsere og tastatur går samme vej på alle størrelser.
 */
export function Columns({ start, end }: ColumnsProps) {
  const wide = useWide();
  return (
    <View style={wide ? styles.row : styles.stack}>
      <View style={wide ? styles.start : styles.stack}>{start}</View>
      <View style={wide ? styles.end : styles.stack}>{end}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.five,
  },
  stack: {
    gap: Spacing.four,
  },
  start: {
    flex: 6,
    minWidth: 0,
    gap: Spacing.four,
  },
  end: {
    flex: 5,
    minWidth: 0,
    gap: Spacing.four,
  },
});
