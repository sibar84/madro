import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { LogoFiles, type LogoVariant } from '@/components/brand/logo-files';
import { useColorScheme } from '@/hooks/use-color-scheme';

type LogoProps = {
  /** vandret = symbol og navn, symbol = kun rødbeden. Under 24 px bruges symbol-lille. */
  variant?: LogoVariant;
  /** Højden i punkter. Bredden følger filens forhold. */
  height: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Madros logo, vist direkte fra logofilerne i /brand/logo (lys eller mørk efter telefonens tema).
 * Tegn aldrig logoet eller navnet om med tekst. Logoet tæller som skærmens ene rødbede-element.
 */
export function Logo({ variant = 'vandret', height, style }: LogoProps) {
  const scheme = useColorScheme() === 'dark' ? 'mork' : 'lys';
  const file = LogoFiles[variant][scheme];
  const width = Math.round(height * file.ratio);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Madro" style={[{ width, height }, style]}>
      <SvgXml xml={file.xml} width={width} height={height} />
    </View>
  );
}
