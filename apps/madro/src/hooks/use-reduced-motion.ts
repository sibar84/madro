import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Om telefonen eller browseren har bedt om mindre bevægelse. Følger indstillingen, hvis den skifter. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduced(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
