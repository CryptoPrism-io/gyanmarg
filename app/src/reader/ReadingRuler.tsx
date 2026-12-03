import { useEffect, useState } from 'react';

/**
 * The reading ruler. CSS shows it only when the reader picked 'line' or 'focus' (data-ruler on <html>).
 * It starts two fifths down the screen and follows a mouse, or jumps to where a finger lifts off.
 */
export function ReadingRuler() {
  const [y, setY] = useState(() => Math.round(window.innerHeight * 0.4));
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') setY(e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') setY(e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);
  return <div aria-hidden className="reading-ruler" data-testid="reading-ruler" style={{ top: y }} />;
}
