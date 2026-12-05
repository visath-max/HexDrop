import { useEffect, useRef } from 'react';

interface DotPoint {
  x: number;
  y: number;
  phase: number;
  speed: number;
  isGlow: boolean;
}

const DOT_GAP = 14;
const DOT_RADIUS = 1.1;
const FRAME_INTERVAL_MS = 55;

function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory || 4;
  return cores <= 4 || mem <= 4;
}

export function DottedGlowBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const staticMode = reducedMotion || isLowEndDevice();

    let width = 0;
    let height = 0;
    let dots: DotPoint[] = [];
    let rafId = 0;
    let lastDraw = 0;
    let isVisible = true;
    let baseColor = '#9BACA5';
    let glowColor = '#D4774E';

    const readThemeColors = () => {
      const style = getComputedStyle(document.documentElement);
      baseColor = style.getPropertyValue('--sage').trim() || '#9BACA5';
      glowColor = style.getPropertyValue('--accent').trim() || '#D4774E';
    };

    const buildDots = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width));
      canvas.height = Math.max(1, Math.floor(height));
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      const next: DotPoint[] = [];
      const cols = Math.ceil(width / DOT_GAP);
      const rows = Math.ceil(height / DOT_GAP);
      for (let r = 0; r <= rows; r += 1) {
        for (let c = 0; c <= cols; c += 1) {
          next.push({
            x: c * DOT_GAP + DOT_GAP * 0.5,
            y: r * DOT_GAP + DOT_GAP * 0.5,
            phase: Math.random() * Math.PI * 2,
            speed: 0.4 + Math.random() * 0.9,
            isGlow: Math.random() < 0.22
          });
        }
      }
      dots = next;
    };

    const draw = (timeMs: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = timeMs * 0.001;
      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i];
        const wave = staticMode
          ? 0.5 + 0.5 * Math.sin(d.phase)
          : 0.5 + 0.5 * Math.sin(t * d.speed + d.phase);
        const alpha = d.isGlow ? 0.14 + wave * 0.34 : 0.1 + wave * 0.22;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = d.isGlow && wave > 0.62 ? glowColor : baseColor;
        ctx.beginPath();
        ctx.arc(d.x, d.y, DOT_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    readThemeColors();
    buildDots();
    draw(performance.now());

    const step = (now: number) => {
      if (!document.hidden && isVisible && now - lastDraw >= FRAME_INTERVAL_MS) {
        lastDraw = now;
        draw(now);
      }
      rafId = requestAnimationFrame(step);
    };

    if (!staticMode) {
      rafId = requestAnimationFrame(step);
    }

    let intersectionObserver: IntersectionObserver | null = null;
    if (!staticMode && typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver((entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
      });
      intersectionObserver.observe(canvas);
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        buildDots();
        if (staticMode) {
          draw(performance.now());
        }
      });
      resizeObserver.observe(canvas);
    }

    const themeObserver = new MutationObserver(() => {
      readThemeColors();
      if (staticMode) {
        draw(performance.now());
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-ambience']
    });

    return () => {
      cancelAnimationFrame(rafId);
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      themeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        maskImage: 'radial-gradient(ellipse at center, black 40%, transparent 92%)',
        WebkitMaskImage: 'radial-gradient(ellipse at center, black 40%, transparent 92%)'
      }}
      className="pointer-events-none absolute inset-0 w-full h-full rounded-[inherit] z-0"
    />
  );
}
