import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { Ease, Motion } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type AppearProps = {
  children: ReactNode;
  /** Ventetid i millisekunder, fx nummer × Motion.stagger for ting, der kommer efter hinanden. */
  delay?: number;
  /** Hvor langt indholdet glider op, i punkter. */
  rise?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Indhold, der glider let op og bliver synligt, når det kommer på skærmen.
 * Ved reduceret bevægelse står det der bare. Indholdet er altid i layoutet, så
 * intet hopper, og skærmlæsere kan læse det med det samme.
 */
export function Appear({ children, delay = 0, rise = 8, style }: AppearProps) {
  const still = useReducedMotion();
  const [t] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (still) {
      t.setValue(1);
      return;
    }
    const anim = Animated.timing(t, {
      toValue: 1,
      duration: Motion.move,
      delay,
      easing: Easing.bezier(...Ease),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [t, still, delay]);

  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] });
  return <Animated.View style={[style, { opacity: still ? 1 : t, transform: [{ translateY }] }]}>{children}</Animated.View>;
}
