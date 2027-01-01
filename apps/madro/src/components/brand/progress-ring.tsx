import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

type ProgressRingProps = {
  /** 0 til 1. Over 1 tegnes ringen hel og i fejlfarven. */
  value: number;
  size?: number;
  stroke?: number;
  /** Læses op i stedet for tallet i midten, fx "3 af 12 varer er i kurven". */
  label: string;
  children?: ReactNode;
  /** Farven på målerens bue. Standard er blæk; madlavningens timer er skærmens ene rødbede. */
  color?: string;
  /** Farven på sporet under buen. */
  track?: string;
};

/**
 * Ringen fra rødbeden som måler: hvor meget der er i kurven, eller hvor meget af budgettet der er brugt.
 * Tegnet i blæk på skorpens streg, så den ikke tager skærmens ene rødbede-element.
 */
export function ProgressRing({ value, size = 88, stroke = 9, label, children, color, track }: ProgressRingProps) {
  const theme = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const over = value > 1;
  const part = Math.max(0, Math.min(1, value));

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100) }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track ?? theme.line} strokeWidth={stroke} />
        {part > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={over ? theme.bad : (color ?? theme.text)}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * part} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      {children && (
        <View style={styles.center} importantForAccessibility="no-hide-descendants" aria-hidden>
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
