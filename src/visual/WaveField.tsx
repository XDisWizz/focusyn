import React, { useEffect, useRef } from 'react';
import { focusynEngine } from '../audio/FocusynEngine';
import {
  fitCanvas,
  mixRgb,
  prefersReducedMotion,
  readWavePalette,
  rgba,
  startLoop,
  watchTheme,
} from './canvasUtils';

interface WaveFieldProps {
  isPlaying: boolean;
  beatHz: number;
}

/**
 * Full-viewport 3D wireframe wave rendered behind the whole studio.
 * Reacts to playback (amplitude + live RMS), the entrainment frequency (spatial density),
 * pointer position (local ripple + camera parallax) and scroll (camera lift + fade).
 * Brightness never pulses at the beat frequency to stay photosensitivity-safe.
 */
export const WaveField: React.FC<WaveFieldProps> = ({ isPlaying, beatHz }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ isPlaying, beatHz });
  live.current = { isPlaying, beatHz };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduced = prefersReducedMotion();
    let palette = readWavePalette();
    const stopTheme = watchTheme(() => {
      palette = readWavePalette();
    });

    const pointer = { x: 0, y: 0, on: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      pointer.on = 1;
    };
    const onLeave = () => {
      pointer.on = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    const sim = { amp: 0.5, k: 1, mx: 0, my: 0, px: 0, pz: 4, pa: 0, ph: 0, scroll: 0, energy: 0 };
    const stars = Array.from({ length: 80 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.6,
      r: Math.random() * 1.3 + 0.3,
      s: Math.random() * 6,
    }));

    const height = (x: number, z: number) => {
      const { ph, k } = sim;
      let y =
        Math.sin(x * 0.55 * k + ph * 1.2 + z * 0.35) * 0.32 +
        Math.sin(z * 0.9 * k - ph * 1.7) * 0.26 * Math.cos(x * 0.3 - ph * 0.2) +
        Math.sin((x * 0.7 + z) * 1.6 * k - ph * 2.4) * 0.07;
      y *= sim.amp;
      const dx = x - sim.px;
      const dz = z - sim.pz;
      const d = Math.sqrt(dx * dx + dz * dz);
      return y + sim.pa * 0.6 * Math.exp(-d * 0.45) * Math.sin(d * 2.6 - ph * 4);
    };

    const stop = startLoop((dt, t) => {
      const size = fitCanvas(canvas, ctx);
      if (!size) return;
      const { w: W, h: H } = size;
      const { isPlaying: playing, beatHz: hz } = live.current;
      const { rms } = focusynEngine.getAnalyserData();

      sim.energy += (Math.min(1, rms * 4) - sim.energy) * 0.08;
      if (!reduced) sim.ph += dt * (playing ? 1.35 + sim.energy * 0.8 : 0.4);
      sim.amp += ((playing ? 0.95 + sim.energy * 0.45 : 0.42) - sim.amp) * 0.04;
      sim.k += (0.5 + (Math.min(44, Math.max(0.5, hz)) / 40) * 1.6 - sim.k) * 0.04;
      sim.mx += (pointer.x - sim.mx) * 0.05;
      sim.my += (pointer.y - sim.my) * 0.05;
      sim.px += (pointer.x * 5 - sim.px) * 0.08;
      sim.pz += (2 + (1 - (pointer.y + 1) / 2) * 5 - sim.pz) * 0.08;
      sim.pa += (pointer.on - sim.pa) * 0.06;
      const scrollTarget = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
      sim.scroll += (scrollTarget - sim.scroll) * 0.1;

      const { a: A, b: B, bg, light } = palette;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1 - 0.5 * sim.scroll;
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';

      if (!light) {
        for (const s of stars) {
          const tw = 0.35 + 0.35 * Math.sin(t * 1.3 + s.s);
          ctx.fillStyle = `rgba(200,220,255,${(tw * 0.55).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x * W - sim.mx * 10, s.y * H - sim.my * 6 - sim.scroll * 60, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Neural core glow — slow breathing, never beat-synchronous flicker.
      const breathe = 0.5 + 0.5 * Math.sin(sim.ph * 0.6);
      const ox = W * (W < 760 ? 0.5 : 0.7) - sim.mx * 40;
      const oy = H * (0.44 - 0.1 * sim.scroll) - sim.my * 20;
      const orr = Math.min(W, H) * (0.2 + 0.03 * breathe * sim.amp);
      const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, orr * 2.4);
      glow.addColorStop(0, rgba(B, light ? 0.22 : 0.5));
      glow.addColorStop(0.35, rgba(A, light ? 0.08 : 0.15));
      glow.addColorStop(1, rgba(B, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) {
        const rr = orr * (0.55 + i * 0.32 + 0.05 * Math.sin(sim.ph * 2 + i));
        ctx.strokeStyle = rgba(A, (light ? 0.3 : 0.22) - i * 0.06);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(ox, oy, rr, rr * 0.34, -0.12 + sim.mx * 0.1, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Wireframe surface, drawn back to front.
      const small = W < 760;
      const rows = small ? 34 : 52;
      const cols = small ? 70 : 116;
      const focal = H * 0.95;
      const camY = 1.35 - sim.my * 0.15 + sim.scroll * 0.9;
      const horizon = H * (0.42 - 0.08 * sim.scroll);
      const grid: number[][] = [];
      for (let j = rows - 1; j >= 0; j--) {
        const d = j / (rows - 1);
        const z = 1.1 + d * 8.5;
        const m = Math.min(1, Math.max(0, d * 1.1 + 0.18 * Math.sin(sim.ph * 0.3 + d * 3)));
        const alpha = (0.07 + 0.8 * Math.pow(1 - d, 1.5)) * (0.55 + 0.45 * Math.min(1, sim.amp));
        ctx.strokeStyle = rgba(mixRgb(A, B, m), light ? alpha * 0.75 : alpha);
        ctx.lineWidth = 0.8 + (1 - d) * 1.4;
        ctx.beginPath();
        const row: number[] = [];
        for (let i = 0; i < cols; i++) {
          const x = (i / (cols - 1) - 0.5) * 16 + sim.mx * 0.8;
          const sx = W * 0.5 + (x * focal) / z;
          const sy = horizon + ((camY - height(x, z)) * focal) / z;
          row.push(sx, sy);
          if (i) ctx.lineTo(sx, sy);
          else ctx.moveTo(sx, sy);
        }
        ctx.stroke();
        grid.push(row);
      }
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = rgba(B, light ? 0.12 : 0.1);
      for (let i = 0; i < cols; i += 6) {
        ctx.beginPath();
        for (let j = 0; j < grid.length; j++) {
          const x = grid[j][i * 2];
          const y = grid[j][i * 2 + 1];
          if (j) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const fade = ctx.createLinearGradient(0, H * 0.8, 0, H);
      fade.addColorStop(0, rgba(bg, 0));
      fade.addColorStop(1, rgba(bg, 0.85));
      ctx.fillStyle = fade;
      ctx.fillRect(0, H * 0.8, W, H * 0.2);
    });

    return () => {
      stop();
      stopTheme();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="wave-field" aria-hidden="true" />;
};
