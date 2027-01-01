import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

type RingProps = {
  /** Læses op af skærmlæseren, fx "Henter planen". */
  label: string;
  size?: number;
};

/**
 * Ringen fra rødbeden som ventetegn: samme forhold mellem hul og streg som i logoet (r 15, streg 7).
 * Tegnet i blæk, så den ikke tager skærmens ene rødbede-element. Står stille ved reduceret bevægelse.
 */
export function Ring({ label, size = 36 }: RingProps) {
  const theme = useTheme();
  const [spin] = useState(() => new Animated.Value(0));
  const [still, setStill] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setStill(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin, still]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const r = 15;
  const stroke = 7;
  const arc = 2 * Math.PI * r;

  return (
    <View style={styles.center} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
        <Svg width={size} height={size} viewBox="-19 -19 38 38">
          <Circle r={r} fill="none" stroke={theme.line} strokeWidth={stroke} />
          {/* En kvart ring, der løber rundt. Står den stille, er hele ringen tegnet i blæk. */}
          <Circle
            r={r}
            fill="none"
            stroke={theme.text}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={still ? undefined : `${arc * 0.28} ${arc}`}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    paddingVertical: 16,
  },
});
