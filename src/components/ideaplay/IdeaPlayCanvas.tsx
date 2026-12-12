import React, { useEffect, useRef } from 'react';
import {
  computeSumoHardwareAssist,
  type ControlInputState,
  type IdeaPlayGameId,
  type IdeaSenseTelemetry,
} from '../../core/ideaplay/ideaPlayEngine';
import { playArcadeTone } from './useIdeaPlayHardware';

export type PlayState = 'idle' | 'playing' | 'demo' | 'paused' | 'gameover';

interface IdeaPlayCanvasProps {
  gameId: IdeaPlayGameId;
  playState: PlayState;
  resetKey: number;
  muted: boolean;
  telemetry: IdeaSenseTelemetry;
  readControlInput: () => ControlInputState;
  onScoreChange: (score: number) => void;
  onGameOver: (finalScore: number) => void;
  onMatrixChange: (bits: number[], rgb?: [number, number, number]) => void;
}

export const IdeaPlayCanvas: React.FC<IdeaPlayCanvasProps> = ({
  gameId,
  playState,
  resetKey,
  muted,
  telemetry,
  readControlInput,
  onScoreChange,
  onGameOver,
  onMatrixChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ playState, muted, telemetry });
  const kickLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    stateRef.current = { playState, muted, telemetry };
  }, [playState, muted, telemetry]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let score = 0;
    let gameOverEmitted = false;
    let elapsed = 0;

    // Reset per-game simulation world
    let px = 0;
    let py = 0;
    let vx = 0;
    let vy = 0;
    let angle = -Math.PI / 2;
    let lives = 3;
    let invuln = 0;
    let cdA = 0;
    let cdB = 0;
    let cdC = 0;
    let prevA = false;
    let prevB = false;
    let prevC = false;

    const bullets: Array<{ x: number; y: number; vx: number; vy: number; color: string; homing?: boolean }> = [];
    const enemies: Array<{ x: number; y: number; vx: number; vy: number; r: number; hp: number; kind: number; angle?: number }> = [];
    const particles: Array<{ x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string }> = [];
    const stars = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.4 + Math.random() * 1.4,
    }));

    // Drone VTOL beacon state
    let windX = 0;
    let windY = 0;
    let activeBeacon: 'a' | 'b' | 'c' = 'a';
    let beaconTimer = 3.5;

    // Laberinto IMU state
    let mazeLevel = 1;
    let polarity = false;
    let goalX = 0.78;
    let goalY = 0.24;
    let laserPhase = 0;

    // Tunel Mach 3D state
    let tunnelZ = 0;
    let gateAngle = 0;
    let safeSector = 0;
    let empFlash = 0;

    // Dojo Sumo state (normalized Dohyo space: radius = 1.0 around (0,0))
    let sumoAngle = -Math.PI / 4;
    let sumoDash = 0;
    let sumoPulse = 0;
    let sumoWave = 1;
    let sumoKOs = 0;
    let sumoCombo = 1;
    let hitstopTimer = 0;
    let shakeTrauma = 0;
    let sumoSpawnCooldown = 0.6;
    const sumoBots: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      angle: number;
      r: number;
      mass: number;
      kind: 0 | 1 | 2; // 0: Scout, 1: Charger, 2: Tank
      state: 'orbit' | 'windup' | 'charge' | 'ko';
      stateTimer: number;
      flashTimer: number;
      koSpin: number;
      orbitDir: number;
    }> = [];

    const spawnSumoBot = (kind: 0 | 1 | 2) => {
      const a = Math.random() * Math.PI * 2;
      const dist = 0.68;
      sumoBots.push({
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
        vx: 0,
        vy: 0,
        angle: a + Math.PI,
        r: kind === 2 ? 0.125 : kind === 1 ? 0.098 : 0.088,
        mass: kind === 2 ? 2.1 : kind === 1 ? 1.15 : 0.9,
        kind,
        state: 'orbit',
        stateTimer: 1.0 + Math.random() * 1.2,
        flashTimer: 0,
        koSpin: 0,
        orbitDir: Math.random() > 0.5 ? 1 : -1,
      });
    };

    const resetWorld = () => {
      score = 0;
      elapsed = 0;
      gameOverEmitted = false;
      lives = 3;
      invuln = 0;
      cdA = 0;
      cdB = 0;
      cdC = 0;
      bullets.length = 0;
      enemies.length = 0;
      particles.length = 0;
      empFlash = 0;
      sumoBots.length = 0;
      hitstopTimer = 0;
      shakeTrauma = 0;

      if (gameId === 'condor') {
        px = 0.7;
        py = 0.52;
      } else if (gameId === 'drone') {
        px = 0.5;
        py = 0.5;
        vx = 0;
        vy = 0;
        activeBeacon = 'a';
        beaconTimer = 4;
      } else if (gameId === 'laberinto') {
        px = 0.16;
        py = 0.76;
        vx = 0;
        vy = 0;
        mazeLevel = 1;
        goalX = 0.82;
        goalY = 0.24;
      } else if (gameId === 'tunel') {
        px = 0;
        py = 0;
        tunnelZ = 0;
        gateAngle = 0;
        safeSector = 0;
      } else if (gameId === 'sumo') {
        px = -0.25;
        py = 0.12;
        vx = 0;
        vy = 0;
        sumoAngle = -0.2;
        sumoDash = 0;
        sumoPulse = 0;
        sumoWave = 1;
        sumoKOs = 0;
        sumoCombo = 1;
        sumoSpawnCooldown = 0.4;
        spawnSumoBot(0);
        spawnSumoBot(1);
      } else {
        angle = -Math.PI / 2;
      }
      onScoreChange(0);
    };

    resetWorld();

    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 140;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.45,
          maxLife: 0.45,
          color,
        });
      }
    };

    const computeLivesMatrix = (currentLives: number, flashEmp: number): number[] => {
      if (flashEmp > 0) return Array(25).fill(1);
      const bits = Array(25).fill(0);
      // Top row shows lives, center shows cross/dot
      for (let i = 0; i < Math.min(5, Math.max(0, currentLives)); i++) {
        bits[i] = 1;
      }
      bits[12] = 1;
      if (gameId === 'escudo') {
        const idx = Math.round(((angle % (Math.PI * 2)) + Math.PI * 2) / (Math.PI * 2) * 8) % 8;
        const ringMap = [2, 3, 9, 14, 22, 21, 15, 10];
        bits[ringMap[idx]] = 1;
      } else if (gameId === 'drone') {
        const bx = Math.max(0, Math.min(4, Math.round(px * 4)));
        const by = Math.max(0, Math.min(4, Math.round(py * 4)));
        bits[by * 5 + bx] = 1;
      }
      return bits;
    };

    let lastScoreSent = -1;
    const emitScore = (val: number) => {
      const rounded = Math.floor(val);
      if (rounded !== lastScoreSent) {
        lastScoreSent = rounded;
        onScoreChange(rounded);
      }
    };

    let cw = 640;
    let ch = 480;
    const resizeIfNeeded = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = Math.max(320, Math.round(rect.width));
      ch = Math.max(220, Math.round(rect.height));
      const pw = Math.floor(cw * dpr);
      const ph = Math.floor(ch * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    let idleTimerId: number | null = null;
    let disposed = false;

    const step = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      resizeIfNeeded();

      const w = cw;
      const h = ch;
      const { playState: ps, muted: isMuted, telemetry: tel } = stateRef.current;

      // Clear & draw background grid matching IdeaPlay aesthetic
      ctx.fillStyle = '#09111e';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
      ctx.lineWidth = 1;
      const gridStep = Math.max(36, Math.round(Math.min(w, h) / 11));
      ctx.beginPath();
      for (let gx = (w % gridStep) / 2; gx < w; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = (h % gridStep) / 2; gy < h; gy += gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      const active = ps === 'playing' || ps === 'demo';

      if (active) {
        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        }
        shakeTrauma = Math.max(0, shakeTrauma - dt * 2.4);
        const simDt = hitstopTimer > 0 ? 0 : dt;

        elapsed += simDt;
        cdA = Math.max(0, cdA - simDt);
        cdB = Math.max(0, cdB - simDt);
        cdC = Math.max(0, cdC - simDt);
        invuln = Math.max(0, invuln - simDt);
        empFlash = Math.max(0, empFlash - dt);

        const raw = readControlInput();
        // Autopilot when in Demo mode
        const input: ControlInputState =
          ps === 'demo'
            ? {
                x: Math.sin(elapsed * 1.8) * 0.65,
                y: Math.cos(elapsed * 1.3) * 0.45,
                a: Math.sin(elapsed * 5.2) > 0.6,
                b: Math.sin(elapsed * 1.9) > 0.92,
                c: Math.sin(elapsed * 0.7) > 0.96,
                rollDeg: Math.round(Math.sin(elapsed * 1.8) * 18),
                pitchDeg: Math.round(Math.cos(elapsed * 1.3) * 12),
              }
            : raw;

        const justA = input.a && !prevA;
        const justB = input.b && !prevB;
        const justC = input.c && !prevC;
        prevA = input.a;
        prevB = input.b;
        prevC = input.c;

        // Starfield update
        for (const s of stars) {
          s.y += dt * 0.14 * s.z;
          if (s.y > 1) {
            s.y = 0;
            s.x = Math.random();
          }
        }

        // Particles update
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) particles.splice(i, 1);
        }

        /* ==============================================================
         * GAME 1: 01. CÓNDOR-1
         * ============================================================== */
        if (gameId === 'condor') {
          const speedScale = Math.max(0.75, 1.15 - (tel.temp - 20) * 0.01);
          px = Math.max(0.08, Math.min(0.92, px + input.x * 0.55 * dt));
          py = Math.max(0.16, Math.min(0.88, py + input.y * 0.5 * dt));

          if (input.a && cdA <= 0) {
            cdA = 0.16 / speedScale;
            bullets.push({ x: px * w - 10, y: py * h - 18, vx: 0, vy: -520, color: '#fbbf24' });
            bullets.push({ x: px * w + 10, y: py * h - 18, vx: 0, vy: -520, color: '#fbbf24' });
            playArcadeTone(isMuted, 660, 45, 'square', 0.03);
          }
          if (justB && cdB <= 0) {
            cdB = 0.9;
            bullets.push({ x: px * w, y: py * h - 20, vx: 0, vy: -420, color: '#38bdf8', homing: true });
            playArcadeTone(isMuted, 440, 110, 'sawtooth', 0.04);
          }
          if (justC && cdC <= 0) {
            cdC = 2.0;
            invuln = 0.75;
            spawnBurst(px * w, py * h, '#f59e0b', 10);
            playArcadeTone(isMuted, 880, 90, 'triangle', 0.04);
          }

          if (Math.random() < dt * (1.4 + elapsed * 0.03)) {
            enemies.push({
              x: (0.1 + Math.random() * 0.8) * w,
              y: -25,
              vx: (Math.random() - 0.5) * 60,
              vy: 120 + Math.random() * 110 + Math.min(140, elapsed * 2.5),
              r: 16 + Math.random() * 10,
              hp: 1,
              kind: Math.random() > 0.35 ? 0 : 1,
            });
          }

          for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            if (b.homing && enemies.length > 0) {
              const target = enemies[0];
              const dx = target.x - b.x;
              b.vx += Math.sign(dx) * 320 * dt;
            }
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (b.y < -30) bullets.splice(i, 1);
          }

          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            if (e.x < e.r || e.x > w - e.r) e.vx *= -1;
            if (e.y > h + 40) {
              enemies.splice(i, 1);
              continue;
            }
            // Bullet collisions
            for (let j = bullets.length - 1; j >= 0; j--) {
              const b = bullets[j];
              if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 7) {
                bullets.splice(j, 1);
                e.hp -= 1;
                if (e.hp <= 0) {
                  spawnBurst(e.x, e.y, e.kind === 0 ? '#f97316' : '#38bdf8', 14);
                  enemies.splice(i, 1);
                  score += 100;
                  playArcadeTone(isMuted, 220, 75, 'sawtooth', 0.04);
                }
                break;
              }
            }
            // Player collision
            if (enemies[i] && invuln <= 0 && ps === 'playing') {
              if (Math.hypot(e.x - px * w, e.y - py * h) < e.r + 18) {
                enemies.splice(i, 1);
                lives -= 1;
                invuln = 1.4;
                spawnBurst(px * w, py * h, '#ef4444', 18);
                playArcadeTone(isMuted, 130, 180, 'sawtooth', 0.06);
              }
            }
          }

          if (ps === 'playing') score += dt * 15;
        }

        /* ==============================================================
         * GAME 2: 02. ESCUDO 5×5
         * ============================================================== */
        else if (gameId === 'escudo') {
          const cx = w / 2;
          const cy = h / 2;
          angle += input.x * 3.8 * dt;

          if (justA && cdA <= 0) {
            cdA = 0.25;
            bullets.push({
              x: cx + Math.cos(angle) * 52,
              y: cy + Math.sin(angle) * 52,
              vx: Math.cos(angle) * 380,
              vy: Math.sin(angle) * 380,
              color: '#f59e0b',
            });
            playArcadeTone(isMuted, 540, 50, 'triangle', 0.04);
          }
          if (justB && cdB <= 0) {
            cdB = 0.3;
            bullets.push({
              x: cx + Math.cos(angle) * 52,
              y: cy + Math.sin(angle) * 52,
              vx: Math.cos(angle) * 420,
              vy: Math.sin(angle) * 420,
              color: '#06b6d4',
            });
            playArcadeTone(isMuted, 740, 50, 'sine', 0.04);
          }
          if (justC && cdC <= 0) {
            cdC = 3.5;
            empFlash = 0.35;
            score += enemies.length * 80;
            for (const e of enemies) spawnBurst(e.x, e.y, '#06b6d4', 10);
            enemies.length = 0;
            playArcadeTone(isMuted, 180, 220, 'square', 0.05);
          }

          if (Math.random() < dt * (1.2 + elapsed * 0.025)) {
            const a = Math.random() * Math.PI * 2;
            const dist = Math.max(w, h) * 0.56;
            const sp = 75 + Math.random() * 55;
            enemies.push({
              x: cx + Math.cos(a) * dist,
              y: cy + Math.sin(a) * dist,
              vx: -Math.cos(a) * sp,
              vy: -Math.sin(a) * sp,
              r: 13,
              hp: 1,
              kind: Math.random() > 0.5 ? 0 : 1,
              angle: a,
            });
          }

          for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (b.x < 0 || b.x > w || b.y < 0 || b.y > h) bullets.splice(i, 1);
          }

          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            const dCenter = Math.hypot(e.x - cx, e.y - cy);
            const eAng = Math.atan2(e.y - cy, e.x - cx);
            const diff = Math.atan2(Math.sin(eAng - angle), Math.cos(eAng - angle));
            if (dCenter < 68 && dCenter > 42 && Math.abs(diff) < 0.72) {
              spawnBurst(e.x, e.y, '#22d3ee', 12);
              enemies.splice(i, 1);
              score += 120;
              playArcadeTone(isMuted, 620, 45, 'triangle', 0.04);
              continue;
            }
            for (let j = bullets.length - 1; j >= 0; j--) {
              const b = bullets[j];
              if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 8) {
                bullets.splice(j, 1);
                spawnBurst(e.x, e.y, b.color, 12);
                enemies.splice(i, 1);
                score += 140;
                playArcadeTone(isMuted, 490, 50, 'square', 0.04);
                break;
              }
            }
            if (enemies[i] && dCenter < 26 && ps === 'playing') {
              enemies.splice(i, 1);
              lives -= 1;
              spawnBurst(cx, cy, '#ef4444', 18);
              playArcadeTone(isMuted, 140, 180, 'sawtooth', 0.06);
            }
          }
          if (ps === 'playing') score += dt * 12;
        }

        /* ==============================================================
         * GAME 3: 03. DRONE VTOL
         * ============================================================== */
        else if (gameId === 'drone') {
          windX = Math.sin(elapsed * 0.9) * 0.35 + Math.cos(elapsed * 2.1) * 0.18;
          windY = Math.cos(elapsed * 1.1) * 0.3 + Math.sin(elapsed * 1.7) * 0.16;
          vx += (input.x * 1.5 + windX - vx * 2.2) * dt;
          vy += (input.y * 1.5 + windY - vy * 2.2) * dt;
          px += vx * dt * 0.4;
          py += vy * dt * 0.4;

          beaconTimer -= dt;
          const hitBeacon =
            (activeBeacon === 'a' && justA) ||
            (activeBeacon === 'b' && justB) ||
            (activeBeacon === 'c' && justC);

          if (hitBeacon) {
            score += 200;
            spawnBurst(px * w, py * h, '#10b981', 14);
            playArcadeTone(isMuted, 780, 90, 'sine', 0.05);
            const pool: Array<'a' | 'b' | 'c'> = ['a', 'b', 'c'];
            activeBeacon = pool[Math.floor(Math.random() * 3)];
            beaconTimer = Math.max(2.0, 4.0 - elapsed * 0.02);
          } else if (beaconTimer <= 0) {
            if (ps === 'playing') lives -= 1;
            const pool: Array<'a' | 'b' | 'c'> = ['a', 'b', 'c'];
            activeBeacon = pool[Math.floor(Math.random() * 3)];
            beaconTimer = 3.5;
            playArcadeTone(isMuted, 190, 120, 'sawtooth', 0.04);
          }

          if (px < 0.12 || px > 0.88 || py < 0.16 || py > 0.86) {
            px = Math.max(0.12, Math.min(0.88, px));
            py = Math.max(0.16, Math.min(0.86, py));
            if (invuln <= 0 && ps === 'playing') {
              lives -= 1;
              invuln = 1.2;
              spawnBurst(px * w, py * h, '#ef4444', 14);
              playArcadeTone(isMuted, 140, 160, 'sawtooth', 0.05);
            }
          }
          const stabilityBonus = Math.max(0, 1 - Math.hypot(px - 0.5, py - 0.5) * 2.4);
          if (ps === 'playing') score += dt * (20 + stabilityBonus * 45);
        }

        /* ==============================================================
         * GAME 4: 04. LABERINTO IMU
         * ============================================================== */
        else if (gameId === 'laberinto') {
          laserPhase += dt * 2.2;
          if (justC && cdC <= 0) {
            cdC = 0.25;
            polarity = !polarity;
            playArcadeTone(isMuted, polarity ? 580 : 420, 60, 'triangle', 0.04);
          }
          const braking = input.b;
          const jumpActive = invuln > 0;
          if (justA && cdA <= 0) {
            cdA = 0.85;
            invuln = 0.55;
            playArcadeTone(isMuted, 640, 80, 'sine', 0.04);
          }

          vx += input.x * 1.45 * dt;
          vy += input.y * 1.45 * dt;
          const damp = braking ? 0.82 : 0.96;
          vx *= damp;
          vy *= damp;
          px = Math.max(0.08, Math.min(0.92, px + vx * dt * 0.45));
          py = Math.max(0.14, Math.min(0.88, py + vy * dt * 0.45));

          // Laser gate hazard in middle of PCB
          const laserOn = Math.sin(laserPhase) > 0;
          if (!jumpActive && laserOn && !polarity && Math.abs(px - 0.5) < 0.028 && py > 0.28 && py < 0.78 && ps === 'playing') {
            lives -= 1;
            px = 0.16;
            py = 0.76;
            vx = 0;
            vy = 0;
            spawnBurst(px * w, py * h, '#ef4444', 16);
            playArcadeTone(isMuted, 140, 160, 'sawtooth', 0.06);
          }

          // Reach goal pad
          if (Math.hypot(px - goalX, py - goalY) < 0.06) {
            score += 350 * mazeLevel;
            mazeLevel += 1;
            spawnBurst(goalX * w, goalY * h, '#a855f7', 20);
            playArcadeTone(isMuted, 880, 130, 'triangle', 0.05);
            goalX = goalX > 0.5 ? 0.18 + Math.random() * 0.15 : 0.72 + Math.random() * 0.15;
            goalY = goalY > 0.5 ? 0.22 + Math.random() * 0.16 : 0.64 + Math.random() * 0.16;
          }
        }

        /* ==============================================================
         * GAME 5: 05. TÚNEL MACH
         * ============================================================== */
        else if (gameId === 'tunel') {
          tunnelZ += dt * (1.6 + Math.min(2.0, elapsed * 0.04));
          px = Math.max(-0.75, Math.min(0.75, px + input.x * 1.45 * dt));
          py = Math.max(-0.75, Math.min(0.75, py + input.y * 1.45 * dt));

          if (justA && cdA <= 0) {
            cdA = 0.22;
            score += 40;
            spawnBurst(w / 2 + px * w * 0.22, h / 2 + py * h * 0.22, '#ec4899', 8);
            playArcadeTone(isMuted, 720, 45, 'square', 0.04);
          }
          if (justB && cdB <= 0) {
            cdB = 1.2;
            score += 90;
            empFlash = 0.2;
            playArcadeTone(isMuted, 400, 120, 'sawtooth', 0.04);
          }
          if (justC && cdC <= 0) {
            cdC = 2.4;
            invuln = 1.0;
            playArcadeTone(isMuted, 920, 100, 'sine', 0.04);
          }

          if (tunnelZ >= 1) {
            tunnelZ -= 1;
            const pAng = Math.atan2(py, px);
            const pDist = Math.hypot(px, py);
            const sectorAng = gateAngle + safeSector * (Math.PI / 3);
            const diff = Math.abs(Math.atan2(Math.sin(pAng - sectorAng), Math.cos(pAng - sectorAng)));
            if (pDist > 0.36 && diff > 0.9 && invuln <= 0 && ps === 'playing') {
              lives -= 1;
              invuln = 1.0;
              spawnBurst(w / 2, h / 2, '#ef4444', 18);
              playArcadeTone(isMuted, 130, 180, 'sawtooth', 0.06);
            } else if (ps === 'playing') {
              score += 120;
            }
            gateAngle += (Math.random() - 0.5) * 0.9;
            safeSector = (safeSector + 1 + Math.floor(Math.random() * 4)) % 6;
          }
          if (ps === 'playing') score += dt * 35;
        }

        /* ==============================================================
         * GAME 6: 06. DOJO SUMO (SOLO IDEABOARD + SUMOBOT)
         * ============================================================== */
        else if (gameId === 'sumo' && simDt > 0) {
          const hwAssist = computeSumoHardwareAssist(tel);
          const dohyoCx = w * 0.5;
          const dohyoCy = h * 0.52;
          const dohyoR = Math.min(w, h) * 0.37;

          sumoDash = Math.max(0, sumoDash - simDt);
          sumoPulse = Math.max(0, sumoPulse - simDt);

          // Combine WASD/IMU/Pad input + Ultrasonic forward thrust + IR edge steering
          let moveX = input.x + hwAssist.irSteerX;
          let moveY = input.y;
          if (hwAssist.sonarDetected && Math.hypot(moveX, moveY) < 0.2) {
            moveX += Math.cos(sumoAngle) * hwAssist.driveBoost;
            moveY += Math.sin(sumoAngle) * hwAssist.driveBoost;
          }
          const mag = Math.hypot(moveX, moveY);
          if (mag > 1) {
            moveX /= mag;
            moveY /= mag;
          }
          if (mag > 0.14) {
            const targetAng = Math.atan2(moveY, moveX);
            const diff = Math.atan2(Math.sin(targetAng - sumoAngle), Math.cos(targetAng - sumoAngle));
            sumoAngle += diff * Math.min(1, simDt * 12);
          }

          // Action A / BOOT IO0 / Space: Turbo Embiste (dash forward with heavy knockback)
          if (justA && cdA <= 0) {
            cdA = 0.72;
            sumoDash = 0.24;
            const dashForce = 1.95;
            vx += Math.cos(sumoAngle) * dashForce;
            vy += Math.sin(sumoAngle) * dashForce;
            spawnBurst(dohyoCx + px * dohyoR, dohyoCy + py * dohyoR, '#f97316', 10);
            playArcadeTone(isMuted, 520, 90, 'sawtooth', 0.05);
          }

          // Action B / K: 180° Tactical Spin & Edge Dodge
          if (justB && cdB <= 0) {
            cdB = 0.9;
            sumoAngle += Math.PI;
            const toCenter = Math.atan2(-py, -px);
            vx += Math.cos(toCenter) * 0.95;
            vy += Math.sin(toCenter) * 0.95;
            spawnBurst(dohyoCx + px * dohyoR, dohyoCy + py * dohyoR, '#38bdf8', 8);
            playArcadeTone(isMuted, 680, 70, 'triangle', 0.04);
          }

          // Action C / L: Pulso Radar (shockwave radial pushback)
          if (justC && cdC <= 0) {
            cdC = 2.6;
            sumoPulse = 0.35;
            empFlash = 0.25;
            for (const bot of sumoBots) {
              if (bot.state === 'ko') continue;
              const dx = bot.x - px;
              const dy = bot.y - py;
              const d = Math.hypot(dx, dy);
              if (d < 0.75 && d > 0.001) {
                const force = (1.5 / bot.mass) * (1 - d / 0.85);
                bot.vx += (dx / d) * force;
                bot.vy += (dy / d) * force;
                bot.flashTimer = 0.08;
                if (bot.state === 'windup') {
                  bot.state = 'orbit';
                  bot.stateTimer = 1.2;
                }
              }
            }
            playArcadeTone(isMuted, 240, 180, 'square', 0.05);
          }

          // IR edge auto-recoil assist if Sumobot IR sensors trigger near white ring
          if (hwAssist.irEvasion && Math.hypot(px, py) > 0.65) {
            const backAng = Math.atan2(-py, -px);
            vx += Math.cos(backAng) * 1.4 * simDt;
            vy += Math.sin(backAng) * 1.4 * simDt;
          }

          const accel = sumoDash > 0 ? 3.2 : 2.35;
          vx += moveX * accel * simDt;
          vy += moveY * accel * simDt;
          const friction = Math.pow(0.06, simDt);
          vx *= friction;
          vy *= friction;
          px += vx * simDt;
          py += vy * simDt;

          // Update opponent Sumobots (3 distinct policies + KO tumble)
          const activeCount = sumoBots.filter((b) => b.state !== 'ko').length;
          const targetBots = Math.min(4, 2 + Math.floor(sumoWave / 2));
          sumoSpawnCooldown -= simDt;
          if (activeCount < targetBots && sumoSpawnCooldown <= 0) {
            sumoSpawnCooldown = 1.1;
            const roll = Math.random();
            const kind: 0 | 1 | 2 =
              sumoWave >= 2 && roll > 0.68 ? 2 : roll > 0.36 ? 1 : 0;
            spawnSumoBot(kind);
          }

          for (let i = sumoBots.length - 1; i >= 0; i--) {
            const b = sumoBots[i];
            b.flashTimer = Math.max(0, b.flashTimer - simDt);

            if (b.state === 'ko') {
              b.stateTimer -= simDt;
              b.x += b.vx * simDt;
              b.y += b.vy * simDt;
              b.angle += b.koSpin * simDt;
              if (b.stateTimer <= 0) {
                sumoBots.splice(i, 1);
              }
              continue;
            }

            const dxToPlayer = px - b.x;
            const dyToPlayer = py - b.y;
            const distToPlayer = Math.max(0.01, Math.hypot(dxToPlayer, dyToPlayer));
            const dirX = dxToPlayer / distToPlayer;
            const dirY = dyToPlayer / distToPlayer;
            const botDistCenter = Math.hypot(b.x, b.y);

            if (b.kind === 0) {
              // Archetype 0: Scout (orbits & flanks, pulls back from ring border)
              const tangX = -dirY * b.orbitDir;
              const tangY = dirX * b.orbitDir;
              const steerX = dirX * 0.55 + tangX * 0.85 - (botDistCenter > 0.72 ? b.x * 0.9 : 0);
              const steerY = dirY * 0.55 + tangY * 0.85 - (botDistCenter > 0.72 ? b.y * 0.9 : 0);
              b.vx += steerX * 1.45 * simDt;
              b.vy += steerY * 1.45 * simDt;
              b.angle = Math.atan2(b.vy, b.vx);
            } else if (b.kind === 1) {
              // Archetype 1: Charger (orbit -> 0.55s visible telegraph -> high-speed lunge)
              b.stateTimer -= simDt;
              if (b.state === 'orbit') {
                b.vx += (dirX * 0.75 - (botDistCenter > 0.75 ? b.x * 0.7 : 0)) * simDt;
                b.vy += (dirY * 0.75 - (botDistCenter > 0.75 ? b.y * 0.7 : 0)) * simDt;
                b.angle = Math.atan2(dyToPlayer, dxToPlayer);
                if (b.stateTimer <= 0 && distToPlayer < 1.2) {
                  b.state = 'windup';
                  b.stateTimer = 0.55;
                  playArcadeTone(isMuted, 390, 80, 'triangle', 0.03);
                }
              } else if (b.state === 'windup') {
                b.vx *= 0.82;
                b.vy *= 0.82;
                b.angle = Math.atan2(dyToPlayer, dxToPlayer);
                if (b.stateTimer <= 0) {
                  b.state = 'charge';
                  b.stateTimer = 0.45;
                  b.vx = Math.cos(b.angle) * 1.65;
                  b.vy = Math.sin(b.angle) * 1.65;
                  playArcadeTone(isMuted, 640, 90, 'sawtooth', 0.04);
                }
              } else if (b.state === 'charge') {
                if (b.stateTimer <= 0) {
                  b.state = 'orbit';
                  b.stateTimer = 1.5;
                }
              }
            } else {
              // Archetype 2: Heavy Tank (steady center-ring bull pusher)
              const pushX = dirX * 0.95 - (botDistCenter > 0.68 ? b.x * 1.1 : 0);
              const pushY = dirY * 0.95 - (botDistCenter > 0.68 ? b.y * 1.1 : 0);
              b.vx += pushX * 0.9 * simDt;
              b.vy += pushY * 0.9 * simDt;
              b.angle = Math.atan2(dyToPlayer, dxToPlayer);
            }

            const botDamp = b.state === 'charge' ? Math.pow(0.4, simDt) : Math.pow(0.08, simDt);
            b.vx *= botDamp;
            b.vy *= botDamp;
            b.x += b.vx * simDt;
            b.y += b.vy * simDt;

            // Player <-> Bot elastic Sumobot collision
            const pRadius = 0.095;
            const sepX = b.x - px;
            const sepY = b.y - py;
            const sepDist = Math.hypot(sepX, sepY);
            const minSep = pRadius + b.r;
            if (sepDist < minSep && sepDist > 0.0001) {
              const nx = sepX / sepDist;
              const ny = sepY / sepDist;
              const overlap = minSep - sepDist;
              px -= nx * overlap * 0.45;
              py -= ny * overlap * 0.45;
              b.x += nx * overlap * 0.55;
              b.y += ny * overlap * 0.55;

              const isDashing = sumoDash > 0 || hwAssist.driveBoost > 0.75;
              const hitImpulse = isDashing ? 1.85 : 1.05;
              b.vx += nx * (hitImpulse / b.mass);
              b.vy += ny * (hitImpulse / b.mass);
              const recoil = isDashing ? 0.28 : 0.68 * b.mass;
              vx -= nx * recoil;
              vy -= ny * recoil;

              b.flashTimer = 0.06;
              if (isDashing) {
                hitstopTimer = 0.045;
                shakeTrauma = Math.min(1, shakeTrauma + 0.55);
                score += 45;
              } else {
                shakeTrauma = Math.min(1, shakeTrauma + 0.25);
                score += 15;
              }
              spawnBurst(
                dohyoCx + (px + nx * pRadius) * dohyoR,
                dohyoCy + (py + ny * pRadius) * dohyoR,
                isDashing ? '#f97316' : '#f8fafc',
                isDashing ? 14 : 7,
              );
              playArcadeTone(isMuted, isDashing ? 210 : 320, 70, 'square', 0.04);
            }

            // Check Bot Ring-Out (KO outside Dohyo white border!)
            if (Math.hypot(b.x, b.y) > 1.01) {
              b.state = 'ko';
              b.stateTimer = 0.38;
              b.koSpin = (Math.random() > 0.5 ? 1 : -1) * 14;
              sumoKOs += 1;
              if (sumoKOs % 3 === 0) {
                sumoWave += 1;
                sumoCombo = Math.min(5, sumoCombo + 1);
              }
              score += 250 * sumoCombo;
              hitstopTimer = 0.05;
              shakeTrauma = Math.min(1, shakeTrauma + 0.65);
              spawnBurst(dohyoCx + b.x * dohyoR, dohyoCy + b.y * dohyoR, '#fbbf24', 22);
              playArcadeTone(isMuted, 820, 140, 'triangle', 0.05);
            }
          }

          // Check Player Ring-Out (crossed white Dohyo ring)
          if (Math.hypot(px, py) > 1.02 && ps === 'playing') {
            if (invuln <= 0) {
              lives -= 1;
              invuln = 1.5;
              sumoCombo = 1;
              shakeTrauma = 0.8;
              spawnBurst(dohyoCx + px * dohyoR, dohyoCy + py * dohyoR, '#ef4444', 22);
              playArcadeTone(isMuted, 130, 210, 'sawtooth', 0.06);
              px = 0;
              py = 0;
              vx = 0;
              vy = 0;
            } else {
              const ang = Math.atan2(py, px);
              px = Math.cos(ang) * 0.9;
              py = Math.sin(ang) * 0.9;
              vx *= -0.4;
              vy *= -0.4;
            }
          }

          if (ps === 'playing') score += simDt * 10;
        }

        if (lives <= 0 && ps === 'playing' && !gameOverEmitted) {
          gameOverEmitted = true;
          onGameOver(Math.floor(score));
        }

        emitScore(score);
        const rgbFeedback: [number, number, number] =
          gameId === 'sumo'
            ? sumoDash > 0
              ? [249, 115, 22]
              : Math.hypot(px, py) > 0.8
                ? [239, 68, 68]
                : [0, 180, 120]
            : invuln > 0
              ? [245, 158, 11]
              : [0, 180, 120];
        onMatrixChange(computeLivesMatrix(lives, empFlash), rgbFeedback);
      }

      /* ================================================================
       * RENDERING FOR ALL 5 GAMES (also renders attract visuals on idle)
       * ================================================================ */
      // Stars
      for (const s of stars) {
        ctx.fillStyle = `rgba(226, 232, 240, ${0.2 + s.z * 0.25})`;
        ctx.fillRect(s.x * w, s.y * h, 2, 2);
      }

      if (gameId === 'condor') {
        // Subtle clouds matching IdeaPlay aesthetic
        ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
        for (const [cx, cy, cr] of [[0.35, 0.34, 72], [0.58, 0.72, 64], [0.87, 0.55, 36]]) {
          ctx.beginPath();
          ctx.arc(cx * w, cy * h, cr, 0, Math.PI * 2);
          ctx.fill();
        }
        // Enemies
        for (const e of enemies) {
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.fillStyle = e.kind === 0 ? '#f97316' : '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(0, e.r);
          ctx.lineTo(-e.r * 0.85, -e.r * 0.7);
          ctx.lineTo(0, -e.r * 0.3);
          ctx.lineTo(e.r * 0.85, -e.r * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // Bullets
        for (const b of bullets) {
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x - 2, b.y - 8, 4, 14);
        }
        // Player Jet (Cóndor-1)
        const jx = (ps === 'idle' ? 0.72 : px) * w;
        const jy = (ps === 'idle' ? 0.5 : py) * h;
        ctx.save();
        ctx.translate(jx, jy);
        if (invuln > 0 && Math.floor(now / 80) % 2 === 0) ctx.globalAlpha = 0.55;
        // Contrails
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, 16);
        ctx.lineTo(-18, 95);
        ctx.moveTo(14, 16);
        ctx.lineTo(18, 95);
        ctx.stroke();
        // Thruster flame
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(-7, 16);
        ctx.lineTo(0, 32 + Math.sin(now * 0.04) * 5);
        ctx.lineTo(7, 16);
        ctx.closePath();
        ctx.fill();
        // Jet body
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(24, 12);
        ctx.lineTo(6, 16);
        ctx.lineTo(-6, 16);
        ctx.lineTo(-24, 12);
        ctx.closePath();
        ctx.fill();
        // Cockpit & wing accents
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(0, -6, 4.5, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-16, 4, 6, 3);
        ctx.fillRect(10, 4, 6, 3);
        ctx.restore();
      } else if (gameId === 'escudo') {
        const cx = w / 2;
        const cy = h / 2;
        if (empFlash > 0) {
          ctx.strokeStyle = `rgba(34, 211, 238, ${empFlash * 2})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, (1 - empFlash * 2) * Math.min(w, h) * 0.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 56, 0, Math.PI * 2);
        ctx.stroke();
        // Deflector arc
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, 56, angle - 0.65, angle + 0.65);
        ctx.stroke();
        // Core
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fill();
        for (const b of bullets) {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const e of enemies) {
          ctx.fillStyle = e.kind === 0 ? '#f59e0b' : '#ec4899';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (gameId === 'drone') {
        const cx = w / 2;
        const cy = h / 2;
        // Landing/stability ring
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(w, h) * 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Beacons A / B / C indicator
        const beaconColors = { a: '#f59e0b', b: '#38bdf8', c: '#a855f7' };
        if (active) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
          ctx.strokeStyle = beaconColors[activeBeacon];
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(w - 170, 70, 150, 42, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = beaconColors[activeBeacon];
          ctx.font = 'bold 13px ui-monospace, monospace';
          ctx.fillText(`BALIZA: ${activeBeacon.toUpperCase()} (${beaconTimer.toFixed(1)}s)`, w - 156, 96);
        }

        // Drone quadcopter
        const dx = (ps === 'idle' ? 0.72 : px) * w;
        const dy = (ps === 'idle' ? 0.5 : py) * h;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-20, -20);
        ctx.lineTo(20, 20);
        ctx.moveTo(20, -20);
        ctx.lineTo(-20, 20);
        ctx.stroke();
        for (const [rx, ry] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) {
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rx, ry, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (gameId === 'laberinto') {
        // PCB trace walls & goal pad
        ctx.strokeStyle = polarity ? '#06b6d4' : '#8b5cf6';
        ctx.lineWidth = 4;
        ctx.strokeRect(w * 0.06, h * 0.12, w * 0.88, h * 0.78);
        // Goal
        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(goalX * w, goalY * h, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Laser barrier
        if (Math.sin(laserPhase) > 0 && !polarity) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(w * 0.5, h * 0.28);
          ctx.lineTo(w * 0.5, h * 0.78);
          ctx.stroke();
        }
        // Plasma marble
        const bx = (ps === 'idle' ? 0.72 : px) * w;
        const by = (ps === 'idle' ? 0.52 : py) * h;
        const scale = invuln > 0 ? 1.35 : 1;
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(bx, by, 13 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(bx - 3, by - 3, 4 * scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (gameId === 'tunel') {
        const cx = w / 2 - px * w * 0.14;
        const cy = h / 2 - py * h * 0.14;
        for (let ring = 0; ring < 7; ring++) {
          const depth = ((ring + tunnelZ) % 7) / 7;
          const r = 24 + Math.pow(depth, 1.55) * Math.min(w, h) * 0.56;
          ctx.strokeStyle = ring === 5 ? '#ec4899' : `rgba(236, 72, 153, ${0.18 + depth * 0.55})`;
          ctx.lineWidth = ring === 5 ? 3 : 1.5;
          ctx.beginPath();
          for (let s = 0; s <= 6; s++) {
            const a = gateAngle + (s * Math.PI) / 3;
            const vxRing = cx + Math.cos(a) * r;
            const vyRing = cy + Math.sin(a) * r;
            if (s === 0) ctx.moveTo(vxRing, vyRing);
            else ctx.lineTo(vxRing, vyRing);
          }
          ctx.stroke();
        }
        // Ship reticle
        const sx = w / 2 + px * w * 0.22;
        const sy = h / 2 + py * h * 0.22;
        ctx.strokeStyle = invuln > 0 ? '#fbbf24' : '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sx - 16, sy);
        ctx.lineTo(sx + 16, sy);
        ctx.moveTo(sx, sy - 16);
        ctx.lineTo(sx, sy + 16);
        ctx.stroke();
      } else if (gameId === 'sumo') {
        const hwAssist = computeSumoHardwareAssist(tel);
        const shakeMag = shakeTrauma * shakeTrauma * 9;
        const sxOff = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
        const syOff = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

        const dohyoCx = (ps === 'idle' && w > 720 ? w * 0.68 : w * 0.5) + sxOff;
        const dohyoCy = h * 0.52 + syOff;
        const dohyoR = Math.min(w, h) * 0.37;

        const narrowIdle = ps === 'idle' && w <= 720;
        if (narrowIdle) {
          ctx.save();
          ctx.globalAlpha = 0.24;
        }

        // Dohyo Outer Shadow & Matte Arena Disc
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(dohyoCx, dohyoCy, dohyoR + 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(dohyoCx, dohyoCy, dohyoR, 0, Math.PI * 2);
        ctx.fill();

        // Inner Shikiri / Center Circle & Cross
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(dohyoCx, dohyoCy, dohyoR * 0.45, 0, Math.PI * 2);
        ctx.moveTo(dohyoCx - dohyoR * 0.24, dohyoCy);
        ctx.lineTo(dohyoCx + dohyoR * 0.24, dohyoCy);
        ctx.moveTo(dohyoCx, dohyoCy - dohyoR * 0.24);
        ctx.lineTo(dohyoCx, dohyoCy + dohyoR * 0.24);
        ctx.stroke();

        // White Tawara Ring Border (flashes warning red when player nears edge)
        const nearEdge = Math.hypot(px, py) > 0.78 && active;
        ctx.strokeStyle = nearEdge ? '#fb7185' : '#f8fafc';
        ctx.lineWidth = nearEdge ? 8 : 6;
        ctx.beginPath();
        ctx.arc(dohyoCx, dohyoCy, dohyoR - 3, 0, Math.PI * 2);
        ctx.stroke();

        // Pulse Radar Ring (Action C)
        if (sumoPulse > 0) {
          const pr = (1 - sumoPulse / 0.35) * dohyoR * 0.78;
          ctx.strokeStyle = `rgba(56, 189, 248, ${sumoPulse * 2.5})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(dohyoCx + px * dohyoR, dohyoCy + py * dohyoR, pr, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw Opponent Bots
        const drawBots =
          ps === 'idle'
            ? [
                {
                  x: 0.42,
                  y: -0.18,
                  angle: Math.PI * 0.85,
                  r: 0.092,
                  kind: 0 as const,
                  state: 'orbit' as const,
                  stateTimer: 1,
                  flashTimer: 0,
                },
                {
                  x: -0.15,
                  y: -0.45,
                  angle: Math.PI * 0.45,
                  r: 0.115,
                  kind: 2 as const,
                  state: 'orbit' as const,
                  stateTimer: 1,
                  flashTimer: 0,
                },
              ]
            : sumoBots;

        for (const b of drawBots) {
          const bx = dohyoCx + b.x * dohyoR;
          const by = dohyoCy + b.y * dohyoR;
          const br = b.r * dohyoR;

          // Charger attack telegraph line + ring
          if (b.state === 'windup') {
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(b.angle) * dohyoR * 0.85, by + Math.sin(b.angle) * dohyoR * 0.85);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(bx, by, br * (1.35 + Math.sin(now * 0.03) * 0.15), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(b.angle);
          if (b.state === 'ko') {
            ctx.globalAlpha = Math.max(0, b.stateTimer / 0.38);
            const koScale = Math.max(0.35, b.stateTimer / 0.38);
            ctx.scale(koScale, koScale);
          }

          const bodyColor =
            b.flashTimer > 0
              ? '#ffffff'
              : b.kind === 2
                ? '#a855f7'
                : b.kind === 1
                  ? '#f43f5e'
                  : '#38bdf8';

          // Twin treads
          ctx.fillStyle = '#020617';
          ctx.fillRect(-br * 0.82, -br * 0.96, br * 1.45, br * 0.28);
          ctx.fillRect(-br * 0.82, br * 0.68, br * 1.45, br * 0.28);

          // Bot Chassis
          ctx.fillStyle = bodyColor;
          ctx.beginPath();
          ctx.roundRect(-br * 0.78, -br * 0.72, br * 1.56, br * 1.44, 6);
          ctx.fill();

          // Front Scoop Blade
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(br * 0.68, -br * 0.78, br * 0.24, br * 1.56);

          // Center emblem
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-br * 0.08, 0, br * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Player IdeaBoard Sumobot
        const pBx = dohyoCx + (ps === 'idle' ? -0.35 : px) * dohyoR;
        const pBy = dohyoCy + (ps === 'idle' ? 0.16 : py) * dohyoR;
        const pAng = ps === 'idle' ? -0.32 : sumoAngle;
        const pBr = 0.096 * dohyoR;

        // HC-SR04 Ultrasonic Cone Visual (subtle cyan sweep when active or idle showcase)
        if (hwAssist.sonarDetected || ps === 'idle') {
          ctx.save();
          ctx.translate(pBx, pBy);
          ctx.rotate(pAng);
          ctx.fillStyle = hwAssist.sonarDetected
            ? 'rgba(34, 211, 238, 0.22)'
            : 'rgba(56, 189, 248, 0.09)';
          ctx.beginPath();
          ctx.moveTo(pBr * 0.8, 0);
          const coneLen = hwAssist.sonarDetected
            ? Math.max(pBr * 1.5, Math.min(dohyoR * 0.9, (hwAssist.sonarDistCm / 45) * dohyoR * 0.9))
            : dohyoR * 0.55;
          ctx.arc(pBr * 0.8, 0, coneLen, -0.32, 0.32);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(pBx, pBy);
        ctx.rotate(pAng);
        if (invuln > 0 && Math.floor(now / 80) % 2 === 0) ctx.globalAlpha = 0.55;

        // Wheels
        ctx.fillStyle = '#020617';
        ctx.fillRect(-pBr * 0.85, -pBr * 0.98, pBr * 1.5, pBr * 0.28);
        ctx.fillRect(-pBr * 0.85, pBr * 0.7, pBr * 1.5, pBr * 0.28);

        // Chassis (IdeaBoard Slate + Amber Scoop)
        ctx.fillStyle = sumoDash > 0 ? '#fbbf24' : '#f97316';
        ctx.beginPath();
        ctx.roundRect(-pBr * 0.8, -pBr * 0.74, pBr * 1.6, pBr * 1.48, 7);
        ctx.fill();

        // Front Ram Blade
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(pBr * 0.7, -pBr * 0.84, pBr * 0.26, pBr * 1.68);

        // HC-SR04 Twin Eyes
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(pBr * 0.45, -pBr * 0.34, pBr * 0.16, 0, Math.PI * 2);
        ctx.arc(pBr * 0.45, pBr * 0.34, pBr * 0.16, 0, Math.PI * 2);
        ctx.fill();

        // IdeaBoard NeoPixel Center LED
        ctx.fillStyle = sumoDash > 0 ? '#ffffff' : nearEdge ? '#ef4444' : '#10b981';
        ctx.beginPath();
        ctx.arc(-pBr * 0.18, 0, pBr * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Sumobot USB Telemetry Badge inside Arena when active (clear of top header & Pausar/Menú buttons)
        if (active && (hwAssist.sonarDetected || hwAssist.irEvasion || tel.a)) {
          const badgeY = w < 640 ? 148 : 114;
          const badgeW = w < 640 ? 184 : 206;
          const badgeX = w - badgeW - 18;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          ctx.roundRect(badgeX, badgeY, badgeW, 34, 10);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 12px ui-monospace, monospace';
          const sonarStr = hwAssist.sonarDetected ? `${hwAssist.sonarDistCm.toFixed(0)}cm` : '--';
          const bootStr = tel.a ? 'BOOT!' : 'OK';
          ctx.fillText(`SONAR ${sonarStr} · ${bootStr}`, badgeX + 12, badgeY + 21);
        }

        if (narrowIdle) {
          ctx.restore();
        }
      }

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;

      // Active HUD overlay (Lives / Telemetry) placed cleanly below stage header
      if (active || ps === 'paused') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.beginPath();
        ctx.roundRect(18, 70, gameId === 'sumo' ? 255 : 200, 38, 10);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 13px ui-monospace, monospace';
        const hearts = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - Math.max(0, lives)));
        ctx.fillText(
          gameId === 'sumo'
            ? `${ps === 'demo' ? 'DEMO' : hearts}  PTS ${Math.floor(score)}  KO ${sumoKOs}`
            : `${ps === 'demo' ? 'DEMO' : hearts}   PTS ${Math.floor(score)}`,
          30,
          94,
        );
      }

      if (ps === 'playing' || ps === 'demo') {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    };

    const scheduleStep = () => {
      if (disposed || rafId !== 0) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(step);
    };

    kickLoopRef.current = scheduleStep;
    rafId = requestAnimationFrame(step);

    const onResize = () => {
      if (rafId === 0 && !disposed) {
        rafId = requestAnimationFrame(step);
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      kickLoopRef.current = null;
      window.removeEventListener('resize', onResize);
      if (idleTimerId !== null) window.clearTimeout(idleTimerId);
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, [gameId, resetKey, readControlInput, onScoreChange, onGameOver, onMatrixChange]);

  useEffect(() => {
    kickLoopRef.current?.();
  }, [playState]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="ideaplay-game-canvas"
      className="w-full h-full block"
    />
  );
};
