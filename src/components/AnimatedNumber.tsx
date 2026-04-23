import { useEffect, useRef, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';

type Props = {
  value: number;
  /** Total count-up duration in ms. Only used on mount. */
  duration?: number;
  /** Number of decimal places. */
  decimals?: number;
  /** Convert the number to a display string. Default: toFixed(decimals). */
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
};

/**
 * Count-up number animation — only runs on mount.
 *
 * Deliberately does NOT re-animate when the `value` prop updates, because
 * polled telemetry (which updates every 10 s) would otherwise keep counting
 * up and feel distracting. Subsequent updates snap to the new value, which
 * is the correct UX for live data.
 */
export function AnimatedNumber({
  value,
  duration = 800,
  decimals = 0,
  format,
  style,
}: Props) {
  const [display, setDisplay] = useState(0);
  const targetRef = useRef(value);
  const doneRef = useRef(false);

  useEffect(() => {
    targetRef.current = value;

    // First mount → run count-up. Subsequent updates just snap.
    if (doneRef.current) {
      setDisplay(value);
      return;
    }

    let rafId: number;
    const start = Date.now();
    const from = 0;

    const tick = () => {
      const now = Date.now();
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (targetRef.current - from) * eased;
      setDisplay(next);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        doneRef.current = true;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const text = format
    ? format(display)
    : display.toFixed(decimals);
  return <Text style={style}>{text}</Text>;
}
