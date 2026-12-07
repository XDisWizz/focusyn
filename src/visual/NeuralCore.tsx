import React, { useEffect, useRef } from 'react';
import { fitCanvas, mixRgb, prefersReducedMotion, readWavePalette, rgba, startLoop, watchTheme } from './canvasUtils';

interface NeuralCoreProps {
  hz: number;
  className?: string;
}

const POINT_COUNT = 900;

/** Rotating Fibonacci point-sphere whose surface standing waves densify with the entrainment frequency. */
export const NeuralCore: React.FC<NeuralCoreProps> = ({ hz, className }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hzRef = useRef(hz);
  hzRef.current = hz;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = prefersReducedMotion();
    let palette = readWavePalette();
    const stopTheme = watchTheme(() => {
      palette = readWavePalette();
    });

    const pts = Array.from({ length: POINT_COUNT }, (_, i) => {
      const y = 1 - (i / (POINT_COUNT - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      return [Math.cos(a) * r, y, Math.sin(a) * r] as const;
    });
    let ph = 0;
    let k = 2 + hzRef.current / 6;

    const stop = startLoop((dt) => {
      const size = fitCanvas(canvas, ctx);
      if (!size) return;
      const { w, h } = size;
      if (!reduced) ph += dt;
      k += (2 + Math.min(44, hzRef.current) / 6 - k) * 0.05;
      ctx.clearRect(0, 0, w, h);
      const { a: A, b: B, light } = palette;
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
      const ry = ph * 0.4;
      const rx = 0.35 + Math.sin(ph * 0.2) * 0.15;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.36;
      for (const p of pts) {
        const n = 1 + 0.16 * Math.sin(p[1] * k + ph * 3) * Math.cos(p[0] * k * 0.7 - ph * 2);
        const x = p[0] * n;
        const y = p[1] * n;
        const z = p[2] * n;
        const x1 = x * Math.cos(ry) + z * Math.sin(ry);
        const z1 = -x * Math.sin(ry) + z * Math.cos(ry);
        const y1 = y * Math.cos(rx) - z1 * Math.sin(rx);
        const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
        const sc = 2.6 / (2.6 + z2);
        const alpha = Math.max(0.05, 0.15 + 0.75 * (1 - (z2 + 1.2) / 2.4));
        ctx.fillStyle = rgba(mixRgb(A, B, (y1 + 1) / 2), light ? alpha * 0.8 : alpha);
        ctx.beginPath();
        ctx.arc(cx + x1 * R * sc, cy + y1 * R * sc, 1.4 * sc, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    });
    return () => {
      stop();
      stopTheme();
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
};
