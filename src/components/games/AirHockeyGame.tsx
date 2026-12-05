import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { GameMessage } from '../../types/hexdrop';

interface AirHockeyGameProps {
  isHost: boolean;
  peerName: string;
  lastMessage: GameMessage | null;
  onSendMessage: (msg: GameMessage) => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const WIN_SCORE = 5;
const PADDLE_R = 0.085;
const PUCK_R = 0.048;
const GOAL_HALF_W = 0.21;
const SYNC_INTERVAL_MS = 33;

function projectRink(
  nx: number,
  ny: number,
  w: number,
  h: number
): { sx: number; sy: number; scale: number } {
  const topY = h * 0.13;
  const botY = h * 0.94;
  const depth = Math.max(0, Math.min(1, ny));
  const persp = 0.72 + depth * 0.28;
  const sy = topY + Math.pow(depth, 1.08) * (botY - topY);
  const halfW = w * 0.45 * persp;
  const sx = w * 0.5 + (nx - 0.5) * 2 * halfW;
  return { sx, sy, scale: persp };
}

function unprojectRink(
  sx: number,
  sy: number,
  w: number,
  h: number
): { nx: number; ny: number } {
  const topY = h * 0.13;
  const botY = h * 0.94;
  const rawY = Math.max(0, Math.min(1, (sy - topY) / Math.max(1, botY - topY)));
  const ny = Math.pow(rawY, 1 / 1.08);
  const persp = 0.72 + ny * 0.28;
  const halfW = w * 0.45 * persp;
  const nx = 0.5 + (sx - w * 0.5) / Math.max(1, 2 * halfW);
  return {
    nx: Math.max(PADDLE_R, Math.min(1 - PADDLE_R, nx)),
    ny: Math.max(0.54, Math.min(0.95 - PADDLE_R * 0.4, ny))
  };
}

export function AirHockeyGame({
  isHost,
  peerName,
  lastMessage,
  onSendMessage
}: AirHockeyGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scores, setScores] = useState<{ host: number; guest: number }>({ host: 0, guest: 0 });
  const [elapsedSec, setElapsedSec] = useState(0);
  const [goalFlash, setGoalFlash] = useState<string | null>(null);
  const [winner, setWinner] = useState<'host' | 'guest' | null>(null);

  const simRef = useRef({
    px: 0.5,
    py: 0.5,
    pvx: 0.36,
    pvy: 0.46,
    hx: 0.5,
    hy: 0.84,
    prevHx: 0.5,
    prevHy: 0.84,
    gx: 0.5,
    gy: 0.16,
    prevGx: 0.5,
    prevGy: 0.16,
    sh: 0,
    sg: 0,
    pauseUntil: 0,
    trail: [] as Array<{ x: number; y: number }>,
    sparks: [] as Spark[]
  });

  const lastSyncRef = useRef(0);
  const winnerRef = useRef<'host' | 'guest' | null>(null);
  winnerRef.current = winner;

  useEffect(() => {
    if (winner) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [winner]);

  const resetMatch = () => {
    simRef.current = {
      px: 0.5,
      py: 0.5,
      pvx: (Math.random() > 0.5 ? 1 : -1) * 0.36,
      pvy: (Math.random() > 0.5 ? 1 : -1) * 0.46,
      hx: 0.5,
      hy: 0.84,
      prevHx: 0.5,
      prevHy: 0.84,
      gx: 0.5,
      gy: 0.16,
      prevGx: 0.5,
      prevGy: 0.16,
      sh: 0,
      sg: 0,
      pauseUntil: performance.now() + 600,
      trail: [],
      sparks: []
    };
    setScores({ host: 0, guest: 0 });
    setElapsedSec(0);
    setGoalFlash(null);
    setWinner(null);
  };

  useEffect(() => {
    if (!lastMessage) return;
    const sim = simRef.current;
    if (lastMessage.type === 'hockey_paddle' && isHost) {
      sim.prevGx = sim.gx;
      sim.prevGy = sim.gy;
      sim.gx = 1 - lastMessage.x;
      sim.gy = 1 - lastMessage.y;
    } else if (lastMessage.type === 'hockey_state' && !isHost) {
      sim.px = lastMessage.px;
      sim.py = lastMessage.py;
      sim.pvx = lastMessage.pvx;
      sim.pvy = lastMessage.pvy;
      sim.hx = lastMessage.hx;
      sim.hy = lastMessage.hy;
      if (lastMessage.sh !== sim.sh || lastMessage.sg !== sim.sg) {
        sim.sh = lastMessage.sh;
        sim.sg = lastMessage.sg;
        setScores({ host: sim.sh, guest: sim.sg });
        if (lastMessage.goalBy) {
          setGoalFlash(lastMessage.goalBy === 'guest' ? 'GOAL! You scored!' : `${peerName} scored!`);
          setTimeout(() => setGoalFlash(null), 950);
        }
        if (sim.sh >= WIN_SCORE) {
          setWinner('host');
        } else if (sim.sg >= WIN_SCORE) {
          setWinner('guest');
        }
      }
    } else if (lastMessage.type === 'game_restart' && lastMessage.game === 'airhockey') {
      resetMatch();
    }
  }, [lastMessage, isHost, peerName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const spawnSparks = (x: number, y: number) => {
      const sim = simRef.current;
      for (let i = 0; i < 8; i += 1) {
        const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
        const spd = 0.22 + Math.random() * 0.32;
        sim.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1
        });
      }
    };

    const collidePaddle = (
      padX: number,
      padY: number,
      padVx: number,
      padVy: number
    ) => {
      const sim = simRef.current;
      const dx = sim.px - padX;
      const dy = sim.py - padY;
      const dist = Math.hypot(dx, dy);
      const minDist = PADDLE_R + PUCK_R;
      if (dist < minDist && dist > 0.0001) {
        const nx = dx / dist;
        const ny = dy / dist;
        sim.px = padX + nx * (minDist + 0.002);
        sim.py = padY + ny * (minDist + 0.002);
        const relVx = sim.pvx - padVx;
        const relVy = sim.pvy - padVy;
        const dot = relVx * nx + relVy * ny;
        if (dot < 0) {
          sim.pvx -= 1.85 * dot * nx;
          sim.pvy -= 1.85 * dot * ny;
        }
        sim.pvx += padVx * 0.45;
        sim.pvy += padVy * 0.45;
        const speed = Math.hypot(sim.pvx, sim.pvy);
        const maxSpeed = 1.95;
        if (speed > maxSpeed) {
          sim.pvx = (sim.pvx / speed) * maxSpeed;
          sim.pvy = (sim.pvy / speed) * maxSpeed;
        } else if (speed < 0.55) {
          sim.pvx = nx * 0.65;
          sim.pvy = ny * 0.65;
        }
        spawnSparks(sim.px, sim.py);
      }
    };

    const stepHostPhysics = (dt: number, now: number) => {
      const sim = simRef.current;
      if (winnerRef.current || now < sim.pauseUntil) {
        return;
      }

      const hVx = (sim.hx - sim.prevHx) / Math.max(0.016, dt);
      const hVy = (sim.hy - sim.prevHy) / Math.max(0.016, dt);
      const gVx = (sim.gx - sim.prevGx) / Math.max(0.016, dt);
      const gVy = (sim.gy - sim.prevGy) / Math.max(0.016, dt);
      sim.prevHx = sim.hx;
      sim.prevHy = sim.hy;
      sim.prevGx = sim.gx;
      sim.prevGy = sim.gy;

      sim.px += sim.pvx * dt;
      sim.py += sim.pvy * dt;
      sim.pvx *= Math.pow(0.992, dt * 60);
      sim.pvy *= Math.pow(0.992, dt * 60);

      if (sim.px < PUCK_R) {
        sim.px = PUCK_R;
        sim.pvx = Math.abs(sim.pvx) * 0.96;
        spawnSparks(sim.px, sim.py);
      } else if (sim.px > 1 - PUCK_R) {
        sim.px = 1 - PUCK_R;
        sim.pvx = -Math.abs(sim.pvx) * 0.96;
        spawnSparks(sim.px, sim.py);
      }

      const inGoalX = Math.abs(sim.px - 0.5) < GOAL_HALF_W;
      let goalBy: 'host' | 'guest' | undefined;

      if (sim.py < PUCK_R) {
        if (inGoalX) {
          sim.sh += 1;
          goalBy = 'host';
        } else {
          sim.py = PUCK_R;
          sim.pvy = Math.abs(sim.pvy) * 0.96;
          spawnSparks(sim.px, sim.py);
        }
      } else if (sim.py > 1 - PUCK_R) {
        if (inGoalX) {
          sim.sg += 1;
          goalBy = 'guest';
        } else {
          sim.py = 1 - PUCK_R;
          sim.pvy = -Math.abs(sim.pvy) * 0.96;
          spawnSparks(sim.px, sim.py);
        }
      }

      if (goalBy) {
        sim.px = 0.5;
        sim.py = 0.5;
        sim.pvx = (Math.random() > 0.5 ? 1 : -1) * 0.36;
        sim.pvy = goalBy === 'host' ? -0.46 : 0.46;
        sim.pauseUntil = now + 850;
        sim.trail = [];
        setScores({ host: sim.sh, guest: sim.sg });
        setGoalFlash(goalBy === 'host' ? 'GOAL! You scored!' : `${peerName} scored!`);
        setTimeout(() => setGoalFlash(null), 950);
        if (sim.sh >= WIN_SCORE) {
          setWinner('host');
        } else if (sim.sg >= WIN_SCORE) {
          setWinner('guest');
        }
        onSendMessage({
          type: 'hockey_state',
          px: sim.px,
          py: sim.py,
          pvx: sim.pvx,
          pvy: sim.pvy,
          hx: sim.hx,
          hy: sim.hy,
          sh: sim.sh,
          sg: sim.sg,
          goalBy
        });
        lastSyncRef.current = now;
        return;
      }

      collidePaddle(sim.hx, sim.hy, hVx, hVy);
      collidePaddle(sim.gx, sim.gy, gVx, gVy);

      if (now - lastSyncRef.current >= SYNC_INTERVAL_MS) {
        lastSyncRef.current = now;
        onSendMessage({
          type: 'hockey_state',
          px: sim.px,
          py: sim.py,
          pvx: sim.pvx,
          pvy: sim.pvy,
          hx: sim.hx,
          hy: sim.hy,
          sh: sim.sh,
          sg: sim.sg
        });
      }
    };

    const draw = (dt: number) => {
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
      const sim = simRef.current;

      if (!isHost && !winnerRef.current) {
        sim.px = Math.max(PUCK_R, Math.min(1 - PUCK_R, sim.px + sim.pvx * dt * 0.45));
        sim.py = Math.max(PUCK_R, Math.min(1 - PUCK_R, sim.py + sim.pvy * dt * 0.45));
      }

      const viewCoord = (x: number, y: number) =>
        isHost ? { x, y } : { x: 1 - x, y: 1 - y };

      const vp = viewCoord(sim.px, sim.py);
      sim.trail.push({ x: vp.x, y: vp.y });
      if (sim.trail.length > 8) {
        sim.trail.shift();
      }

      for (const s of sim.sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt * 3.5;
      }
      sim.sparks = sim.sparks.filter((s) => s.life > 0);

      ctx.clearRect(0, 0, w, h);

      const standGrad = ctx.createLinearGradient(0, 0, 0, h * 0.18);
      standGrad.addColorStop(0, '#1D2B44');
      standGrad.addColorStop(1, '#2D3E5E');
      ctx.fillStyle = standGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = Math.max(1, dpr);
      for (let i = 1; i <= 5; i += 1) {
        const gx = (w * i) / 6;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h * 0.14);
        ctx.stroke();
      }

      const tl = projectRink(0, 0, w, h);
      const tr = projectRink(1, 0, w, h);
      const br = projectRink(1, 1, w, h);
      const bl = projectRink(0, 1, w, h);

      ctx.fillStyle = '#2572E8';
      ctx.beginPath();
      ctx.moveTo(tl.sx - 10 * dpr, tl.sy - 14 * dpr);
      ctx.lineTo(tr.sx + 10 * dpr, tr.sy - 14 * dpr);
      ctx.lineTo(br.sx + 14 * dpr, br.sy + 10 * dpr);
      ctx.lineTo(bl.sx - 14 * dpr, bl.sy + 10 * dpr);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(tl.sx - 6 * dpr, tl.sy - 10 * dpr);
      ctx.lineTo(tr.sx + 6 * dpr, tr.sy - 10 * dpr);
      ctx.lineTo(br.sx + 9 * dpr, br.sy + 6 * dpr);
      ctx.lineTo(bl.sx - 9 * dpr, bl.sy + 6 * dpr);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F7D233';
      ctx.beginPath();
      ctx.moveTo(tl.sx - 3 * dpr, tl.sy - 3 * dpr);
      ctx.lineTo(tr.sx + 3 * dpr, tr.sy - 3 * dpr);
      ctx.lineTo(br.sx + 4 * dpr, br.sy + 3 * dpr);
      ctx.lineTo(bl.sx - 4 * dpr, bl.sy + 3 * dpr);
      ctx.closePath();
      ctx.fill();

      const iceGrad = ctx.createLinearGradient(0, tl.sy, 0, bl.sy);
      iceGrad.addColorStop(0, '#EEF8FF');
      iceGrad.addColorStop(0.5, '#F6FBFF');
      iceGrad.addColorStop(1, '#E3F2FC');
      ctx.fillStyle = iceGrad;
      ctx.beginPath();
      ctx.moveTo(tl.sx, tl.sy);
      ctx.lineTo(tr.sx, tr.sy);
      ctx.lineTo(br.sx, br.sy);
      ctx.lineTo(bl.sx, bl.sy);
      ctx.closePath();
      ctx.fill();

      const drawZoneLine = (ny: number, color: string, widthPx: number) => {
        const l = projectRink(0, ny, w, h);
        const r = projectRink(1, ny, w, h);
        ctx.strokeStyle = color;
        ctx.lineWidth = widthPx * dpr;
        ctx.beginPath();
        ctx.moveTo(l.sx, l.sy);
        ctx.lineTo(r.sx, r.sy);
        ctx.stroke();
      };

      drawZoneLine(0.32, 'rgba(37, 130, 232, 0.75)', 2.4);
      drawZoneLine(0.5, 'rgba(232, 56, 68, 0.72)', 2.2);
      drawZoneLine(0.68, 'rgba(37, 130, 232, 0.75)', 2.4);

      const center = projectRink(0.5, 0.5, w, h);
      ctx.strokeStyle = 'rgba(37, 130, 232, 0.7)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.ellipse(center.sx, center.sy, w * 0.13 * center.scale, w * 0.1 * center.scale, 0, 0, Math.PI * 2);
      ctx.stroke();

      const drawFaceoffCircle = (nx: number, ny: number) => {
        const pt = projectRink(nx, ny, w, h);
        const rx = w * 0.125 * pt.scale;
        const ry = rx * 0.78;
        ctx.strokeStyle = 'rgba(232, 56, 68, 0.55)';
        ctx.lineWidth = 1.4 * dpr;
        ctx.beginPath();
        ctx.ellipse(pt.sx, pt.sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232, 56, 68, 0.7)';
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, 2.5 * dpr * pt.scale, 0, Math.PI * 2);
        ctx.fill();
      };

      drawFaceoffCircle(0.24, 0.2);
      drawFaceoffCircle(0.76, 0.2);
      drawFaceoffCircle(0.24, 0.8);
      drawFaceoffCircle(0.76, 0.8);

      const drawGoalNet = (ny: number, isTop: boolean) => {
        const gl = projectRink(0.5 - GOAL_HALF_W, ny, w, h);
        const gr = projectRink(0.5 + GOAL_HALF_W, ny, w, h);
        const netDepth = (isTop ? -18 : 16) * dpr * gl.scale;

        ctx.fillStyle = 'rgba(20, 45, 75, 0.16)';
        ctx.beginPath();
        ctx.moveTo(gl.sx, gl.sy);
        ctx.lineTo(gr.sx, gr.sy);
        ctx.lineTo(gr.sx - 6 * dpr, gr.sy + netDepth);
        ctx.lineTo(gl.sx + 6 * dpr, gl.sy + netDepth);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(130, 150, 170, 0.65)';
        ctx.lineWidth = Math.max(1, 1.1 * dpr);
        for (let i = 1; i <= 6; i += 1) {
          const t = i / 7;
          const x = gl.sx + (gr.sx - gl.sx) * t;
          ctx.beginPath();
          ctx.moveTo(x, gl.sy);
          ctx.lineTo(x + (0.5 - t) * 10 * dpr, gl.sy + netDepth);
          ctx.stroke();
        }

        ctx.strokeStyle = '#E5353B';
        ctx.lineWidth = Math.max(3, 3.6 * dpr);
        ctx.beginPath();
        ctx.moveTo(gl.sx, gl.sy + netDepth);
        ctx.lineTo(gl.sx, gl.sy);
        ctx.lineTo(gr.sx, gl.sy);
        ctx.lineTo(gr.sx, gl.sy + netDepth);
        ctx.stroke();
      };

      drawGoalNet(0.01, true);

      for (let i = 0; i < sim.trail.length; i += 1) {
        const t = sim.trail[i];
        const tp = projectRink(t.x, t.y, w, h);
        const alpha = ((i + 1) / sim.trail.length) * 0.2;
        ctx.fillStyle = `rgba(30, 45, 65, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(
          tp.sx,
          tp.sy,
          w * PUCK_R * 0.72 * tp.scale,
          w * PUCK_R * 0.52 * tp.scale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      const drawStriker = (nx: number, ny: number, baseColor: string, topColor: string, ringColor: string) => {
        const p = projectRink(nx, ny, w, h);
        const rx = w * PADDLE_R * 0.92 * p.scale;
        const ry = rx * 0.74;

        ctx.fillStyle = 'rgba(24, 52, 84, 0.24)';
        ctx.beginPath();
        ctx.ellipse(p.sx + 2 * dpr, p.sy + 5 * dpr * p.scale, rx * 1.08, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = ringColor;
        ctx.lineWidth = Math.max(2, 2.5 * dpr * p.scale);
        ctx.stroke();

        const capGrad = ctx.createRadialGradient(
          p.sx - rx * 0.22,
          p.sy - ry * 0.4,
          rx * 0.1,
          p.sx,
          p.sy - 3 * dpr * p.scale,
          rx * 0.65
        );
        capGrad.addColorStop(0, topColor);
        capGrad.addColorStop(1, baseColor);
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy - 4 * dpr * p.scale, rx * 0.54, ry * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
      };

      const vTop = isHost ? { x: sim.gx, y: sim.gy } : { x: 1 - sim.hx, y: 1 - sim.hy };
      const vBot = isHost ? { x: sim.hx, y: sim.hy } : { x: 1 - sim.gx, y: 1 - sim.gy };

      drawStriker(vTop.x, vTop.y, '#E5353B', '#FF999C', '#FFFFFF');

      const pp = projectRink(vp.x, vp.y, w, h);
      const puckRx = w * PUCK_R * 0.94 * pp.scale;
      const puckRy = puckRx * 0.72;
      ctx.fillStyle = 'rgba(20, 40, 65, 0.25)';
      ctx.beginPath();
      ctx.ellipse(pp.sx, pp.sy + 3 * dpr * pp.scale, puckRx, puckRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#181E24';
      ctx.beginPath();
      ctx.ellipse(pp.sx, pp.sy, puckRx, puckRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4B5866';
      ctx.lineWidth = Math.max(1.2, 1.5 * dpr * pp.scale);
      ctx.stroke();

      drawStriker(vBot.x, vBot.y, '#0CA7E8', '#9CE8FF', '#FFFFFF');

      drawGoalNet(0.99, false);

      for (const s of sim.sparks) {
        const vs = viewCoord(s.x, s.y);
        const sp = projectRink(vs.x, vs.y, w, h);
        ctx.fillStyle = `rgba(37, 130, 232, ${Math.max(0, s.life).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, Math.max(1.5, 2.5 * dpr * s.life), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;
      if (isHost) {
        stepHostPhysics(dt, now);
      }
      draw(dt);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isHost, onSendMessage, peerName]);

  const updateMyPaddle = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || winnerRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const sx = (clientX - rect.left) * dpr;
    const sy = (clientY - rect.top) * dpr;
    const { nx, ny } = unprojectRink(sx, sy, Math.max(1, rect.width * dpr), Math.max(1, rect.height * dpr));

    const sim = simRef.current;
    if (isHost) {
      sim.hx = nx;
      sim.hy = ny;
    } else {
      sim.gx = 1 - nx;
      sim.gy = 1 - ny;
      const now = performance.now();
      if (now - lastSyncRef.current >= SYNC_INTERVAL_MS) {
        lastSyncRef.current = now;
        onSendMessage({ type: 'hockey_paddle', x: nx, y: ny });
      }
    }
  };

  const handleRestart = () => {
    resetMatch();
    onSendMessage({ type: 'game_restart', game: 'airhockey' });
  };

  const myScore = isHost ? scores.host : scores.guest;
  const peerScore = isHost ? scores.guest : scores.host;
  const mins = Math.floor(elapsedSec / 60);
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <div className="relative w-full max-w-[340px] max-h-[58dvh] aspect-[9/14] rounded-2xl overflow-hidden shadow-lg select-none touch-none border border-white/15">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateMyPaddle(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'mouse' || e.pointerType === 'touch') {
              updateMyPaddle(e.clientX, e.clientY);
            }
          }}
          className="w-full h-full block cursor-none"
        />

        <div className="pointer-events-none absolute top-2 inset-x-0 flex justify-center">
          <div className="rounded-xl bg-[#101828]/90 backdrop-blur-sm px-3 py-1.5 flex items-center gap-2.5 shadow-md border border-white/15">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#38C7FF]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0CA7E8]" />
              <span>YOU</span>
            </span>
            <div className="flex flex-col items-center leading-none">
              <span className="text-sm font-black text-white tabular-nums">
                {myScore} : {peerScore}
              </span>
              <span className="text-[9px] font-semibold text-white/70 tabular-nums mt-0.5">
                {mins}:{secs}
              </span>
            </div>
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#FF767A]">
              <span className="truncate max-w-[54px]">{peerName}</span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#E5353B]" />
            </span>
          </div>
        </div>

        {goalFlash && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-[#E5353B] text-white px-4 py-1.5 text-sm font-extrabold shadow-lg">
              {goalFlash}
            </span>
          </div>
        )}

        {winner && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-xl font-extrabold text-white">
              {(winner === 'host') === isHost ? 'You Win!' : `${peerName} Wins!`}
            </p>
            <p className="text-sm font-semibold text-white/85 tabular-nums">
              {myScore} : {peerScore}
            </p>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0CA7E8] hover:bg-[#0994cf] text-white px-5 py-2 text-xs sm:text-sm font-bold shadow-lg"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Rematch</span>
            </button>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[var(--text-secondary)] text-center">
        First to {WIN_SCORE} goals · Drag finger or mouse to strike!
      </p>
    </div>
  );
}
