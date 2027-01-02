import Svg, { Circle, Path } from 'react-native-svg';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Madros få ikoner, tegnet med samme streg (2 px på 24 px, runde ender), så de
 * passer sammen og til logoets ring. Bruges i stedet for tegn som ›, ⋯ og ✓,
 * der ser forskellige ud fra skrift til skrift.
 */
export type IconName = 'chevron-right' | 'chevron-left' | 'more' | 'check' | 'close' | 'plus' | 'alert' | 'cloud-off' | 'qr';

type IconProps = {
  name: IconName;
  size?: number;
  color?: ThemeColor;
  /** Tykkere streg, fx i et lille flueben. */
  weight?: number;
  /** En fast farve, når skærmen har sit eget tema (fx den mørke madlavning). Vinder over `color`. */
  tint?: string;
};

export function Icon({ name, size = 24, color = 'text', weight = 2, tint }: IconProps) {
  const theme = useTheme();
  const stroke = tint ?? theme[color];
  const line = { stroke, strokeWidth: weight, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no" aria-hidden>
      {name === 'chevron-right' && <Path d="M9.5 6l6 6-6 6" {...line} />}
      {name === 'chevron-left' && <Path d="M14.5 6l-6 6 6 6" {...line} />}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...line} />}
      {name === 'close' && <Path d="M7 7l10 10M17 7L7 17" {...line} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...line} />}
      {name === 'qr' && (
        <Path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" {...line} />
      )}
      {name === 'more' && (
        <>
          <Circle cx={5.5} cy={12} r={1.6} fill={stroke} />
          <Circle cx={12} cy={12} r={1.6} fill={stroke} />
          <Circle cx={18.5} cy={12} r={1.6} fill={stroke} />
        </>
      )}
      {name === 'alert' && (
        <>
          <Circle cx={12} cy={12} r={9} {...line} />
          <Path d="M12 7.5v5.5" {...line} />
          <Circle cx={12} cy={16.5} r={1.2} fill={stroke} />
        </>
      )}
      {name === 'cloud-off' && (
        <>
          <Path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.2 4.5 4.5 0 0 0 7 18z" {...line} />
          <Path d="M4 4l16 16" {...line} />
        </>
      )}
    </Svg>
  );
}
