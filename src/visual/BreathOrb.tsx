import React, { useEffect, useRef } from 'react';
import { fitCanvas, mixRgb, prefersReducedMotion, readWavePalette, rgba, startLoop, watchTheme } from './canvasUtils';

interface BreathOrbProps {
  active: boolean;
  /** Full inhale + exhale cycle length in seconds. */
  cycleSec?: number;
  className?: string;
}

/** Layered liquid rings that expand and contract with a slow breathing cycle (Zen backdrop). */
export const BreathOrb: React.FC<BreathOrbProps> = ({ active, cycleSec = 8, className }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ active, cycleSec });
  live.current = { active, cycleSec };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = prefersReducedMotion();
    let palette = readWavePalette();
    const stopTheme = watchTheme(() => {
      palette = readWavePalette();
    });
    let ph = 0;
    let bt = 0;
    let breath = 0.5;

    const stop = startLoop((dt) => {
      const size = fitCanvas(canvas, ctx);
      if (!size) return;
      const { w, h } = size;
      const { active: on, cycleSec: cycle } = live.current;
      if (!reduced) ph += dt * (on ? 1 : 0.35);
      if (on && !reduced) bt += dt;
      const target = 0.5 - 0.5 * Math.cos((bt / cycle) * Math.PI * 2);
      breath += (target - breath) * 0.2;

      ctx.clearRect(0, 0, w, h);
      const { a: A, b: B, light } = palette;
      const cx = w / 2;
      const cy = h / 2;
      const base = Math.min(w, h) * (0.2 + breath * 0.06);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 2.6);
      glow.addColorStop(0, rgba(B, (light ? 0.14 : 0.28) + breath * 0.18));
      glow.addColorStop(1, rgba(B, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
      const layers = 18;
      for (let l = 0; l < layers; l++) {
        const m = l / (layers - 1);
        const r0 = base * (0.8 + l * 0.05);
        const tilt = l * 0.35 + ph * 0.25;
        const squash = 0.55 + 0.45 * Math.abs(Math.cos(tilt));
        const rot = tilt * 0.3;
        ctx.strokeStyle = rgba(mixRgb(A, B, m), (light ? 0.45 : 0.5) - m * 0.35);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const a = (i / 160) * Math.PI * 2;
          const wob = 1 + 0.08 * Math.sin(a * 3 + ph * 1.4 + l) + 0.05 * Math.sin(a * 5 - ph * 2 + l * 0.5);
          const x = Math.cos(a) * r0 * wob;
          const y = Math.sin(a) * r0 * wob * squash;
          const px = cx + x * Math.cos(rot) - y * Math.sin(rot);
          const py = cy + x * Math.sin(rot) + y * Math.cos(rot);
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.stroke();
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
