import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True when the user asked the phone for less movement: things then change without animation. */
export function useCalm(): boolean {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    let open = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => open && setCalm(on));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
    return () => {
      open = false;
      subscription.remove();
    };
  }, []);
  return calm;
}
