export type RGB = [number, number, number];

export interface WavePalette {
  a: RGB;
  b: RGB;
  bg: RGB;
  light: boolean;
}

export function hexToRgb(hex: string, fallback: RGB = [255, 255, 255]): RGB {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return fallback;
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(c: RGB, alpha: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

export function mixRgb(a: RGB, b: RGB, m: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * m),
    Math.round(a[1] + (b[1] - a[1]) * m),
    Math.round(a[2] + (b[2] - a[2]) * m),
  ];
}

/** Reads the wave colors from the active theme tokens (--wave-a, --wave-b, --bg-base). */
export function readWavePalette(): WavePalette {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  return {
    a: hexToRgb(style.getPropertyValue('--wave-a'), [94, 242, 255]),
    b: hexToRgb(style.getPropertyValue('--wave-b'), [139, 124, 255]),
    bg: hexToRgb(style.getPropertyValue('--bg-base'), [4, 5, 10]),
    light: root.getAttribute('data-theme') === 'paper',
  };
}

/** Calls back whenever the document theme attribute changes. Returns a disposer. */
export function watchTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Keeps the backing store in sync with CSS size and DPR; returns CSS-pixel size or null when hidden. */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): { w: number; h: number } | null {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bw = Math.round(w * dpr);
  const bh = Math.round(h * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

/** Runs a rAF loop with clamped delta time; pauses work while the tab is hidden. */
export function startLoop(tick: (dt: number, t: number) => void): () => void {
  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (document.hidden) {
      last = 0;
      return;
    }
    const t = now / 1000;
    const dt = last ? Math.min(0.05, t - last) : 0.016;
    last = t;
    tick(dt, t);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
