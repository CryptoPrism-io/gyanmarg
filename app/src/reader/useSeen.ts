import { useEffect, useRef } from 'react';

/** Calls `onSeen` each time `target` scrolls into the band of `root` that `margin` leaves. */
export function useSeen(root: React.RefObject<HTMLElement | null>, target: React.RefObject<HTMLElement | null>, margin: string, onSeen: () => void, enabled = true) {
  const latest = useRef(onSeen);
  useEffect(() => {
    latest.current = onSeen;
  });
  useEffect(() => {
    if (!enabled || !root.current || !target.current) return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && latest.current(), { root: root.current, rootMargin: margin });
    observer.observe(target.current);
    return () => observer.disconnect();
  }, [root, target, margin, enabled]);
}
