import { useEffect, useState } from 'react';
export function useCountdown() {
  const [until, setUntil] = useState(0);
  const [tick, setTick] = useState(Date.now());
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  return [
    Math.max(0, Math.ceil((until - tick) / 1000)),
    (seconds) => {
      const current = Date.now();
      setTick(current);
      setUntil(current + seconds * 1000);
    },
  ];
}
