'use client';
import { useEffect, useRef } from 'react';

/** The 3D figure behind the page. Without it (an old browser) the page works the same. */
export function Figure() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    // Loaded after the page itself, because the model is large.
    void import('./draw')
      .then(({ startFigure }) => {
        if (gone || !canvas.current) return;
        stop = startFigure(canvas.current);
        canvas.current.dataset.ready = '';
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return <canvas ref={canvas} className="figure" aria-hidden />;
}
