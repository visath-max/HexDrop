import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { GameMessage } from '../../types/hexdrop';

interface BasketballGameProps {
  isHost: boolean;
  peerName: string;
  lastMessage: GameMessage | null;
  onSendMessage: (msg: GameMessage) => void;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

const MATCH_SECONDS = 45;

export function BasketballGame({
  peerName,
  lastMessage,
  onSendMessage
}: BasketballGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [myScore, setMyScore] = useState(0);
  const [peerScore, setPeerScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(MATCH_SECONDS);
  const [callout, setCallout] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const finishedRef = useRef(false);
  finishedRef.current = finished;

  const ballRef = useRef({
    x: 0.5,
    y: 0.84,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    rot: 0,
    vrot: 0,
    flying: false,
    scored: false,
    hitRim: false,
    passedPeak: false,
    netSwish: 0,
    hoopX: 0.5,
    hoopDir: 1,
    scorePop: 0,
    trail: [] as Array<{ x: number; y: number; r: number }>,
    dust: [] as DustParticle[]
  });

  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0
  });

  const resetBall = (nextHoopX?: number) => {
    const b = ballRef.current;
    b.x = 0.28 + Math.random() * 0.44;
    b.y = 0.84;
    b.vx = 0;
    b.vy = 0;
    b.z = 0;
    b.vz = 0;
    b.vrot = 0;
    b.flying = false;
    b.scored = false;
    b.hitRim = false;
    b.passedPeak = false;
    b.trail = [];
    if (typeof nextHoopX === 'number') {
      b.hoopX = nextHoopX;
    }
  };

  const resetMatch = () => {
    scoreRef.current = 0;
    streakRef.current = 0;
    setMyScore(0);
    setPeerScore(0);
    setStreak(0);
    setTimeLeft(MATCH_SECONDS);
    setCallout(null);
    setFinished(false);
    ballRef.current.hoopX = 0.5;
    ballRef.current.netSwish = 0;
    ballRef.current.dust = [];
    resetBall(0.5);
  };

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished]);

  useEffect(() => {
    if (!lastMessage) return;
    if (lastMessage.type === 'bball_score') {
      setPeerScore(lastMessage.score);
    } else if (lastMessage.type === 'game_restart' && lastMessage.game === 'basketball') {
      resetMatch();
    }
  }, [lastMessage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const spawnSwishDust = (hx: number, hy: number) => {
      const b = ballRef.current;
      for (let i = 0; i < 16; i += 1) {
        b.dust.push({
          x: hx + (Math.random() - 0.5) * 0.14,
          y: hy + Math.random() * 0.08,
          vx: (Math.random() - 0.5) * 0.18,
          vy: 0.08 + Math.random() * 0.24,
          life: 1,
          size: 1.5 + Math.random() * 2.5
        });
      }
    };

    const drawBasketball = (cx: number, cy: number, r: number, rot: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.12, 0, 0, r);
      grad.addColorStop(0, '#FFA343');
      grad.addColorStop(0.55, '#F37221');
      grad.addColorStop(1, '#C7490F');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = '#3B1E14';
      ctx.lineWidth = Math.max(1.6, r * 0.085);

      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-r * 0.92, 0, r * 0.72, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(r * 0.92, 0, r * 0.72, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    };

    const stepPhysics = (dt: number) => {
      const b = ballRef.current;
      if (b.netSwish > 0) {
        b.netSwish = Math.max(0, b.netSwish - dt * 2.4);
      }
      if (b.scorePop > 0) {
        b.scorePop = Math.max(0, b.scorePop - dt * 3.5);
      }

      if (scoreRef.current >= 6 && !finishedRef.current) {
        const moveSpeed = Math.min(0.24, 0.1 + (scoreRef.current - 6) * 0.015);
        b.hoopX += b.hoopDir * moveSpeed * dt;
        if (b.hoopX > 0.7) {
          b.hoopX = 0.7;
          b.hoopDir = -1;
        } else if (b.hoopX < 0.3) {
          b.hoopX = 0.3;
          b.hoopDir = 1;
        }
      }

      for (const p of b.dust) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 1.6;
      }
      b.dust = b.dust.filter((p) => p.life > 0);

      if (!b.flying) return;

      const prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 1.68 * dt;
      b.z = Math.min(1, Math.max(0, b.z + b.vz * dt));
      b.rot += b.vrot * dt;

      if (b.vy > 0) {
        b.passedPeak = true;
      }

      b.trail.push({ x: b.x, y: b.y, r: Math.max(0.55, 1 - b.z * 0.38) });
      if (b.trail.length > 10) {
        b.trail.shift();
      }

      if (b.x < 0.08) {
        b.x = 0.08;
        b.vx = Math.abs(b.vx) * 0.7;
      } else if (b.x > 0.92) {
        b.x = 0.92;
        b.vx = -Math.abs(b.vx) * 0.7;
      }

      const rimY = 0.31;
      const rimHalfW = 0.118;
      const leftRimX = b.hoopX - rimHalfW;
      const rightRimX = b.hoopX + rimHalfW;

      if (b.passedPeak && !b.scored) {
        for (const rx of [leftRimX, rightRimX]) {
          const dx = b.x - rx;
          const dy = b.y - rimY;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.052 && dist > 0.0001) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.x = rx + nx * 0.054;
            b.y = rimY + ny * 0.054;
            const dot = b.vx * nx + b.vy * ny;
            if (dot < 0) {
              b.vx = (b.vx - 1.55 * dot * nx) * 0.72;
              b.vy = (b.vy - 1.55 * dot * ny) * 0.68;
              b.hitRim = true;
            }
          }
        }

        if (prevY <= rimY && b.y >= rimY && Math.abs(b.x - b.hoopX) < rimHalfW * 0.84) {
          b.scored = true;
          b.netSwish = 1;
          b.scorePop = 1;
          b.vx *= 0.28;
          b.vy = Math.max(0.28, b.vy * 0.55);
          const isSwish = !b.hitRim;
          const pts = isSwish ? 3 : 2;
          scoreRef.current += pts;
          streakRef.current += 1;
          setMyScore(scoreRef.current);
          setStreak(streakRef.current);
          setCallout(isSwish ? (streakRef.current >= 3 ? `SWISH ×${streakRef.current}! +3` : 'SWISH! +3') : '+2 SCORE!');
          spawnSwishDust(b.hoopX, rimY + 0.04);
          onSendMessage({
            type: 'bball_score',
            score: scoreRef.current,
            streak: streakRef.current,
            swish: isSwish
          });
          setTimeout(() => setCallout(null), 950);
        }
      }

      if (b.y > 0.98) {
        if (!b.scored) {
          streakRef.current = 0;
          setStreak(0);
        }
        resetBall();
      }
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const cw = Math.max(240, Math.floor(rect.width * dpr));
      const ch = Math.max(320, Math.floor(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const w = cw;
      const h = ch;
      const b = ballRef.current;

      const wallGrad = ctx.createLinearGradient(0, 0, 0, h * 0.86);
      wallGrad.addColorStop(0, '#4645A6');
      wallGrad.addColorStop(0.55, '#4A49AC');
      wallGrad.addColorStop(1, '#3B3A92');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, h);

      const floorY = h * 0.85;
      const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
      floorGrad.addColorStop(0, '#E8B12E');
      floorGrad.addColorStop(0.5, '#D79A18');
      floorGrad.addColorStop(1, '#BE820D');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, floorY, w, h - floorY);

      ctx.strokeStyle = 'rgba(130, 74, 8, 0.22)';
      ctx.lineWidth = Math.max(1, dpr);
      for (let row = 1; row <= 5; row += 1) {
        const y = floorY + ((h - floorY) * row) / 6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = Math.max(2.5, 2.8 * dpr);
      ctx.beginPath();
      ctx.moveTo(0, floorY + 2 * dpr);
      ctx.lineTo(w, floorY + 2 * dpr);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = Math.max(2, 2.2 * dpr);
      ctx.beginPath();
      ctx.moveTo(0, floorY + (h - floorY) * 0.48);
      ctx.lineTo(w, floorY + (h - floorY) * 0.48);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.82, h * 1.03, w * 0.24, Math.PI, Math.PI * 1.95);
      ctx.stroke();

      const hx = b.hoopX * w;
      const rimY = 0.31 * h;
      const bbW = w * 0.56;
      const bbH = h * 0.22;
      const bbX = hx - bbW * 0.5;
      const bbY = rimY - bbH * 0.72;

      const glowGrad = ctx.createRadialGradient(hx, rimY, 4 * dpr, hx, rimY, bbW * 0.52);
      glowGrad.addColorStop(0, 'rgba(255, 198, 92, 0.28)');
      glowGrad.addColorStop(1, 'rgba(255, 198, 92, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(hx, rimY, bbW * 0.52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3B9CA0';
      ctx.strokeStyle = '#63C2C5';
      ctx.lineWidth = Math.max(2, 2.2 * dpr);
      ctx.beginPath();
      ctx.roundRect(bbX, bbY, bbW, bbH, 16 * dpr);
      ctx.fill();
      ctx.stroke();

      const rimHalfPx = 0.118 * w;
      const ballPxX = b.x * w;
      const ballPxY = b.y * h;
      const ballR = Math.max(12, w * 0.085 * (1 - b.z * 0.28));

      const drawNetAndRim = () => {
        const netH = h * 0.13;
        const topL = hx - rimHalfPx;
        const topR = hx + rimHalfPx;
        const swishOffset = Math.sin(b.netSwish * Math.PI * 3) * 7 * dpr * b.netSwish;
        const botL = hx - rimHalfPx * 0.62 + swishOffset;
        const botR = hx + rimHalfPx * 0.62 + swishOffset;

        ctx.strokeStyle = '#F7F8FA';
        ctx.lineWidth = Math.max(2, 2.2 * dpr);
        ctx.lineCap = 'round';

        const cols = 5;
        for (let i = 0; i <= cols; i += 1) {
          const t = i / cols;
          const x1 = topL + (topR - topL) * t;
          const x2 = botL + (botR - botL) * Math.min(1, t + 0.18);
          const x3 = botL + (botR - botL) * Math.max(0, t - 0.18);
          ctx.beginPath();
          ctx.moveTo(x1, rimY);
          ctx.lineTo(x2, rimY + netH);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x1, rimY);
          ctx.lineTo(x3, rimY + netH);
          ctx.stroke();
        }

        ctx.strokeStyle = '#F04155';
        ctx.lineWidth = Math.max(4.5, 5.2 * dpr);
        ctx.beginPath();
        ctx.moveTo(topL - 4 * dpr, rimY);
        ctx.lineTo(topR + 4 * dpr, rimY);
        ctx.stroke();
      };

      const scoreScale = 1 + b.scorePop * 0.22;
      ctx.save();
      ctx.translate(w * 0.5, h * 0.59);
      ctx.scale(scoreScale, scoreScale);
      ctx.font = `900 ${Math.round(w * 0.21)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(4, 5.5 * dpr);
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(String(scoreRef.current), 0, 0);
      ctx.fillStyle = '#F13557';
      ctx.fillText(String(scoreRef.current), 0, 0);
      ctx.restore();

      const drawBallInFront = !b.passedPeak;
      if (!drawBallInFront) {
        drawBasketball(ballPxX, ballPxY, ballR, b.rot);
      }

      drawNetAndRim();

      for (const p of b.dust) {
        ctx.fillStyle = `rgba(255, 214, 102, ${Math.max(0, p.life).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.size * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      if (b.flying) {
        for (let i = 0; i < b.trail.length; i += 1) {
          const tr = b.trail[i];
          const alpha = ((i + 1) / b.trail.length) * 0.22;
          ctx.fillStyle = `rgba(255, 162, 64, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(tr.x * w, tr.y * h, w * 0.05 * tr.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (dragRef.current.active && !b.flying) {
        const dx = dragRef.current.curX - dragRef.current.startX;
        const dy = dragRef.current.startY - dragRef.current.curY;
        if (dy > h * 0.03) {
          const vx = Math.max(-0.95, Math.min(0.95, (dx / (w * 0.45)) * 1.05));
          const vy = -Math.max(1.05, Math.min(1.75, 0.9 + (dy / (h * 0.34)) * 0.85));
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          for (let s = 1; s <= 7; s += 1) {
            const t = s * 0.055;
            const px = (b.x + vx * t) * w;
            const py = (b.y + vy * t + 0.5 * 1.68 * t * t) * h;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(2, (4.2 - s * 0.3) * dpr), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (drawBallInFront) {
        drawBasketball(ballPxX, ballPxY, ballR, b.rot);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;
      stepPhysics(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onSendMessage]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, w: 1, h: 1 };
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    return {
      x: (clientX - rect.left) * dpr,
      y: (clientY - rect.top) * dpr,
      w: Math.max(1, rect.width * dpr),
      h: Math.max(1, rect.height * dpr)
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (finished || ballRef.current.flying) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e.clientX, e.clientY);
    dragRef.current = { active: true, startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || finished || ballRef.current.flying) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    dragRef.current.curX = pt.x;
    dragRef.current.curY = pt.y;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || finished || ballRef.current.flying) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    const dx = pt.x - dragRef.current.startX;
    const dy = dragRef.current.startY - pt.y;
    dragRef.current.active = false;

    if (dy < pt.h * 0.04) {
      return;
    }

    const b = ballRef.current;
    b.vx = Math.max(-0.95, Math.min(0.95, (dx / (pt.w * 0.45)) * 1.05));
    b.vy = -Math.max(1.05, Math.min(1.75, 0.9 + (dy / (pt.h * 0.34)) * 0.85));
    b.z = 0;
    b.vz = 1.05;
    b.vrot = (dx >= 0 ? 1 : -1) * 8;
    b.flying = true;
    b.scored = false;
    b.hitRim = false;
    b.passedPeak = false;
    b.trail = [];
  };

  const handleRestart = () => {
    resetMatch();
    onSendMessage({ type: 'game_restart', game: 'basketball' });
  };

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <div className="relative w-full max-w-[340px] max-h-[58dvh] aspect-[9/14] rounded-2xl overflow-hidden shadow-lg select-none touch-none border border-white/15">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
          className="w-full h-full block cursor-grab active:cursor-grabbing"
        />

        <div className="pointer-events-none absolute top-2.5 inset-x-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full bg-black/35 backdrop-blur-sm px-2.5 py-1 text-xs font-bold text-[#FFD84D]">
            <span>★</span>
            <span className="tabular-nums">{myScore}</span>
          </div>

          <div className="rounded-full bg-black/45 backdrop-blur-sm px-3 py-1 text-xs font-bold text-white tabular-nums">
            0:{String(timeLeft).padStart(2, '0')}
          </div>

          <div className="flex items-center gap-1 rounded-full bg-black/35 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold text-white/95">
            <span className="truncate max-w-[64px]">{peerName}</span>
            <span className="tabular-nums text-[#8BF0FF]">{peerScore}</span>
          </div>
        </div>

        {callout && (
          <div className="pointer-events-none absolute top-12 inset-x-0 flex justify-center">
            <span className="rounded-full bg-[#F13557] text-white px-3.5 py-1 text-xs font-extrabold tracking-wide shadow-md">
              {callout}
            </span>
          </div>
        )}

        {finished && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-xl font-extrabold text-white">
              {myScore > peerScore
                ? 'You Win!'
                : myScore < peerScore
                  ? `${peerName} Wins!`
                  : 'Draw Match!'}
            </p>
            <p className="text-sm font-semibold text-white/85 tabular-nums">
              You {myScore} — {peerScore} {peerName}
            </p>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F13557] hover:bg-[#dc2649] text-white px-5 py-2 text-xs sm:text-sm font-bold shadow-lg"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[var(--text-secondary)] text-center">
        Swipe UP to shoot{streak >= 2 ? ` · ${streak} Streak 🔥` : ' · Clean swish = +3 pts!'}
      </p>
    </div>
  );
}
