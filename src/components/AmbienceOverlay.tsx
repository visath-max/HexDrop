import { useEffect, useRef, useState } from 'react';
import type { ActiveAmbience } from '../types/hexdrop';

interface AmbienceOverlayProps {
  active: ActiveAmbience | null;
  snowEnabled: boolean;
  forceMotion?: boolean;
}

interface SnowFlake {
  x: number;
  y: number;
  depth: 0 | 1 | 2;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  swayFreq: number;
  swayAmp: number;
  rotation: number;
  rotSpeed: number;
}

interface FestiveParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  swayFreq: number;
  swayAmp: number;
  tone: number;
}

const FRAME_INTERVAL_MS = 32;

function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory || 4;
  return cores <= 4 || mem <= 4;
}

function getFlakeCounts(width: number, lowEnd: boolean): number {
  if (width < 320) return 0;
  if (lowEnd) {
    return width < 768 ? 12 : 20;
  }
  return width < 768 ? 24 : 44;
}

function getFestiveCount(width: number, lowEnd: boolean): number {
  if (width < 320) return 0;
  if (lowEnd) {
    return width < 768 ? 8 : 14;
  }
  return width < 768 ? 14 : 26;
}

function createSnowFlake(width: number, height: number, randomY: boolean): SnowFlake {
  const roll = Math.random();
  const depth: 0 | 1 | 2 = roll < 0.38 ? 0 : roll < 0.78 ? 1 : 2;
  const speedScale = depth === 0 ? 0.52 : depth === 1 ? 0.95 : 1.38;
  const radius =
    depth === 0
      ? 2.5 + Math.random() * 1.2
      : depth === 1
      ? 4.0 + Math.random() * 1.6
      : 6.0 + Math.random() * 2.5;
  const alpha =
    depth === 0
      ? 0.34 + Math.random() * 0.16
      : depth === 1
      ? 0.48 + Math.random() * 0.18
      : 0.62 + Math.random() * 0.16;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -16,
    depth,
    vx: (Math.random() - 0.5) * 0.22 * speedScale,
    vy: (0.42 + Math.random() * 0.44) * speedScale,
    radius,
    alpha,
    phase: Math.random() * Math.PI * 2,
    swayFreq: 0.012 + Math.random() * 0.014,
    swayAmp: (0.18 + Math.random() * 0.34) * speedScale,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.022
  };
}

function createFestiveParticle(
  width: number,
  height: number,
  ambience: ActiveAmbience,
  randomY: boolean
): FestiveParticle {
  const x = Math.random() * width;
  const phase = Math.random() * Math.PI * 2;

  if (ambience === 'diwali') {
    return {
      x,
      y: randomY ? Math.random() * height : height + 14,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -(0.32 + Math.random() * 0.58),
      size: 2.5 + Math.random() * 5.5,
      alpha: 0.25 + Math.random() * 0.35,
      phase,
      swayFreq: 0.018 + Math.random() * 0.02,
      swayAmp: 0.2 + Math.random() * 0.3,
      tone: Math.random()
    };
  }

  if (ambience === 'pongal') {
    return {
      x,
      y: randomY ? Math.random() * height : -14,
      vx: 0.12 + Math.random() * 0.22,
      vy: 0.2 + Math.random() * 0.34,
      size: 4 + Math.random() * 7,
      alpha: 0.16 + Math.random() * 0.22,
      phase,
      swayFreq: 0.012 + Math.random() * 0.014,
      swayAmp: 0.22 + Math.random() * 0.3,
      tone: Math.random()
    };
  }

  return {
    x,
    y: randomY ? Math.random() * height : Math.random() * height,
    vx: (Math.random() - 0.5) * 0.08,
    vy: -(0.06 + Math.random() * 0.14),
    size: 1.8 + Math.random() * 3.2,
    alpha: 0.22 + Math.random() * 0.38,
    phase,
    swayFreq: 0.022 + Math.random() * 0.024,
    swayAmp: 0.08 + Math.random() * 0.14,
    tone: Math.random()
  };
}

function drawSnowflakeCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  alpha: number,
  depth: 0 | 1 | 2,
  lowEnd: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.lineCap = 'round';

  if (depth === 2 && !lowEnd) {
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.85);
    halo.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.42})`);
    halo.addColorStop(1, 'rgba(130, 150, 158, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.85, 0, Math.PI * 2);
    ctx.fillStyle = halo;
    ctx.fill();
  }

  const hasBranches = depth >= 1;
  const strokePasses: readonly [string, number][] = [
    [`rgba(130, 150, 158, ${alpha * 0.44})`, depth === 0 ? 1.25 : 1.7],
    [`rgba(255, 255, 255, ${alpha})`, depth === 0 ? 0.8 : 1.08]
  ];

  for (const [color, lineWidth] of strokePasses) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    for (let arm = 0; arm < 3; arm += 1) {
      ctx.save();
      ctx.rotate((arm * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(-radius, 0);
      ctx.lineTo(radius, 0);
      if (hasBranches) {
        ctx.moveTo(-radius * 0.56, -radius * 0.26);
        ctx.lineTo(-radius * 0.3, 0);
        ctx.lineTo(-radius * 0.56, radius * 0.26);
        ctx.moveTo(radius * 0.56, -radius * 0.26);
        ctx.lineTo(radius * 0.3, 0);
        ctx.lineTo(radius * 0.56, radius * 0.26);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function AmbienceOverlay({
  active,
  snowEnabled,
  forceMotion = false
}: AmbienceOverlayProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setReducedMotion(mq.matches);
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const hasEffect = active !== null || snowEnabled;
  const shouldRender = hasEffect && (forceMotion || !reducedMotion);

  useEffect(() => {
    if (!shouldRender) {
      return;
    }
    const bgCanvas = bgCanvasRef.current;
    if (!bgCanvas) {
      return;
    }
    const bgCtx = bgCanvas.getContext('2d');
    if (!bgCtx) {
      return;
    }

    const lowEnd = isLowEndDevice();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let flakes: SnowFlake[] = [];
    let festive: FestiveParticle[] = [];
    let rafId = 0;
    let lastTime = performance.now();
    let lastFrame = 0;
    let windTime = 0;

    const configureCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      bgCanvas.width = Math.floor(width * dpr);
      bgCanvas.height = Math.floor(height * dpr);
      bgCanvas.style.width = `${width}px`;
      bgCanvas.style.height = `${height}px`;
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (snowEnabled) {
        const target = getFlakeCounts(width, lowEnd);
        if (target === 0) {
          flakes = [];
        } else if (flakes.length < target) {
          while (flakes.length < target) {
            flakes.push(createSnowFlake(width, height, true));
          }
        } else {
          flakes = flakes.slice(0, target);
        }
      } else {
        flakes = [];
      }

      if (active && active !== 'winter') {
        const targetFestive =
          active === 'christmas'
            ? Math.floor(getFestiveCount(width, lowEnd) * 0.45)
            : getFestiveCount(width, lowEnd);
        if (targetFestive === 0) {
          festive = [];
        } else if (festive.length < targetFestive) {
          while (festive.length < targetFestive) {
            festive.push(createFestiveParticle(width, height, active, true));
          }
        } else {
          festive = festive.slice(0, targetFestive);
        }
      } else {
        festive = [];
      }
    };

    configureCanvas();
    window.addEventListener('resize', configureCanvas);

    const step = (now: number) => {
      if (!document.hidden && now - lastFrame >= FRAME_INTERVAL_MS) {
        const dt = Math.min(now - lastTime, 64) / 16.67;
        lastFrame = now;
        lastTime = now;
        windTime += 0.008 * dt;
        const windGust = Math.sin(windTime) * 0.35 + Math.sin(windTime * 0.37) * 0.2;

        bgCtx.clearRect(0, 0, width, height);

        for (let i = 0; i < festive.length; i += 1) {
          const p = festive[i];
          p.phase += p.swayFreq * dt;
          p.x += (p.vx + Math.sin(p.phase) * p.swayAmp) * dt;
          p.y += p.vy * dt;

          const outBounds =
            p.x < -24 || p.x > width + 24 || p.y < -24 || p.y > height + 24;
          if (outBounds && active) {
            festive[i] = createFestiveParticle(width, height, active, false);
            continue;
          }

          if (active === 'diwali') {
            const flicker = 0.72 + 0.28 * Math.sin(p.phase * 1.7);
            const rgb = p.tone > 0.45 ? '217, 107, 39' : '228, 168, 48';
            if (lowEnd) {
              bgCtx.beginPath();
              bgCtx.arc(p.x, p.y, p.size * 0.9, 0, Math.PI * 2);
              bgCtx.fillStyle = `rgba(${rgb}, ${p.alpha * flicker})`;
              bgCtx.fill();
            } else {
              const grad = bgCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.1);
              grad.addColorStop(0, `rgba(255, 240, 195, ${p.alpha * flicker})`);
              grad.addColorStop(0.45, `rgba(${rgb}, ${p.alpha * 0.65 * flicker})`);
              grad.addColorStop(1, `rgba(${rgb}, 0)`);
              bgCtx.beginPath();
              bgCtx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
              bgCtx.fillStyle = grad;
              bgCtx.fill();
            }
          } else if (active === 'pongal') {
            const pulse = 0.75 + 0.25 * Math.sin(p.phase);
            const rgb = p.tone > 0.4 ? '212, 136, 28' : '77, 124, 91';
            if (lowEnd) {
              bgCtx.beginPath();
              bgCtx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
              bgCtx.fillStyle = `rgba(${rgb}, ${p.alpha * 0.7 * pulse})`;
              bgCtx.fill();
            } else {
              const grad = bgCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
              grad.addColorStop(0, `rgba(${rgb}, ${p.alpha * pulse})`);
              grad.addColorStop(1, `rgba(${rgb}, 0)`);
              bgCtx.beginPath();
              bgCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
              bgCtx.fillStyle = grad;
              bgCtx.fill();
            }
          } else if (active === 'christmas') {
            const glow = 0.65 + 0.35 * Math.sin(p.phase);
            bgCtx.beginPath();
            bgCtx.arc(p.x, p.y, p.size * 0.8, 0, Math.PI * 2);
            bgCtx.fillStyle =
              p.tone > 0.5
                ? `rgba(196, 69, 54, ${p.alpha * 0.6 * glow})`
                : `rgba(45, 106, 79, ${p.alpha * 0.6 * glow})`;
            bgCtx.fill();
          } else if (active === 'ramadan') {
            const twinkle = Math.max(0.15, 0.55 + 0.45 * Math.sin(p.phase * 1.4));
            const color =
              p.tone > 0.35
                ? `rgba(207, 163, 70, ${p.alpha * twinkle})`
                : `rgba(50, 138, 126, ${p.alpha * twinkle})`;
            bgCtx.save();
            bgCtx.translate(p.x, p.y);
            bgCtx.fillStyle = color;
            bgCtx.beginPath();
            bgCtx.moveTo(0, -p.size * 1.5);
            bgCtx.lineTo(p.size * 0.35, -p.size * 0.35);
            bgCtx.lineTo(p.size * 1.5, 0);
            bgCtx.lineTo(p.size * 0.35, p.size * 0.35);
            bgCtx.lineTo(0, p.size * 1.5);
            bgCtx.lineTo(-p.size * 0.35, p.size * 0.35);
            bgCtx.lineTo(-p.size * 1.5, 0);
            bgCtx.lineTo(-p.size * 0.35, -p.size * 0.35);
            bgCtx.closePath();
            bgCtx.fill();
            bgCtx.restore();
          }
        }

        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          const depthWind = f.depth === 0 ? 0.45 : f.depth === 1 ? 0.85 : 1.25;
          f.phase += f.swayFreq * dt;
          f.x += (f.vx + windGust * depthWind + Math.sin(f.phase) * f.swayAmp) * dt;
          f.y += f.vy * dt;
          f.rotation += f.rotSpeed * dt;

          if (f.y > height + 18 || f.x < -24 || f.x > width + 24) {
            flakes[i] = createSnowFlake(width, height, false);
            continue;
          }

          drawSnowflakeCrystal(bgCtx, f.x, f.y, f.radius, f.rotation, f.alpha, f.depth, lowEnd);
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', configureCanvas);
    };
  }, [active, snowEnabled, shouldRender]);

  if (!shouldRender) {
    return null;
  }

  return (
    <canvas
      ref={bgCanvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden w-full h-full"
    />
  );
}
