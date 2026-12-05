import { useEffect, useRef } from 'react';

interface CardSnowCapProps {
  active: boolean;
  seed?: number;
  className?: string;
}

const GROW_DURATION_MS = 4000;
const FRAME_INTERVAL_MS = 50;

function drawFluffySnowDrift(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  seed: number,
  isDarkMode: boolean
): void {
  ctx.clearRect(0, 0, width, height);
  if (width < 24 || height < 12) {
    return;
  }

  const baseY = 14.5;
  const maxDrift = 12 * (0.58 + 0.42 * progress);
  const segments = Math.max(18, Math.floor(width / 8));
  const stepX = width / segments;

  const topPoints: { x: number; y: number }[] = [];
  const bottomPoints: { x: number; y: number }[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const edge = Math.min(1, t / 0.14, (1 - t) / 0.14);
    const shoulder = edge * edge * (3 - 2 * edge);
    const organicTop =
      0.64 +
      Math.sin(t * Math.PI * 3.2 + seed) * 0.21 +
      Math.cos(t * Math.PI * 6.8 + seed * 1.3) * 0.11 +
      Math.sin(t * Math.PI * 12.5 + seed * 0.5) * 0.04;
    const h = Math.max(0, maxDrift * organicTop * shoulder);
    topPoints.push({ x: i * stepX, y: baseY - h });

    const organicDrape =
      1.7 +
      Math.sin(t * Math.PI * 5.0 + seed * 0.8) * 0.55 +
      Math.cos(t * Math.PI * 9.5 + seed) * 0.25;
    bottomPoints.push({ x: i * stepX, y: baseY + organicDrape * shoulder });
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  ctx.lineTo(topPoints[0].x, topPoints[0].y);

  for (let i = 0; i < topPoints.length - 1; i += 1) {
    const p0 = topPoints[i];
    const p1 = topPoints[i + 1];
    ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
  }

  const lastTop = topPoints[topPoints.length - 1];
  ctx.lineTo(lastTop.x, lastTop.y);
  ctx.lineTo(width, baseY);

  for (let i = bottomPoints.length - 1; i > 0; i -= 1) {
    const p0 = bottomPoints[i];
    const p1 = bottomPoints[i - 1];
    ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
  }

  ctx.lineTo(0, baseY);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, baseY - maxDrift, 0, baseY + 2.5);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.68, '#F4F8FA');
  grad.addColorStop(1, '#E6EEF2');

  ctx.shadowColor = isDarkMode ? 'rgba(15, 25, 30, 0.28)' : 'rgba(130, 150, 158, 0.28)';
  ctx.shadowBlur = 3.5;
  ctx.shadowOffsetY = 1.5;
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(155, 172, 165, 0.34)';
  ctx.lineWidth = 0.75;
  ctx.stroke();
  ctx.restore();
}

export function CardSnowCap({
  active,
  seed = 1.1,
  className = ''
}: CardSnowCapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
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

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastDraw = 0;
    const startTime = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawCurrent = (now: number) => {
      const elapsed = now - startTime;
      const raw = reducedMotion ? 1 : Math.min(1, elapsed / GROW_DURATION_MS);
      const eased = 1 - (1 - raw) * (1 - raw);
      const isDarkMode = document.documentElement.classList.contains('dark');
      drawFluffySnowDrift(ctx, width, height, eased, seed, isDarkMode);
      return raw;
    };

    const render = (now: number) => {
      if (now - lastDraw >= FRAME_INTERVAL_MS || now - startTime >= GROW_DURATION_MS) {
        lastDraw = now;
        const raw = drawCurrent(now);
        if (raw >= 1) {
          return;
        }
      }
      rafId = requestAnimationFrame(render);
    };

    resize();
    rafId = requestAnimationFrame(render);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        resize();
        drawCurrent(performance.now());
      });
      observer.observe(container);
    }

    const themeObserver = new MutationObserver(() => {
      drawCurrent(performance.now());
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      themeObserver.disconnect();
    };
  }, [active, seed]);

  if (!active) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none absolute -top-[14px] inset-x-[22px] h-[19px] z-10 ${className}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
