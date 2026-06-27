import { useEffect, useRef, useState } from "react";

/** Throttle rapid value updates — used to limit markdown re-parses during SSE streaming. */
export function useThrottledValue<T>(value: T, delayMs: number, enabled: boolean): T {
  const [throttled, setThrottled] = useState(value);
  const lastUpdate = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) {
      setThrottled(value);
      return;
    }

    const now = Date.now();
    const elapsed = now - lastUpdate.current;

    if (elapsed >= delayMs) {
      lastUpdate.current = now;
      setThrottled(value);
      return;
    }

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      lastUpdate.current = Date.now();
      setThrottled(value);
    }, delayMs - elapsed);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [value, delayMs, enabled]);

  return enabled ? throttled : value;
}
