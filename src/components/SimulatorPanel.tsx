import React, { useEffect, useRef, useState } from 'react';
import { Play, Square, RotateCcw } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { explainRobotBehavior } from '../core/pedagogy/learningHelpers';
import {
  DOJO_SPECS,
  type OpponentMode,
  type StartingMode,
  type SimulatorHardwareState,
} from '../core/simulator/sumobotEngine';
import { getCopy } from '../core/workspace/presets';
import { HelpTip } from './HelpTip';

export type SimViewMode = 'dojo' | 'board' | 'explorer';

const EXPLORER_LED_IDS = Array.from({ length: 25 }, (_, i) => `path${34 + i * 2}`);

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

export const SimulatorPanel: React.FC<SimulatorPanelProps> = ({
  hardware,
  simRunning,
  opponentMode,
  startingMode,
  viewMode: controlledViewMode,
  onChangeViewMode,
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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const explorerObjRef = useRef<HTMLObjectElement | null>(null);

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
    const size = 280;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scale = size / DOJO_SPECS.matSizeCm;
    const cx = size / 2;
    const cy = size / 2;
    const toPx = (cm: number) => cm * scale;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let g = -40; g <= 40; g += 10) {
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

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(DOJO_SPECS.outerRadiusCm), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(DOJO_SPECS.innerRadiusCm), 0, Math.PI * 2);
    ctx.fill();

    // Official 20cm Shikiri starting lines (10cm apart: x = -5cm and x = +5cm)
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - toPx(5), cy - toPx(10));
    ctx.lineTo(cx - toPx(5), cy + toPx(10));
    ctx.moveTo(cx + toPx(5), cy - toPx(10));
    ctx.lineTo(cx + toPx(5), cy + toPx(10));
    ctx.stroke();

    if (hardware.trail.length > 1) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      hardware.trail.forEach((pt, idx) => {
        const px = cx + toPx(pt.x);
        const py = cy + toPx(pt.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    if (hardware.opponent.active) {
      const ox = cx + toPx(hardware.opponent.x);
      const oy = cy + toPx(hardware.opponent.y);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(hardware.opponent.heading);

      const ow = toPx(13);
      ctx.fillStyle = hardware.opponentOutOfRing ? '#7f1d1d' : '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-ow / 2, -ow / 2, ow, ow, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ow / 2 - 2, -ow / 2 + 2, 4, ow - 4);
      ctx.restore();
    }

    const rx = cx + toPx(hardware.robot.x);
    const ry = cy + toPx(hardware.robot.y);
    const coneRangeCm =
      hardware.ultrasonicCm > 0 ? Math.min(45, hardware.ultrasonicCm + 7) : 42;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(hardware.robot.heading);
    ctx.fillStyle =
      hardware.ultrasonicCm > 0
        ? 'rgba(239, 68, 68, 0.18)'
        : 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.moveTo(toPx(6), 0);
    ctx.arc(0, 0, toPx(coneRangeCm), -0.28, 0.28);
    ctx.closePath();
    ctx.fill();

    const rw = toPx(14);
    const rh = toPx(12);

    // Tracks / Wheels
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-rw * 0.45, -rh / 2 - 3, rw * 0.9, 3, 1.5);
    ctx.roundRect(-rw * 0.45, rh / 2, rw * 0.9, 3, 1.5);
    ctx.fill();
    ctx.stroke();

    // Main Chassis Body
    ctx.fillStyle = hardware.outOfRing ? '#991b1b' : '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-rw / 2, -rh / 2, rw, rh, 3);
    ctx.fill();
    ctx.stroke();

    // Front Stainless Steel Attack Wedge (Blade)
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rw / 2, -rh * 0.45);
    ctx.lineTo(rw / 2 + toPx(3.5), 0);
    ctx.lineTo(rw / 2, rh * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dual HC-SR04 Ultrasonic Sonar Eyes at front
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rw / 2 - 2, -rh * 0.25, 2.5, 0, Math.PI * 2);
    ctx.arc(rw / 2 - 2, rh * 0.25, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // IdeaBoard / MCU in center
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-rw * 0.2, -rh * 0.3, rw * 0.4, rh * 0.6);

    // NeoPixel RGB LED indicator
    const [pr, pg, pb] = hardware.pixel;
    ctx.fillStyle = `rgb(${pr}, ${pg}, ${pb})`;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    hardware.irSensors.forEach((s) => {
      const sx = cx + toPx(s.x);
      const sy = cy + toPx(s.y);
      ctx.fillStyle = s.onWhite ? '#f59e0b' : '#10b981';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [hardware, viewMode]);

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
          {/* Official 1 min 30s match countdown timer banner */}
          <div className="w-full bg-slate-900 text-slate-100 px-3 py-1.5 rounded-lg flex items-center justify-between text-xs font-mono shadow-xs">
            <span className="text-sky-400 font-bold uppercase tracking-wider text-[10px]">
              {lang === 'es' ? 'Combate (Máx 1m 30s)' : 'Combat (Max 1m 30s)'}
            </span>
            <span className="font-extrabold text-emerald-400">
              ⏱ {String(Math.floor(Math.max(0, 90 - hardware.elapsedSeconds) / 60)).padStart(2, '0')}:
              {String(Math.floor(Math.max(0, 90 - hardware.elapsedSeconds) % 60)).padStart(2, '0')}
            </span>
          </div>

          <canvas
            ref={canvasRef}
            data-testid="sumobot-dojo-canvas"
            className="w-[260px] h-[260px] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs"
          />
          <div className="w-full flex items-center justify-between gap-2 text-xs">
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
              <option value={0}>{lang === 'es' ? '1. De frente (0°)' : '1. Head-On (0°)'}</option>
              <option value={1}>{lang === 'es' ? '2. De lado (90°)' : '2. Sideways (90°)'}</option>
              <option value={2}>{lang === 'es' ? '3. De espaldas (180°)' : '3. Back-to-Back (180°)'}</option>
            </select>
          </div>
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
            const behavior = explainRobotBehavior(hardware, simRunning, lang);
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

          <div className="grid grid-cols-4 gap-1.5">
            {hardware.irSensors.map((s) => (
              <div
                key={s.pin}
                className={`px-1.5 py-1 rounded border text-center ${
                  s.onWhite
                    ? 'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                <div className="text-[10px] font-semibold">{s.label}</div>
                <div className="text-[10px] font-mono tabular-nums">
                  {s.onWhite ? (lang === 'es' ? 'BLANCO' : 'WHITE') : (lang === 'es' ? 'NEGRO' : 'BLACK')}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
