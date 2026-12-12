import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Crosshair,
  Gamepad2,
  Play,
  RotateCcw,
  Square,
  StepForward,
  Swords,
  Target,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { explainRobotBehavior } from '../core/pedagogy/learningHelpers';
import {
  describeMotorDriveState,
  DOJO_SPECS,
  type OpponentMode,
  type StartingMode,
  type SimulatorHardwareState,
} from '../core/simulator/sumobotEngine';
import {
  createInitialTournamentState,
  type ManualDriveInput,
  type SimControlMode,
  type SimPurposeMode,
  type TestBenchScenario,
  type TournamentMatchState,
} from '../core/simulator/tournamentMatch';
import { DOJO_MISSIONS } from '../core/simulator/dojoMissions';
import { getCopy } from '../core/workspace/presets';
import { HelpTip } from './HelpTip';

export type SimViewMode = 'dojo' | 'board' | 'explorer';

const EXPLORER_LED_IDS = Array.from({ length: 25 }, (_, i) => `path${34 + i * 2}`);

interface SkidMark {
  x: number;
  y: number;
  angle: number;
  alpha: number;
  width: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

function computeColorSwatch(rgb: [number, number, number]): string {
  const m = Math.max(rgb[0], rgb[1], rgb[2]) || 1;
  const c = rgb.map((v) => Math.round((Math.max(0, v) / m) * 255));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

interface SimulatorPanelProps {
  hardware: SimulatorHardwareState;
  simRunning: boolean;
  opponentMode: OpponentMode;
  startingMode: StartingMode;
  viewMode?: SimViewMode;
  onChangeViewMode?: (mode: SimViewMode) => void;
  tournament?: TournamentMatchState;
  simPurpose?: SimPurposeMode;
  onChangeSimPurpose?: (purpose: SimPurposeMode) => void;
  testScenario?: TestBenchScenario;
  onChangeTestScenario?: (scenario: TestBenchScenario) => void;
  simControlMode?: SimControlMode;
  manualInput?: ManualDriveInput;
  onChangeSimControlMode?: (mode: SimControlMode) => void;
  onManualControlChange?: (patch: Partial<ManualDriveInput>) => void;
  onResetTournament?: () => void;
  onSelectTournamentRound?: (round: 1 | 2 | 3) => void;
  activeDebugLine?: number | null;
  onStepSim?: () => void;
  completedMissions?: string[];
  onPrepareMission?: (missionId: string) => void;
  onStartSim: () => void;
  onStopSim: () => void;
  onResetSim: () => void;
  onChangeOpponentMode: (mode: OpponentMode) => void;
  onChangeStartingMode: (mode: StartingMode) => void;
  onBootPressChange: (pressed: boolean) => void;
  onExplorerButtonChange: (idx: 0 | 1 | 2, pressed: boolean) => void;
  onExplorerSensorChange: (key: 'temp' | 'humid' | 'light', val: number) => void;
  onAccelChange: (axis: 0 | 1 | 2, val: number) => void;
  onGyroChange: (axis: 0 | 1 | 2, val: number) => void;
  onSumoV2IrChange: (idx: 0 | 1 | 2 | 3, val: number) => void;
  onSumoV2ColorChange: (idx: 0 | 1 | 2, val: number) => void;
  onSumoV2DetectorChange: (val: number) => void;
  lang: LangCode;
}

const DEFAULT_TOURNAMENT = createInitialTournamentState();
const DEFAULT_MANUAL_INPUT: ManualDriveInput = { forward: 0, turn: 0, turbo: false };

export const SimulatorPanel: React.FC<SimulatorPanelProps> = ({
  hardware,
  simRunning,
  opponentMode,
  startingMode,
  viewMode: controlledViewMode,
  onChangeViewMode,
  tournament = DEFAULT_TOURNAMENT,
  simPurpose = 'battle',
  onChangeSimPurpose,
  testScenario = 'center',
  onChangeTestScenario,
  simControlMode = 'program',
  manualInput = DEFAULT_MANUAL_INPUT,
  onChangeSimControlMode,
  onManualControlChange,
  onResetTournament,
  onSelectTournamentRound,
  activeDebugLine = null,
  onStepSim,
  completedMissions = [],
  onPrepareMission,
  onStartSim,
  onStopSim,
  onResetSim,
  onChangeOpponentMode,
  onChangeStartingMode,
  onBootPressChange,
  onExplorerButtonChange,
  onExplorerSensorChange,
  onAccelChange,
  onGyroChange,
  onSumoV2IrChange,
  onSumoV2ColorChange,
  onSumoV2DetectorChange,
  lang,
}) => {
  const t = getCopy(lang);
  const [internalViewMode, setInternalViewMode] = useState<SimViewMode>('dojo');
  const viewMode = controlledViewMode ?? internalViewMode;
  const setViewMode = (mode: SimViewMode) => {
    setInternalViewMode(mode);
    onChangeViewMode?.(mode);
  };
  const [showSumoV2, setShowSumoV2] = useState(false);
  const [missionsExpanded, setMissionsExpanded] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const explorerObjRef = useRef<HTMLObjectElement | null>(null);
  const skidMarksRef = useRef<SkidMark[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const lastSimTimeRef = useRef<number>(Date.now());
  const prevCollisionRef = useRef<boolean>(false);

  const syncExplorerLeds = () => {
    const obj = explorerObjRef.current;
    if (!obj) return;
    let doc: Document | null = null;
    try {
      doc = obj.contentDocument;
    } catch {
      doc = null;
    }
    if (!doc) return;
    const brightness = Math.max(0.2, Math.min(1, hardware.explorer.matrixBrightness || 0.3));
    for (let i = 0; i < 25; i++) {
      const el = doc.getElementById(EXPLORER_LED_IDS[i]);
      if (!el) continue;
      if (hardware.explorer.matrix[i]) {
        el.style.fill = '#4488ff';
        el.style.fillOpacity = String(brightness);
        el.style.stroke = '#4488ff';
        el.style.strokeWidth = '3.32';
        el.style.strokeLinejoin = 'round';
      } else {
        el.style.fill = '#b3b3b3';
        el.style.fillOpacity = '1';
        el.style.stroke = 'none';
        el.style.strokeWidth = '';
      }
    }
  };

  useEffect(() => {
    if (viewMode === 'explorer') {
      syncExplorerLeds();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hardware.explorer.matrix, hardware.explorer.matrixBrightness, viewMode]);

  useEffect(() => {
    if (viewMode !== 'dojo') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 320;
    const targetW = Math.round(size * dpr);
    const targetH = Math.round(size * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastSimTimeRef.current) / 1000));
    lastSimTimeRef.current = now;

    const scale = size / DOJO_SPECS.matSizeCm;
    const cx = size / 2;
    const cy = size / 2;
    const toPx = (cm: number) => cm * scale;

    const rx = cx + toPx(hardware.robot.x);
    const ry = cy + toPx(hardware.robot.y);
    const rHeading = hardware.robot.heading;

    // Reset transient skid marks/sparks whenever hardware returns to a fresh pose
    if (hardware.trail.length <= 1 && !simRunning) {
      skidMarksRef.current = [];
      sparksRef.current = [];
    }

    // 1. Tire skid marks (Rubber tracks left on tournament mat)
    const isMoving = Math.abs(hardware.motor1) > 0.08 || Math.abs(hardware.motor2) > 0.08;
    if (isMoving && simRunning) {
      const cosH = Math.cos(rHeading);
      const sinH = Math.sin(rHeading);
      const wheelSpan = toPx(4.8);
      const wheelBack = -toPx(3.2);

      const lwX = rx + cosH * wheelBack - sinH * wheelSpan;
      const lwY = ry + sinH * wheelBack + cosH * wheelSpan;
      const rwX = rx + cosH * wheelBack + sinH * wheelSpan;
      const rwY = ry + sinH * wheelBack - cosH * wheelSpan;

      const skidAlpha = Math.min(0.35, (Math.abs(hardware.motor1) + Math.abs(hardware.motor2)) * 0.2);
      skidMarksRef.current.push({ x: lwX, y: lwY, angle: rHeading, alpha: skidAlpha, width: toPx(1.8) });
      skidMarksRef.current.push({ x: rwX, y: rwY, angle: rHeading, alpha: skidAlpha, width: toPx(1.8) });
    }

    skidMarksRef.current.forEach((m) => {
      m.alpha *= 0.988;
    });
    skidMarksRef.current = skidMarksRef.current.filter((m) => m.alpha > 0.02).slice(-60);

    // 2. Collision detection between player and opponent
    let isColliding = false;
    let colX = 0;
    let colY = 0;
    if (hardware.opponent.active) {
      const ox = cx + toPx(hardware.opponent.x);
      const oy = cy + toPx(hardware.opponent.y);
      const distPx = Math.hypot(rx - ox, ry - oy);
      const contactDistPx = toPx(DOJO_SPECS.robotRadiusCm + DOJO_SPECS.opponentRadiusCm);
      if (distPx <= contactDistPx + 4) {
        isColliding = true;
        colX = (rx + ox) / 2;
        colY = (ry + oy) / 2;

        const sparkCount = prevCollisionRef.current ? 3 : 8;
        for (let i = 0; i < sparkCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 30 + Math.random() * 90;
          sparksRef.current.push({
            x: colX,
            y: colY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: Math.random() > 0.35 ? '#fef08a' : '#f97316',
            size: 1.5 + Math.random() * 2,
            life: 1,
            maxLife: 0.18 + Math.random() * 0.22,
          });
        }
      }
    }
    prevCollisionRef.current = isColliding;

    sparksRef.current.forEach((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt / s.maxLife;
    });
    sparksRef.current = sparksRef.current.filter((s) => s.life > 0);

    // 3. Dark Arena Surrounding Floor
    ctx.fillStyle = '#080b12';
    ctx.fillRect(0, 0, size, size);

    // Floor Technical Grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    for (let g = -45; g <= 45; g += 15) {
      const p = cx + toPx(g);
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Safety zone dashed boundary
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(48), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Japanese Cardinal Marks (Higashi, Nishi, Kita, Minami)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('東 E', cx + toPx(47.2), cy);
    ctx.fillText('西 W', cx - toPx(47.2), cy);
    ctx.fillText('北 N', cx, cy - toPx(47.2));
    ctx.fillText('南 S', cx, cy + toPx(47.2));

    // 4. Elevated 3D Dohyo Platform (Raised Platform Shadow & Rim)
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, toPx(46.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wooden/Anodized Beveled Platform Rim
    const rimGrad = ctx.createRadialGradient(cx, cy, toPx(44.8), cx, cy, toPx(46.2));
    rimGrad.addColorStop(0, '#475569');
    rimGrad.addColorStop(0.5, '#1e293b');
    rimGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(46.2), 0, Math.PI * 2);
    ctx.fill();

    // 5. Official 5cm Tawashi White Border Ring (40cm to 45cm)
    const tawashiGrad = ctx.createRadialGradient(cx, cy, toPx(40), cx, cy, toPx(45));
    tawashiGrad.addColorStop(0, '#f1f5f9');
    tawashiGrad.addColorStop(0.85, '#ffffff');
    tawashiGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = tawashiGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(DOJO_SPECS.outerRadiusCm), 0, Math.PI * 2);
    ctx.fill();

    // 6. Inner Combat Arena (Black Matte Rubber Surface - radius 40cm)
    const matGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, toPx(DOJO_SPECS.innerRadiusCm));
    matGrad.addColorStop(0, '#1a2234');
    matGrad.addColorStop(0.65, '#111827');
    matGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = matGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(DOJO_SPECS.innerRadiusCm), 0, Math.PI * 2);
    ctx.fill();

    // Inner Tawashi boundary crisp edge
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(DOJO_SPECS.innerRadiusCm), 0, Math.PI * 2);
    ctx.stroke();

    // Concentric lathe micro-texture on rubber
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.lineWidth = 1;
    [10, 20, 30, 38].forEach((rCm) => {
      ctx.beginPath();
      ctx.arc(cx, cy, toPx(rCm), 0, Math.PI * 2);
      ctx.stroke();
    });

    // Center crosshair
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx + 5, cy);
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx, cy + 5);
    ctx.stroke();

    // 7. Rubber Skid Marks Layer
    skidMarksRef.current.forEach((m) => {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = `rgba(0, 0, 0, ${m.alpha})`;
      ctx.fillRect(-toPx(1.2), -m.width / 2, toPx(2.4), m.width);
      ctx.restore();
    });

    // 8. Official 20cm Shikiri-sen Starting Lines (10cm apart, 20cm long)
    const shikiriY1 = cy - toPx(10);
    const shikiriY2 = cy + toPx(10);
    const shikiriW = toPx(1.8);

    // Left Shikiri line (Player side)
    ctx.save();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = shikiriW;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - toPx(5), shikiriY1);
    ctx.lineTo(cx - toPx(5), shikiriY2);
    ctx.stroke();

    // Specular highlight on tape
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
    ctx.lineWidth = shikiriW * 0.35;
    ctx.beginPath();
    ctx.moveTo(cx - toPx(5) - 0.4, shikiriY1 + 2);
    ctx.lineTo(cx - toPx(5) - 0.4, shikiriY2 - 2);
    ctx.stroke();

    // Right Shikiri line (Opponent side)
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = shikiriW;
    ctx.beginPath();
    ctx.moveTo(cx + toPx(5), shikiriY1);
    ctx.lineTo(cx + toPx(5), shikiriY2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 215, 170, 0.45)';
    ctx.lineWidth = shikiriW * 0.35;
    ctx.beginPath();
    ctx.moveTo(cx + toPx(5) - 0.4, shikiriY1 + 2);
    ctx.lineTo(cx + toPx(5) - 0.4, shikiriY2 - 2);
    ctx.stroke();
    ctx.restore();

    // 9. Robot Trajectory Trail
    if (hardware.trail.length > 1) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      hardware.trail.forEach((pt, idx) => {
        const px = cx + toPx(pt.x);
        const py = cy + toPx(pt.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // 10. Opponent Sumobot ("RIVAL #02")
    if (hardware.opponent.active) {
      const ox = cx + toPx(hardware.opponent.x);
      const oy = cy + toPx(hardware.opponent.y);
      const oHeading = hardware.opponent.heading;
      const ow = toPx(13.5);
      const oh = toPx(12);

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(oHeading);

      // Opponent Drop Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.roundRect(-ow / 2 + 2, -oh / 2 + 3, ow, oh, 3);
      ctx.fill();

      // Rival Wheels (Black Silicone with Red Hubs)
      const wheelW = toPx(6.5);
      const wheelH = toPx(2.8);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-wheelW / 2, -oh / 2 - wheelH + 1, wheelW, wheelH, 1.5);
      ctx.roundRect(-wheelW / 2, oh / 2 - 1, wheelW, wheelH, 1.5);
      ctx.fill();
      ctx.stroke();

      // Red Hub nuts on rival wheels
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -oh / 2 - wheelH / 2 + 0.5, 1.5, 0, Math.PI * 2);
      ctx.arc(0, oh / 2 + wheelH / 2 - 0.5, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Rival Heavy Front Blade (Titanium Wedge with Hazard Stripes)
      const bladeW = toPx(3.8);
      const bladeGrad = ctx.createLinearGradient(ow / 2, 0, ow / 2 + bladeW, 0);
      bladeGrad.addColorStop(0, '#475569');
      bladeGrad.addColorStop(0.5, '#94a3b8');
      bladeGrad.addColorStop(1, '#334155');
      ctx.fillStyle = bladeGrad;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ow / 2, -oh * 0.46);
      ctx.lineTo(ow / 2 + bladeW, -oh * 0.28);
      ctx.lineTo(ow / 2 + bladeW, oh * 0.28);
      ctx.lineTo(ow / 2, oh * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Scraper leading edge
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ow / 2 + bladeW, -oh * 0.28);
      ctx.lineTo(ow / 2 + bladeW, oh * 0.28);
      ctx.stroke();

      // Rival Chassis Body
      const rChassisGrad = ctx.createLinearGradient(-ow / 2, 0, ow / 2, 0);
      rChassisGrad.addColorStop(0, hardware.opponentOutOfRing ? '#450a0a' : '#1e1b4b');
      rChassisGrad.addColorStop(1, hardware.opponentOutOfRing ? '#7f1d1d' : '#881337');
      ctx.fillStyle = rChassisGrad;
      ctx.strokeStyle = hardware.opponentOutOfRing ? '#ef4444' : '#f43f5e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-ow / 2, -oh / 2, ow, oh, 3);
      ctx.fill();
      ctx.stroke();

      // Rival Identification Stencil
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(simPurpose === 'test' ? 'OBJETO' : 'RIVAL 02', 0, 0);

      // Rival Front Optical Sensor Eyes
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(ow / 2 - 2, -oh * 0.25, 2, 0, Math.PI * 2);
      ctx.arc(ow / 2 - 2, oh * 0.25, 2, 0, Math.PI * 2);
      ctx.fill();

      if (hardware.opponentOutOfRing) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, ow * 0.7, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 11. Player Sumobot
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rHeading);

    // Ultrasonic Sonar Radar Cone & Dynamic Wavefront Arcs
    const coneRangeCm =
      hardware.ultrasonicCm > 0 ? Math.min(48, hardware.ultrasonicCm + 7) : 42;
    const coneRangePx = toPx(coneRangeCm);
    const halfAngle = 0.32;

    const sonarGrad = ctx.createRadialGradient(toPx(6), 0, 0, toPx(6), 0, coneRangePx);
    if (hardware.ultrasonicCm > 0) {
      sonarGrad.addColorStop(0, 'rgba(239, 68, 68, 0.28)');
      sonarGrad.addColorStop(0.7, 'rgba(239, 68, 68, 0.14)');
      sonarGrad.addColorStop(1, 'rgba(239, 68, 68, 0.01)');
    } else {
      sonarGrad.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
      sonarGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.08)');
      sonarGrad.addColorStop(1, 'rgba(56, 189, 248, 0.01)');
    }
    ctx.fillStyle = sonarGrad;
    ctx.beginPath();
    ctx.moveTo(toPx(6), 0);
    ctx.arc(0, 0, coneRangePx, -halfAngle, halfAngle);
    ctx.closePath();
    ctx.fill();

    // Dynamic Expanding Acoustic Wavefront Arcs (Sonar Pulse)
    const wavePhase = (now / 280) % 1;
    ctx.strokeStyle =
      hardware.ultrasonicCm > 0 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1.2;
    for (let w = 0; w < 3; w++) {
      const wRadius = toPx(6) + ((wavePhase + w / 3) % 1) * (coneRangePx - toPx(6));
      ctx.beginPath();
      ctx.arc(0, 0, wRadius, -halfAngle * 0.85, halfAngle * 0.85);
      ctx.stroke();
    }

    const rw = toPx(13.8);
    const rh = toPx(11.8);

    // Chassis Drop Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.roundRect(-rw / 2 + 2, -rh / 2 + 3, rw, rh, 3);
    ctx.fill();

    // High-Traction Orange Silicone Racing Tires
    const tireW = toPx(6.6);
    const tireH = toPx(2.9);
    const tireYTop = -rh / 2 - tireH + 1.2;
    const tireYBottom = rh / 2 - 1.2;

    const tireGrad = ctx.createLinearGradient(0, tireYTop, 0, tireYTop + tireH);
    tireGrad.addColorStop(0, '#ea580c');
    tireGrad.addColorStop(0.5, '#f97316');
    tireGrad.addColorStop(1, '#c2410c');

    ctx.fillStyle = tireGrad;
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-tireW / 2, tireYTop, tireW, tireH, 1.5);
    ctx.roundRect(-tireW / 2, tireYBottom, tireW, tireH, 1.5);
    ctx.fill();
    ctx.stroke();

    // Tire tread grip lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 1;
    for (let tr = -tireW * 0.35; tr <= tireW * 0.35; tr += toPx(1.3)) {
      ctx.beginPath();
      ctx.moveTo(tr, tireYTop);
      ctx.lineTo(tr, tireYTop + tireH);
      ctx.moveTo(tr, tireYBottom);
      ctx.lineTo(tr, tireYBottom + tireH);
      ctx.stroke();
    }

    // Turned Aluminum Wheel Rim Center & Hub Bolt
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(-tireW * 0.3, tireYTop + tireH * 0.25, tireW * 0.6, tireH * 0.5, 1);
    ctx.roundRect(-tireW * 0.3, tireYBottom + tireH * 0.25, tireW * 0.6, tireH * 0.5, 1);
    ctx.fill();
    ctx.stroke();

    // Hex Center Locknuts
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, tireYTop + tireH / 2, 1.2, 0, Math.PI * 2);
    ctx.arc(0, tireYBottom + tireH / 2, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Front Stainless Steel Attack Wedge / Blade (La Pala)
    const bladeExt = toPx(4);
    const bladeGrad = ctx.createLinearGradient(rw / 2, 0, rw / 2 + bladeExt, 0);
    bladeGrad.addColorStop(0, '#64748b');
    bladeGrad.addColorStop(0.3, '#cbd5e1');
    bladeGrad.addColorStop(0.7, '#f8fafc');
    bladeGrad.addColorStop(1, '#94a3b8');

    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rw / 2, -rh * 0.48);
    ctx.lineTo(rw / 2 + bladeExt, -rh * 0.32);
    ctx.lineTo(rw / 2 + bladeExt, rh * 0.32);
    ctx.lineTo(rw / 2, rh * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Razor scraper leading edge highlight
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rw / 2 + bladeExt, -rh * 0.32);
    ctx.lineTo(rw / 2 + bladeExt, rh * 0.32);
    ctx.stroke();

    // Countersunk mounting hex bolts for the blade
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(rw / 2 + toPx(1.2), -rh * 0.22, 1.6, 0, Math.PI * 2);
    ctx.arc(rw / 2 + toPx(1.2), rh * 0.22, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Carbon-Fiber / Anodized Chassis Plate
    const chassisGrad = ctx.createLinearGradient(-rw / 2, 0, rw / 2, 0);
    chassisGrad.addColorStop(0, hardware.outOfRing ? '#7f1d1d' : '#0b1120');
    chassisGrad.addColorStop(0.5, hardware.outOfRing ? '#991b1b' : '#1e293b');
    chassisGrad.addColorStop(1, hardware.outOfRing ? '#7f1d1d' : '#0f172a');

    ctx.fillStyle = chassisGrad;
    ctx.strokeStyle = hardware.outOfRing ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-rw / 2, -rh / 2, rw, rh, 3.5);
    ctx.fill();
    ctx.stroke();

    // Subtle Carbon Weave pattern
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-rw * 0.38, -rh * 0.38, rw * 0.76, rh * 0.76);

    // Dual HC-SR04 Ultrasonic Sonar Cylindrical Eyes
    const eyeRadius = 3.2;
    const eyeX = rw / 2 - 2;
    const eyeYOffset = rh * 0.25;

    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(eyeX, -eyeYOffset, eyeRadius, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeYOffset, eyeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Transducer acoustic mesh grill
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(eyeX, -eyeYOffset, eyeRadius - 1, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeYOffset, eyeRadius - 1, 0, Math.PI * 2);
    ctx.fill();

    // Specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(eyeX - 1, -eyeYOffset - 1, 0.8, 0, Math.PI * 2);
    ctx.arc(eyeX - 1, eyeYOffset - 1, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // IdeaBoard ESP32 Core module
    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(-rw * 0.22, -rh * 0.3, rw * 0.44, rh * 0.6, 2);
    ctx.fill();
    ctx.stroke();

    // Active NeoPixel RGB LED with dynamic chassis reflection glow
    const [pr, pg, pb] = hardware.pixel;
    const hasColor = pr + pg + pb > 0;
    const pColor = hasColor ? `rgb(${pr}, ${pg}, ${pb})` : '#38bdf8';

    ctx.save();
    ctx.shadowColor = pColor;
    ctx.shadowBlur = hasColor ? 12 : 6;
    ctx.fillStyle = pColor;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore(); // Exit Player Robot space

    // 12. Target Crosshair / Lock-On Reticle on Opponent
    if (hardware.opponent.active && hardware.ultrasonicCm > 0) {
      const ox = cx + toPx(hardware.opponent.x);
      const oy = cy + toPx(hardware.opponent.y);
      const reticleR = toPx(DOJO_SPECS.opponentRadiusCm) + 5;
      const rot = (now / 400) % (Math.PI * 2);

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(rot);

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.6;
      const bLen = 0.4;
      [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].forEach((ang) => {
        ctx.beginPath();
        ctx.arc(0, 0, reticleR, ang - bLen, ang + bLen);
        ctx.stroke();
      });

      ctx.beginPath();
      ctx.moveTo(-reticleR * 0.5, 0);
      ctx.lineTo(reticleR * 0.5, 0);
      ctx.moveTo(0, -reticleR * 0.5);
      ctx.lineTo(0, reticleR * 0.5);
      ctx.stroke();

      ctx.restore();
    }

    // 13. 4 Optical IR Ground Sensors (Line Detectors)
    hardware.irSensors.forEach((s) => {
      const sx = cx + toPx(s.x);
      const sy = cy + toPx(s.y);

      ctx.save();
      if (s.onWhite) {
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.shadowColor = '#10b981';
        ctx.shadowBlur = 6;
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(sx, sy, s.onWhite ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.stroke();
    });

    // 14. Dynamic Collision Sparks & Shockwaves
    if (isColliding) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(colX, colY, 8 + Math.sin(now / 50) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    sparksRef.current.forEach((sp) => {
      ctx.save();
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = sp.size * sp.life;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - sp.vx * 0.03, sp.y - sp.vy * 0.03);
      ctx.stroke();
      ctx.restore();
    });

    // 15. Official Referee Decision Banner Overlay (Battle Mode only)
    if (
      simPurpose === 'battle' &&
      (tournament.matchWinner !== null ||
        tournament.activeRoundOutcome !== null ||
        hardware.opponentOutOfRing ||
        hardware.outOfRing ||
        hardware.elapsedSeconds >= 90)
    ) {
      ctx.save();
      const bW = size * 0.86;
      const bH = 48;
      const bX = cx - bW / 2;
      const bY = cy - bH / 2;

      let bannerBg = 'rgba(15, 23, 42, 0.92)';
      let bannerBorder = '#38bdf8';
      let title = '';
      let sub = '';

      if (tournament.matchWinner === 'player') {
        bannerBg = 'rgba(6, 78, 59, 0.95)';
        bannerBorder = '#fbbf24';
        title =
          lang === 'es'
            ? `🏆 CAMPEÓN DEL TORNEO (${tournament.playerScore}-${tournament.rivalScore})`
            : `🏆 TOURNAMENT CHAMPION (${tournament.playerScore}-${tournament.rivalScore})`;
        sub =
          lang === 'es'
            ? 'Nihon-senbo al mejor de 3 completado'
            : 'Best-of-3 Nihon-senbo match won';
      } else if (tournament.matchWinner === 'rival') {
        bannerBg = 'rgba(127, 29, 29, 0.95)';
        bannerBorder = '#ef4444';
        title =
          lang === 'es'
            ? `💥 DERROTA EN TORNEO (${tournament.playerScore}-${tournament.rivalScore})`
            : `💥 TOURNAMENT DEFEAT (${tournament.playerScore}-${tournament.rivalScore})`;
        sub =
          lang === 'es'
            ? 'El rival ganó el mejor de 3'
            : 'Rival won the Best-of-3 series';
      } else if (tournament.matchWinner === 'draw') {
        bannerBg = 'rgba(30, 41, 59, 0.95)';
        bannerBorder = '#94a3b8';
        title =
          lang === 'es'
            ? `🤝 EMPATE FINAL (${tournament.playerScore}-${tournament.rivalScore})`
            : `🤝 FINAL DRAW (${tournament.playerScore}-${tournament.rivalScore})`;
        sub =
          lang === 'es'
            ? 'Serie igualada tras 3 rondas'
            : 'Series tied after 3 rounds';
      } else if (tournament.activeRoundOutcome === 'player_ippon' || hardware.opponentOutOfRing) {
        bannerBg = 'rgba(6, 78, 59, 0.92)';
        bannerBorder = '#10b981';
        title =
          lang === 'es'
            ? `🥋 ¡IPPON! - RONDA ${tournament.roundNumber}`
            : `🥋 IPPON! - ROUND ${tournament.roundNumber}`;
        sub =
          lang === 'es'
            ? 'Rival expulsado — siguiente ronda...'
            : 'Rival pushed out — next round...';
      } else if (tournament.activeRoundOutcome === 'rival_ippon' || hardware.outOfRing) {
        bannerBg = 'rgba(127, 29, 29, 0.92)';
        bannerBorder = '#ef4444';
        title =
          lang === 'es'
            ? `⚠️ ¡FUWA! - RONDA ${tournament.roundNumber}`
            : `⚠️ FUWA! - ROUND ${tournament.roundNumber}`;
        sub =
          lang === 'es'
            ? 'Robot salió del dohyo — siguiente ronda...'
            : 'Robot left the ring — next round...';
      } else {
        bannerBg = 'rgba(30, 41, 59, 0.92)';
        bannerBorder = '#94a3b8';
        title = lang === 'es' ? '⏱ ¡HIKIWAKE! - EMPATE' : '⏱ HIKIWAKE! - DRAW';
        sub =
          lang === 'es'
            ? 'Tiempo límite de 1m 30s agotado'
            : '1m 30s match time limit reached';
      }

      ctx.fillStyle = bannerBg;
      ctx.strokeStyle = bannerBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bX, bY, bW, bH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, cx, bY + 17);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '10px sans-serif';
      ctx.fillText(sub, cx, bY + 33);

      ctx.restore();
    }
  }, [hardware, viewMode, simRunning, lang, tournament, simPurpose]);

  const [r, g, b] = hardware.pixel;
  const pixelColor = `rgb(${r}, ${g}, ${b})`;
  const [v2r, v2g, v2b] = hardware.sumov2.led;

  return (
    <div className="flex flex-col h-full min-h-0 p-3 gap-3 overflow-y-auto">
      {/* Play / Stop / Reset bar */}
      <div className="flex items-center gap-2">
        {!simRunning ? (
          <button
            type="button"
            onClick={onStartSim}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{t.runSim}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStopSim}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
          >
            <Square className="w-3.5 h-3.5" />
            <span>{t.stopSim}</span>
          </button>
        )}

        {onStepSim && (
          <button
            type="button"
            data-testid="sim-step-btn"
            onClick={onStepSim}
            title={
              lang === 'es'
                ? 'Ejecutar 1 instrucción paso a paso y resaltar línea/bloque'
                : 'Execute 1 statement step-by-step and highlight line/block'
            }
            className={`px-2.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
              activeDebugLine !== null && !simRunning
                ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <StepForward className="w-3.5 h-3.5" />
            <span>
              {activeDebugLine !== null && !simRunning
                ? `L${activeDebugLine}`
                : lang === 'es'
                  ? 'Paso'
                  : 'Step'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onResetSim}
          title={t.resetDojo}
          aria-label={t.resetDojo}
          className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3-Tab Segmented Switch: Dojo Sumobot | IdeaBoard | IdeaSense */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
        {(['dojo', 'board', 'explorer'] as SimViewMode[]).map((mode) => {
          const label =
            mode === 'dojo'
              ? t.viewDojo
              : mode === 'board'
                ? t.viewBoard
                : t.viewExplorer;
          const active = viewMode === mode;
          return (
            <button
              key={mode}
              type="button"
              data-testid={`sim-tab-${mode}`}
              onClick={() => setViewMode(mode)}
              className={`py-1.5 px-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                active
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Stage */}
      {viewMode === 'dojo' && (
        <div className="flex flex-col items-center gap-2">
          {/* Purpose Mode Toggle: Estrategia de batalla | Motores / Prueba libre */}
          {onChangeSimPurpose && (
            <div className="w-full space-y-1">
              <div
                data-testid="sim-purpose-toggle"
                role="group"
                aria-label={lang === 'es' ? 'Objetivo de la simulación' : 'Simulation purpose'}
                className="w-full grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70"
              >
                <button
                  type="button"
                  data-testid="sim-purpose-battle"
                  aria-pressed={simPurpose === 'battle'}
                  title={
                    lang === 'es'
                      ? 'Probar estrategia de combate 1v1 con reglas de torneo Nihon-senbo'
                      : 'Test 1v1 combat strategy with Nihon-senbo tournament rules'
                  }
                  onClick={() => onChangeSimPurpose('battle')}
                  className={`py-1 px-1.5 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    simPurpose === 'battle'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'es' ? 'Batalla' : 'Battle'}</span>
                </button>
                <button
                  type="button"
                  data-testid="sim-purpose-test"
                  aria-pressed={simPurpose === 'test'}
                  title={
                    lang === 'es'
                      ? 'Probar código de motores, giros, luces o sensores sin rival ni reglas de torneo'
                      : 'Test motors, turns, lights, or sensors freely without rival or match stops'
                  }
                  onClick={() => onChangeSimPurpose('test')}
                  className={`py-1 px-1.5 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    simPurpose === 'test'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'es' ? 'Motores / Libre' : 'Motors / Free'}</span>
                </button>
              </div>
              <div className="px-1 text-[10px] text-center text-slate-500 dark:text-slate-400">
                {simPurpose === 'battle'
                  ? lang === 'es'
                    ? 'Modo torneo 1v1 · Rondas e Ippon activos'
                    : '1v1 Tournament mode · Rounds & Ippon active'
                  : lang === 'es'
                    ? 'Prueba libre · Motores, sensores y código sin torneo'
                    : 'Free test · Motors, sensors & code without tournament'}
              </div>
            </div>
          )}

          {/* Control Mode Toggle: Código | Manual */}
          {onChangeSimControlMode && (
            <div
              role="group"
              aria-label={lang === 'es' ? 'Modo de control del Sumobot' : 'Sumobot control mode'}
              className="w-full grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60"
            >
              <button
                type="button"
                data-testid="sim-mode-program"
                onClick={() => onChangeSimControlMode('program')}
                className={`py-1 px-2 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  simControlMode === 'program'
                    ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Tu Código' : 'Your Code'}</span>
              </button>
              <button
                type="button"
                data-testid="sim-mode-manual"
                onClick={() => onChangeSimControlMode('manual')}
                className={`py-1 px-2 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  simControlMode === 'manual'
                    ? 'bg-white text-amber-600 shadow-xs dark:bg-slate-900 dark:text-amber-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Manual (Teclado)' : 'Manual Drive'}</span>
              </button>
            </div>
          )}

          {/* Test Bench Scenario Selector (Test Mode only) */}
          {simPurpose === 'test' && onChangeTestScenario && (
            <div className="w-full flex items-center justify-between gap-2 text-xs px-2 py-1.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/60">
              <label
                htmlFor="test-scenario-select"
                className="text-emerald-900 dark:text-emerald-200 font-semibold text-[11px] whitespace-nowrap"
              >
                {lang === 'es' ? 'Escenario' : 'Scenario'}
              </label>
              <select
                id="test-scenario-select"
                data-testid="test-scenario-select"
                value={testScenario}
                onChange={(e) => onChangeTestScenario(e.target.value as TestBenchScenario)}
                className="px-2 py-1 rounded-md border border-emerald-200 bg-white text-slate-800 text-[11px] dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100 max-w-[175px]"
              >
                <option value="center">
                  {lang === 'es' ? 'Centro libre (Motores)' : 'Free center (Motors)'}
                </option>
                <option value="sonar_target">
                  {lang === 'es' ? 'Objeto 20 cm (Sonar)' : '20 cm Target (Sonar)'}
                </option>
                <option value="white_line">
                  {lang === 'es' ? 'Borde blanco (IR)' : 'White border (IR)'}
                </option>
              </select>
            </div>
          )}

          {/* Official Best-of-3 Nihon-senbo Scoreboard & Countdown (Battle Mode only) */}
          {simPurpose === 'battle' && (
            <div
              data-testid="tournament-scoreboard"
              className="w-full bg-slate-900 border border-slate-800 text-slate-100 px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-xs font-mono shadow-md"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 text-sky-400 font-bold text-[10px] bg-sky-950/80 px-1.5 py-0.5 rounded border border-sky-800/60 whitespace-nowrap">
                  <span>{`R${tournament.roundNumber}/3`}</span>
                </span>
                <div className="flex items-center gap-1 text-[11px] font-extrabold whitespace-nowrap">
                  <span className="text-sky-300">{lang === 'es' ? 'Tú' : 'You'}</span>
                  <span data-testid="score-player" className="text-white tabular-nums">
                    {tournament.playerScore}
                  </span>
                  <span className="text-slate-500">-</span>
                  <span data-testid="score-rival" className="text-white tabular-nums">
                    {tournament.rivalScore}
                  </span>
                  <span className="text-rose-400">{lang === 'es' ? 'Rival' : 'CPU'}</span>
                </div>
              </div>

              <div className="flex items-center font-extrabold text-emerald-400 whitespace-nowrap shrink-0">
                <span className="tabular-nums tracking-wide">
                  ⏱ {String(Math.floor(Math.max(0, 90 - hardware.elapsedSeconds) / 60)).padStart(2, '0')}:
                  {String(Math.floor(Math.max(0, 90 - hardware.elapsedSeconds) % 60)).padStart(2, '0')}.
                  {String(Math.floor((Math.max(0, 90 - hardware.elapsedSeconds) % 1) * 10))}
                </span>
              </div>
            </div>
          )}

          {/* Interactive Round Selector (Battle Mode only) */}
          {simPurpose === 'battle' && onSelectTournamentRound && (
            <div className="w-full flex flex-col gap-1">
              <div
                data-testid="round-selector"
                role="group"
                aria-label={lang === 'es' ? 'Elegir ronda' : 'Select round'}
                className="w-full grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                {([1, 2, 3] as const).map((r) => {
                  const isActive = tournament.roundNumber === r;
                  const res = tournament.roundOutcomes?.[r - 1] ?? null;
                  const roundPoseHint =
                    r === 1
                      ? lang === 'es'
                        ? 'Frente a frente (borde trasero)'
                        : 'Head-On (rear near border)'
                      : r === 2
                        ? lang === 'es'
                          ? 'Lado a lado (direcciones opuestas)'
                          : 'Side-by-Side (opposite headings)'
                        : lang === 'es'
                          ? 'Espalda con espalda'
                          : 'Back-to-Back';
                  return (
                    <button
                      key={r}
                      type="button"
                      data-testid={`round-btn-${r}`}
                      aria-pressed={isActive}
                      title={`${lang === 'es' ? `Ronda ${r}` : `Round ${r}`}: ${roundPoseHint}`}
                      onClick={() => onSelectTournamentRound(r)}
                      className={`flex items-center justify-center gap-1.5 py-1 px-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm border border-slate-200 dark:bg-slate-800 dark:text-white dark:border-slate-700'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full border shrink-0 ${
                          res === 'player_ippon'
                            ? 'bg-emerald-400 border-emerald-500 shadow-[0_0_5px_rgba(52,211,153,0.65)]'
                            : res === 'rival_ippon'
                              ? 'bg-rose-500 border-rose-600'
                              : res === 'draw'
                                ? 'bg-amber-400 border-amber-500'
                                : isActive
                                  ? 'bg-sky-500 border-sky-400'
                                  : 'bg-slate-300 border-slate-400 dark:bg-slate-700 dark:border-slate-600'
                        }`}
                      />
                      <span>{lang === 'es' ? `Ronda ${r}` : `Round ${r}`}</span>
                    </button>
                  );
                })}
              </div>
              <div
                data-testid="round-start-pose-label"
                className="w-full px-2 py-0.5 text-[10px] text-center font-medium text-slate-500 dark:text-slate-400 truncate"
              >
                {startingMode === 0
                  ? lang === 'es'
                    ? 'Salida: Frente a frente (borde trasero)'
                    : 'Start: Head-On (near white border)'
                  : startingMode === 1
                    ? lang === 'es'
                      ? 'Salida: Lado a lado (direcciones opuestas)'
                      : 'Start: Side-by-Side (opposite directions)'
                    : lang === 'es'
                      ? 'Salida: Espalda con espalda'
                      : 'Start: Back-to-Back'}
              </div>
            </div>
          )}

          {/* Match Finished Action Bar (Battle Mode only) */}
          {simPurpose === 'battle' && tournament.matchWinner !== null && onResetTournament && (
            <div
              data-testid="tournament-winner-bar"
              className={`w-full px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                tournament.matchWinner === 'player'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100'
                  : tournament.matchWinner === 'rival'
                    ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-100'
                    : 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              <span className="font-bold inline-flex items-center gap-1.5 truncate">
                <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {tournament.matchWinner === 'player'
                  ? lang === 'es'
                    ? `¡Ganaste (${tournament.playerScore}-${tournament.rivalScore})!`
                    : `You Won (${tournament.playerScore}-${tournament.rivalScore})!`
                  : tournament.matchWinner === 'rival'
                    ? lang === 'es'
                      ? `Rival ganó (${tournament.playerScore}-${tournament.rivalScore})`
                      : `Rival Won (${tournament.playerScore}-${tournament.rivalScore})`
                    : lang === 'es'
                      ? `Empate (${tournament.playerScore}-${tournament.rivalScore})`
                      : `Draw (${tournament.playerScore}-${tournament.rivalScore})`}
              </span>
              <button
                type="button"
                data-testid="new-tournament-btn"
                onClick={onResetTournament}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[11px] font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                {lang === 'es' ? 'Nuevo Torneo' : 'New Match'}
              </button>
            </div>
          )}

          {/* Real-time HC-SR04 Ultrasonic Sonar Lock Badge */}
          <div className="w-full flex items-center justify-between px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
            <div className="flex items-center gap-1.5">
              <Crosshair
                className={`w-3.5 h-3.5 ${
                  hardware.ultrasonicCm > 0
                    ? 'text-rose-500 animate-pulse'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {hardware.ultrasonicCm > 0
                  ? simPurpose === 'test'
                    ? lang === 'es'
                      ? `Objeto detectado a ${hardware.ultrasonicCm.toFixed(1)} cm`
                      : `Object detected at ${hardware.ultrasonicCm.toFixed(1)} cm`
                    : lang === 'es'
                      ? `¡Rival fijado! a ${hardware.ultrasonicCm.toFixed(1)} cm`
                      : `Target Locked! at ${hardware.ultrasonicCm.toFixed(1)} cm`
                  : simPurpose === 'test'
                    ? lang === 'es'
                      ? 'HC-SR04: sin obstáculo al frente'
                      : 'HC-SR04: path clear ahead'
                    : lang === 'es'
                      ? 'Radar HC-SR04 escaneando (45 cm)...'
                      : 'HC-SR04 Radar scanning (45 cm)...'}
              </span>
            </div>
            {hardware.ultrasonicCm > 0 && (
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 uppercase tracking-wider">
                LOCK
              </span>
            )}
          </div>

          {/* Elevated 3D Tournament Dojo Canvas */}
          <div className="relative group">
            <canvas
              ref={canvasRef}
              data-testid="sumobot-dojo-canvas"
              className="w-[280px] h-[280px] sm:w-[320px] sm:h-[320px] max-w-full rounded-2xl border border-slate-300 dark:border-slate-700/80 shadow-lg bg-[#080b12]"
            />
          </div>

          {/* Tactile Manual Drive D-Pad (shown in Manual Drive mode) */}
          {simControlMode === 'manual' && onManualControlChange && (
            <div
              data-testid="manual-dpad-panel"
              className="w-full rounded-xl border border-amber-200/80 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/25 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                  {lang === 'es' ? 'Control Manual' : 'Manual Controls'}
                </span>
                <span className="text-[10px] font-mono text-amber-700/90 dark:text-amber-300/80">
                  WASD / Flechas + Shift
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="grid grid-cols-3 gap-1 w-32 select-none">
                  <div />
                  <button
                    type="button"
                    data-testid="dpad-forward"
                    aria-label={lang === 'es' ? 'Avanzar (W)' : 'Forward (W)'}
                    onPointerDown={() => onManualControlChange({ forward: 1 })}
                    onPointerUp={() => onManualControlChange({ forward: 0 })}
                    onPointerLeave={() => onManualControlChange({ forward: 0 })}
                    onPointerCancel={() => onManualControlChange({ forward: 0 })}
                    className={`h-8 rounded-lg border flex items-center justify-center transition-colors touch-none ${
                      manualInput.forward > 0
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    data-testid="dpad-left"
                    aria-label={lang === 'es' ? 'Girar izquierda (A)' : 'Turn left (A)'}
                    onPointerDown={() => onManualControlChange({ turn: -1 })}
                    onPointerUp={() => onManualControlChange({ turn: 0 })}
                    onPointerLeave={() => onManualControlChange({ turn: 0 })}
                    onPointerCancel={() => onManualControlChange({ turn: 0 })}
                    className={`h-8 rounded-lg border flex items-center justify-center transition-colors touch-none ${
                      manualInput.turn < 0
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-testid="dpad-back"
                    aria-label={lang === 'es' ? 'Retroceder (S)' : 'Reverse (S)'}
                    onPointerDown={() => onManualControlChange({ forward: -1 })}
                    onPointerUp={() => onManualControlChange({ forward: 0 })}
                    onPointerLeave={() => onManualControlChange({ forward: 0 })}
                    onPointerCancel={() => onManualControlChange({ forward: 0 })}
                    className={`h-8 rounded-lg border flex items-center justify-center transition-colors touch-none ${
                      manualInput.forward < 0
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-testid="dpad-right"
                    aria-label={lang === 'es' ? 'Girar derecha (D)' : 'Turn right (D)'}
                    onPointerDown={() => onManualControlChange({ turn: 1 })}
                    onPointerUp={() => onManualControlChange({ turn: 0 })}
                    onPointerLeave={() => onManualControlChange({ turn: 0 })}
                    onPointerCancel={() => onManualControlChange({ turn: 0 })}
                    className={`h-8 rounded-lg border flex items-center justify-center transition-colors touch-none ${
                      manualInput.turn > 0
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="dpad-turbo"
                  aria-pressed={manualInput.turbo}
                  onPointerDown={() => onManualControlChange({ turbo: true })}
                  onPointerUp={() => onManualControlChange({ turbo: false })}
                  onPointerLeave={() => onManualControlChange({ turbo: false })}
                  onPointerCancel={() => onManualControlChange({ turbo: false })}
                  className={`flex-1 h-[68px] rounded-xl border font-bold text-xs flex flex-col items-center justify-center gap-1 transition-colors select-none touch-none ${
                    manualInput.turbo
                      ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>{lang === 'es' ? 'TURBO 100%' : 'TURBO 100%'}</span>
                </button>
              </div>
            </div>
          )}

          {/* 4 Optical Floor IR Sensors Live Indicators */}
          <div className="w-full grid grid-cols-4 gap-1">
            {hardware.irSensors.map((s) => (
              <div
                key={s.pin}
                className={`px-1.5 py-1 rounded-md border text-center transition-all ${
                  s.onWhite
                    ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.25)]'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                <div className="text-[9px] font-mono font-bold tracking-tight">{s.label}</div>
                <div className="text-[10px] font-semibold leading-tight">
                  {s.onWhite ? (
                    <span className="text-amber-600 dark:text-amber-400 font-bold">
                      {lang === 'es' ? '¡LÍNEA!' : 'WHITE!'}
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {lang === 'es' ? 'NEGRO' : 'BLACK'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Motor & Hardware Live Test Bench (Test Mode only) */}
          {simPurpose === 'test' && (() => {
            const driveState = describeMotorDriveState(hardware.motor1, hardware.motor2, lang);
            const renderMotorMeter = (label: string, val: number) => {
              const pct = Math.min(100, Math.abs(val) * 100);
              const isForward = val >= 0;
              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        Math.abs(val) <= 0.04
                          ? 'text-slate-400'
                          : isForward
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-slate-400/70 z-10" />
                    <div
                      className={`absolute top-0 bottom-0 transition-all duration-75 ${
                        isForward ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      style={{
                        left: isForward ? '50%' : `${50 - pct / 2}%`,
                        width: `${pct / 2}%`,
                      }}
                    />
                  </div>
                </div>
              );
            };
            return (
              <div
                data-testid="motor-bench-panel"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    {lang === 'es' ? 'Banco de Motores' : 'Motor Test Bench'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      driveState.tone === 'idle'
                        ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        : driveState.tone === 'forward'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : driveState.tone === 'reverse'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    }`}
                  >
                    {driveState.label}
                  </span>
                </div>

                {renderMotorMeter(lang === 'es' ? 'Motor 1 (Izq.)' : 'Motor 1 (Left)', hardware.motor1)}
                {renderMotorMeter(lang === 'es' ? 'Motor 2 (Der.)' : 'Motor 2 (Right)', hardware.motor2)}

                <div className="pt-1 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-[10px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full border border-slate-400 shrink-0"
                      style={{ backgroundColor: r + g + b > 0 ? pixelColor : '#1e293b' }}
                      title={`NeoPixel RGB(${r}, ${g}, ${b})`}
                    />
                    <span className="font-mono text-slate-600 dark:text-slate-400 truncate">
                      {`Servo ${Math.round(hardware.servo1Angle)}°`}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="test-bench-boot-btn"
                    onMouseDown={() => onBootPressChange(true)}
                    onMouseUp={() => onBootPressChange(false)}
                    onMouseLeave={() => onBootPressChange(false)}
                    onTouchStart={() => onBootPressChange(true)}
                    onTouchEnd={() => onBootPressChange(false)}
                    className={`px-2 py-0.5 rounded border font-semibold transition-colors whitespace-nowrap ${
                      hardware.bootPressed
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    }`}
                  >
                    BOOT (IO0)
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Guided Dojo Missions Accordion (Battle Mode only) */}
          {simPurpose === 'battle' && onPrepareMission && (
            <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 overflow-hidden">
              <button
                type="button"
                data-testid="dojo-missions-toggle"
                aria-expanded={missionsExpanded}
                onClick={() => setMissionsExpanded((v) => !v)}
                className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Target className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>
                    {lang === 'es' ? 'Misiones del Dojo' : 'Dojo Missions'}
                  </span>
                  <span
                    data-testid="dojo-missions-count"
                    className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300"
                  >
                    {completedMissions.length}/{DOJO_MISSIONS.length}
                  </span>
                </span>
                {missionsExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </button>

              {missionsExpanded && (
                <div
                  data-testid="dojo-missions-panel"
                  className="px-2 pb-2 pt-1 space-y-1.5 border-t border-slate-200/80 dark:border-slate-800"
                >
                  {DOJO_MISSIONS.map((m) => {
                    const done = completedMissions.includes(m.id);
                    return (
                      <div
                        key={m.id}
                        data-testid={`mission-card-${m.id}`}
                        className={`rounded-lg border px-2 py-1.5 flex items-start justify-between gap-2 text-[11px] ${
                          done
                            ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                            {done && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                            <span className="truncate">
                              {lang === 'es' ? m.titleEs : m.titleEn}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            {lang === 'es' ? m.goalEs : m.goalEn}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`mission-prep-${m.id}`}
                          onClick={() => onPrepareMission(m.id)}
                          className="px-2 py-1 rounded-md text-[10px] font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors shrink-0 whitespace-nowrap"
                        >
                          {lang === 'es' ? 'Preparar' : 'Setup'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {simPurpose === 'battle' && (
            <>
              <div className="w-full flex items-center justify-between gap-2 text-xs pt-1">
                <label
                  htmlFor="opponent-select"
                  className="text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap"
                >
                  {t.opponentLabel}
                </label>
                <select
                  id="opponent-select"
                  value={opponentMode}
                  onChange={(e) => onChangeOpponentMode(e.target.value as OpponentMode)}
                  className="px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-800 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="none">{t.oppNone}</option>
                  <option value="static">{t.oppStatic}</option>
                  <option value="patrol">{t.oppPatrol}</option>
                  <option value="aggressive">{t.oppAggressive}</option>
                </select>
              </div>
              <div className="w-full flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="starting-mode-select"
                  className="text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap inline-flex items-center gap-1"
                >
                  <span>{lang === 'es' ? 'Salida' : 'Start Style'}</span>
                  <HelpTip
                    align="left"
                    lang={lang}
                    title={lang === 'es' ? 'Salida del combate' : 'Match start pose'}
                    body={
                      lang === 'es'
                        ? 'Posición inicial de los dos robots al comenzar el duelo: De frente (0°), De lado (90°) o De espaldas (180°).'
                        : 'Starting orientation of both robots when the match begins: Head-On (0°), Sideways (90°), or Back-to-Back (180°).'
                    }
                  />
                </label>
                <select
                  id="starting-mode-select"
                  title={
                    lang === 'es'
                      ? 'Elige una de las 3 salidas de competencia: De frente, De lado o De espaldas'
                      : 'Choose one of the 3 competition starts: Head-On, Sideways, or Back-to-Back'
                  }
                  value={startingMode}
                  onChange={(e) => onChangeStartingMode(Number(e.target.value) as 0 | 1 | 2)}
                  className="px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-800 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value={0}>{lang === 'es' ? '1. Frente a frente (Ronda 1)' : '1. Head-On (Round 1)'}</option>
                  <option value={1}>{lang === 'es' ? '2. Lado a lado · opuestos (Ronda 2)' : '2. Side-by-Side · opposite (Round 2)'}</option>
                  <option value={2}>{lang === 'es' ? '3. Espalda con espalda (Ronda 3)' : '3. Back-to-Back (Round 3)'}</option>
                </select>
              </div>
            </>
          )}
        </div>
      )}

      {viewMode === 'board' && (
        <div className="flex flex-col items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60">
          {/* Authentic CRCibernética IdeaBoard ESP32 with live overlays */}
          <div className="relative inline-block select-none">
            <img
              src={`${import.meta.env.BASE_URL}ideaboard.svg`}
              alt="CRCibernética IdeaBoard ESP32"
              draggable={false}
              className="w-[220px] h-auto block select-none drop-shadow-md"
            />

            <div
              data-testid="ideaboard-neopixel"
              title={`NeoPixel RGB(${r}, ${g}, ${b})`}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-all duration-100"
              style={{
                top: '52.5%',
                left: '49.7%',
                width: '20px',
                height: '20px',
                backgroundColor: r + g + b > 0 ? pixelColor : 'transparent',
                boxShadow:
                  r + g + b > 0
                    ? `0 0 10px 4px rgba(${r}, ${g}, ${b}, 0.75), inset 0 0 4px rgba(255,255,255,0.65)`
                    : 'none',
              }}
            />

            <div
              title={`Motor 2: ${hardware.motor2.toFixed(2)}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xs pointer-events-none transition-all duration-150"
              style={{
                top: '38.12%',
                left: '9.81%',
                width: '5.81%',
                height: '7.34%',
                backgroundColor:
                  Math.abs(hardware.motor2) > 0.02
                    ? hardware.motor2 > 0
                      ? `rgba(16, 185, 129, ${0.35 + Math.abs(hardware.motor2) * 0.5})`
                      : `rgba(244, 63, 94, ${0.35 + Math.abs(hardware.motor2) * 0.5})`
                    : 'rgba(0, 0, 0, 0.12)',
                boxShadow:
                  Math.abs(hardware.motor2) > 0.02
                    ? `0 0 8px 2px ${hardware.motor2 > 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(244, 63, 94, 0.55)'}`
                    : 'none',
              }}
            />

            <div
              title={`Motor 1: ${hardware.motor1.toFixed(2)}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xs pointer-events-none transition-all duration-150"
              style={{
                top: '38.12%',
                left: '90.96%',
                width: '5.81%',
                height: '7.34%',
                backgroundColor:
                  Math.abs(hardware.motor1) > 0.02
                    ? hardware.motor1 > 0
                      ? `rgba(16, 185, 129, ${0.35 + Math.abs(hardware.motor1) * 0.5})`
                      : `rgba(244, 63, 94, ${0.35 + Math.abs(hardware.motor1) * 0.5})`
                    : 'rgba(0, 0, 0, 0.12)',
                boxShadow:
                  Math.abs(hardware.motor1) > 0.02
                    ? `0 0 8px 2px ${hardware.motor1 > 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(244, 63, 94, 0.55)'}`
                    : 'none',
              }}
            />

            {[
              { pin: 'IO25', top: '81.02%' },
              { pin: 'IO26', top: '84.55%' },
            ].map((p) => (
              <div
                key={p.pin}
                title={`HC-SR04 (${p.pin})`}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xs pointer-events-none transition-all duration-150"
                style={{
                  top: p.top,
                  left: '11.69%',
                  width: '17.03%',
                  height: '3.50%',
                  backgroundColor:
                    hardware.ultrasonicCm > 0 ? 'rgba(13, 148, 136, 0.5)' : 'transparent',
                  boxShadow:
                    hardware.ultrasonicCm > 0
                      ? '0 0 6px 2px rgba(13, 148, 136, 0.4)'
                      : 'none',
                }}
              />
            ))}

            {[
              { pin: 'IO35', top: '74.17%' },
              { pin: 'IO34', top: '77.67%' },
              { pin: 'IO39', top: '81.18%' },
              { pin: 'IO36', top: '84.68%' },
            ].map((p) => {
              const sensor = hardware.irSensors.find((s) => s.pin === p.pin);
              const active = Boolean(sensor?.onWhite);
              return (
                <div
                  key={p.pin}
                  title={`${p.pin}: ${active ? (lang === 'es' ? 'BLANCO' : 'WHITE') : (lang === 'es' ? 'NEGRO' : 'BLACK')}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xs pointer-events-none transition-all duration-150"
                  style={{
                    top: p.top,
                    left: '89.15%',
                    width: '17.03%',
                    height: '3.50%',
                    backgroundColor: active ? 'rgba(245, 158, 11, 0.65)' : 'transparent',
                    boxShadow: active ? '0 0 8px 3px rgba(245, 158, 11, 0.5)' : 'none',
                  }}
                />
              );
            })}

            <button
              type="button"
              aria-label="BOOT (IO0) on board"
              title={`${t.pressBoot} (IO0)`}
              onMouseDown={() => onBootPressChange(true)}
              onMouseUp={() => onBootPressChange(false)}
              onMouseLeave={() => onBootPressChange(false)}
              onTouchStart={() => onBootPressChange(true)}
              onTouchEnd={() => onBootPressChange(false)}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded cursor-pointer transition-colors ${
                hardware.bootPressed
                  ? 'bg-sky-500/60 ring-2 ring-sky-400'
                  : 'bg-transparent hover:bg-white/25 active:bg-sky-500/50'
              }`}
              style={{
                top: '16.7%',
                left: '93.1%',
                width: '18px',
                height: '28px',
              }}
            />
          </div>

          <button
            type="button"
            onMouseDown={() => onBootPressChange(true)}
            onMouseUp={() => onBootPressChange(false)}
            onMouseLeave={() => onBootPressChange(false)}
            onTouchStart={() => onBootPressChange(true)}
            onTouchEnd={() => onBootPressChange(false)}
            className={`w-full py-2 text-xs font-semibold rounded-lg border transition-colors ${
              hardware.bootPressed
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
            }`}
          >
            {t.pressBoot} (IO0)
          </button>

          {/* SumoBot v2 (CH32V003) interactive sensors drawer */}
          <div className="w-full border-t border-slate-200 dark:border-slate-800 pt-2">
            <button
              type="button"
              onClick={() => setShowSumoV2((v) => !v)}
              className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 py-1"
            >
              <span>SumoBot v2 (CH32V003)</span>
              <span>{showSumoV2 ? '▾' : '▸'}</span>
            </button>
            {showSumoV2 && (
              <div className="mt-2 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">LED RGB</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-[10px] text-slate-500">
                      ({v2r},{v2g},{v2b})
                    </span>
                    <span
                      data-testid="sumov2-led-indicator"
                      className="w-4 h-4 rounded-full border border-slate-400"
                      style={{ backgroundColor: `rgb(${v2r},${v2g},${v2b})` }}
                    />
                  </div>
                </div>

                {/* SumoV2 4x IR sliders */}
                <div className="space-y-1">
                  <div className="font-semibold text-slate-600 dark:text-slate-400">
                    {lang === 'es' ? 'Infrarrojos (0–1023)' : 'Infrared (0–1023)'}
                  </div>
                  {([0, 1, 2, 3] as const).map((i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-7 font-mono text-[10px]">IR{i + 1}</span>
                      <input
                        type="range"
                        min={0}
                        max={1023}
                        step={1}
                        value={hardware.sumov2.ir[i]}
                        onChange={(e) => onSumoV2IrChange(i, Number(e.target.value))}
                        className="flex-1 accent-emerald-600 h-1.5"
                      />
                      <span className="w-9 text-right font-mono tabular-nums text-[10px]">
                        {hardware.sumov2.ir[i]}
                      </span>
                    </div>
                  ))}
                </div>

                {/* SumoV2 Color Proportions */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      {lang === 'es' ? 'Color (R/G/B norm.)' : 'Color (R/G/B ratio)'}
                    </span>
                    <span
                      className="w-5 h-3.5 rounded border border-slate-400"
                      style={{ backgroundColor: computeColorSwatch(hardware.sumov2.color) }}
                    />
                  </div>
                  {(['R', 'G', 'B'] as const).map((ch, idx) => {
                    const axis = idx as 0 | 1 | 2;
                    return (
                      <div key={ch} className="flex items-center gap-2">
                        <span className="w-7 font-mono text-[10px]">{ch}</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={hardware.sumov2.color[axis]}
                          onChange={(e) => onSumoV2ColorChange(axis, Number(e.target.value))}
                          className="flex-1 accent-violet-600 h-1.5"
                        />
                        <span className="w-9 text-right font-mono tabular-nums text-[10px]">
                          {hardware.sumov2.color[axis].toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* SumoV2 Light Detector */}
                <div className="flex items-center gap-2">
                  <span className="w-12 text-[10px] text-slate-600 dark:text-slate-400">
                    {lang === 'es' ? 'Luz' : 'Light'}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1023}
                    step={1}
                    value={hardware.sumov2.detector}
                    onChange={(e) => onSumoV2DetectorChange(Number(e.target.value))}
                    className="flex-1 accent-amber-500 h-1.5"
                  />
                  <span className="w-9 text-right font-mono tabular-nums text-[10px]">
                    {hardware.sumov2.detector}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {viewMode === 'explorer' && (
        <div
          data-testid="explorer-sim-panel"
          className="flex flex-col items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60"
        >
          {/* Authentic CRCibernética IdeaSense Explorer SVG with 5x5 Matrix + A/B/C hitboxes */}
          <div className="relative inline-block select-none">
            <object
              ref={explorerObjRef}
              data={`${import.meta.env.BASE_URL}explorer.svg`}
              type="image/svg+xml"
              aria-label="CRCibernética IdeaSense Explorer"
              onLoad={syncExplorerLeds}
              className="w-[216px] h-[230px] block pointer-events-none select-none drop-shadow-md"
            />

            {(
              [
                { idx: 0, label: 'A', left: '26.42%' },
                { idx: 1, label: 'B', left: '44.34%' },
                { idx: 2, label: 'C', left: '61.07%' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.label}
                type="button"
                aria-label={`IdeaSense Button ${btn.label}`}
                title={`Botón ${btn.label}`}
                onMouseDown={() => onExplorerButtonChange(btn.idx, true)}
                onMouseUp={() => onExplorerButtonChange(btn.idx, false)}
                onMouseLeave={() => onExplorerButtonChange(btn.idx, false)}
                onTouchStart={() => onExplorerButtonChange(btn.idx, true)}
                onTouchEnd={() => onExplorerButtonChange(btn.idx, false)}
                className={`absolute rounded cursor-pointer transition-colors ${
                  hardware.explorer.buttons[btn.idx]
                    ? 'bg-sky-500/45 ring-2 ring-sky-400'
                    : 'bg-transparent hover:bg-sky-400/20'
                }`}
                style={{
                  top: '86.80%',
                  left: btn.left,
                  width: '11.65%',
                  height: '7.52%',
                }}
              />
            ))}
          </div>

          {/* Direct A/B/C tactile hold buttons */}
          <div className="w-full grid grid-cols-3 gap-1.5">
            {(['A', 'B', 'C'] as const).map((label, idx) => {
              const btnIdx = idx as 0 | 1 | 2;
              const active = hardware.explorer.buttons[btnIdx];
              return (
                <button
                  key={label}
                  type="button"
                  data-testid={`explorer-btn-${label}`}
                  onMouseDown={() => onExplorerButtonChange(btnIdx, true)}
                  onMouseUp={() => onExplorerButtonChange(btnIdx, false)}
                  onMouseLeave={() => onExplorerButtonChange(btnIdx, false)}
                  onTouchStart={() => onExplorerButtonChange(btnIdx, true)}
                  onTouchEnd={() => onExplorerButtonChange(btnIdx, false)}
                  className={`py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
                  }`}
                >
                  {lang === 'es' ? `Botón ${label}` : `Btn ${label}`}
                </button>
              );
            })}
          </div>

          {/* Explorer Environmental & IMU Sliders */}
          <div className="w-full space-y-2 border-t border-slate-200 dark:border-slate-800 pt-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-14 text-slate-600 dark:text-slate-400 truncate">
                {lang === 'es' ? 'Temp (°C)' : 'Temp (°C)'}
              </span>
              <input
                type="range"
                aria-label="Temperature"
                min={-10}
                max={60}
                step={0.5}
                value={hardware.explorer.temp}
                onChange={(e) => onExplorerSensorChange('temp', Number(e.target.value))}
                className="flex-1 accent-red-500 h-1.5"
              />
              <span className="w-10 text-right font-mono tabular-nums">
                {hardware.explorer.temp.toFixed(1)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-14 text-slate-600 dark:text-slate-400 truncate">
                {lang === 'es' ? 'Hum (%)' : 'Humid (%)'}
              </span>
              <input
                type="range"
                aria-label="Humidity"
                min={0}
                max={100}
                step={1}
                value={hardware.explorer.humid}
                onChange={(e) => onExplorerSensorChange('humid', Number(e.target.value))}
                className="flex-1 accent-blue-500 h-1.5"
              />
              <span className="w-10 text-right font-mono tabular-nums">
                {hardware.explorer.humid.toFixed(0)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-14 text-slate-600 dark:text-slate-400 truncate">
                {lang === 'es' ? 'Luz (%)' : 'Light (%)'}
              </span>
              <input
                type="range"
                aria-label="Light"
                min={0}
                max={100}
                step={1}
                value={hardware.explorer.light}
                onChange={(e) => onExplorerSensorChange('light', Number(e.target.value))}
                className="flex-1 accent-amber-500 h-1.5"
              />
              <span className="w-10 text-right font-mono tabular-nums">
                {hardware.explorer.light}
              </span>
            </div>

            {/* Accel X/Y/Z */}
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800/70 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {lang === 'es' ? 'Acelerómetro (m/s²)' : 'Accelerometer (m/s²)'}
              </div>
              {(['X', 'Y', 'Z'] as const).map((ax, i) => {
                const axis = i as 0 | 1 | 2;
                return (
                  <div key={ax} className="flex items-center gap-2">
                    <span className="w-4 font-mono text-[10px] text-slate-500">{ax}</span>
                    <input
                      type="range"
                      aria-label={`Accel ${ax}`}
                      min={-20}
                      max={20}
                      step={0.1}
                      value={hardware.accel[axis]}
                      onChange={(e) => onAccelChange(axis, Number(e.target.value))}
                      className="flex-1 accent-violet-500 h-1.5"
                    />
                    <span className="w-10 text-right font-mono tabular-nums text-[10px]">
                      {hardware.accel[axis].toFixed(1)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Gyro X/Y/Z */}
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800/70 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {lang === 'es' ? 'Giroscopio (rad/s)' : 'Gyroscope (rad/s)'}
              </div>
              {(['X', 'Y', 'Z'] as const).map((ax, i) => {
                const axis = i as 0 | 1 | 2;
                return (
                  <div key={ax} className="flex items-center gap-2">
                    <span className="w-4 font-mono text-[10px] text-slate-500">{ax}</span>
                    <input
                      type="range"
                      aria-label={`Gyro ${ax}`}
                      min={-10}
                      max={10}
                      step={0.05}
                      value={hardware.gyro[axis]}
                      onChange={(e) => onGyroChange(axis, Number(e.target.value))}
                      className="flex-1 accent-violet-500 h-1.5"
                    />
                    <span className="w-10 text-right font-mono tabular-nums text-[10px]">
                      {hardware.gyro[axis].toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Live Cause -> Effect Plain-Language Explainer & Compact Readout */}
      {viewMode !== 'explorer' && (
        <>
          {(() => {
            const behavior = explainRobotBehavior(hardware, simRunning, lang, simPurpose);
            const toneStyle =
              behavior.tone === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
                : behavior.tone === 'attack'
                  ? 'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100'
                  : behavior.tone === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'
                    : behavior.tone === 'danger'
                      ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100'
                      : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200';
            return (
              <div
                data-testid="sim-behavior-explainer"
                className={`rounded-xl border px-3 py-2.5 text-xs ${toneStyle}`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wide opacity-75">
                  {lang === 'es' ? '¿Qué está haciendo el robot?' : 'What is the robot doing?'}
                </div>
                <div className="font-bold mt-0.5">{behavior.title}</div>
                <p className="text-[11px] opacity-90 mt-0.5 leading-snug">
                  {behavior.detail}
                </p>
              </div>
            );
          })()}

          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                {lang === 'es' ? 'Motor Izq.' : 'Left Motor'}
              </span>
              <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {hardware.motor1.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                {lang === 'es' ? 'Motor Der.' : 'Right Motor'}
              </span>
              <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {hardware.motor2.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <span>HC-SR04</span>
                <HelpTip
                  align="left"
                  lang={lang}
                  title={lang === 'es' ? 'Sensor de Distancia (HC-SR04)' : 'Distance Sensor (HC-SR04)'}
                  body={
                    lang === 'es'
                      ? 'Son los "ojos" del robot: mide en centímetros qué tan cerca está el oponente al frente.'
                      : 'Acts like the robot eyes: measures in centimeters how close an opponent is ahead.'
                  }
                />
              </span>
              <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {hardware.ultrasonicCm > 0 ? `${hardware.ultrasonicCm} cm` : '-- cm'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <span>{lang === 'es' ? 'Piso (IR)' : 'Floor (IR)'}</span>
                <HelpTip
                  align="right"
                  lang={lang}
                  title={lang === 'es' ? 'Sensores de Piso (IR)' : 'Floor Sensors (IR)'}
                  body={
                    lang === 'es'
                      ? 'Miran hacia abajo en las 4 esquinas (FL, FR, BL, BR) para detectar el borde blanco y no salirse.'
                      : 'Look downward at the 4 corners (FL, FR, BL, BR) to spot the white ring border and stay inside.'
                  }
                />
              </span>
              {(() => {
                const whiteCorners = hardware.irSensors.filter((s) => s.onWhite).length;
                return (
                  <span
                    className={`font-medium tabular-nums ${
                      whiteCorners > 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {whiteCorners > 0
                      ? lang === 'es'
                        ? `${whiteCorners}/4 blanco`
                        : `${whiteCorners}/4 white`
                      : lang === 'es'
                        ? 'Piso negro'
                        : 'Black floor'}
                  </span>
                );
              })()}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
