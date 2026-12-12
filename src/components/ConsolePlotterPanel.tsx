import React, { useEffect, useRef, useState } from 'react';
import {
  Terminal,
  Activity,
  Trash2,
  Pause,
  Play,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  CornerDownLeft,
  Braces,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { explainFriendlyError } from '../core/pedagogy/learningHelpers';
import type {
  DebugVariableEntry,
  SimulatorHardwareState,
} from '../core/simulator/sumobotEngine';
import { getCopy } from '../core/workspace/presets';

export interface ConsoleEntry {
  id: number;
  kind: 'stdout' | 'error' | 'system' | 'repl';
  text: string;
}

export interface PlotSeriesSample {
  timestampMs: number;
  channels: Record<string, number>;
}

interface ConsolePlotterPanelProps {
  logs: ConsoleEntry[];
  plotHistory: PlotSeriesSample[];
  debugVariables?: DebugVariableEntry[];
  hardware?: SimulatorHardwareState;
  activeDebugLine?: number | null;
  onClear: () => void;
  onSendReplCommand: (cmd: string) => void;
  isConnected?: boolean;
  inRepl?: boolean;
  onEnterRepl?: () => void;
  onSoftReboot?: () => void;
  activeTab?: 'console' | 'plotter' | 'variables';
  onChangeActiveTab?: (tab: 'console' | 'plotter' | 'variables') => void;
  collapsed?: boolean;
  onChangeCollapsed?: (collapsed: boolean) => void;
  lang: LangCode;
  darkMode: boolean;
}

const CHANNEL_COLORS = ['#0284c7', '#16a34a', '#d97706', '#dc2626', '#7c3aed'];

export const ConsolePlotterPanel: React.FC<ConsolePlotterPanelProps> = ({
  logs,
  plotHistory,
  debugVariables = [],
  hardware,
  activeDebugLine = null,
  onClear,
  onSendReplCommand,
  isConnected = false,
  inRepl = false,
  onEnterRepl,
  onSoftReboot,
  activeTab: controlledTab,
  onChangeActiveTab,
  collapsed: controlledCollapsed,
  onChangeCollapsed,
  lang,
  darkMode,
}) => {
  const t = getCopy(lang);
  const [internalTab, setInternalTab] = useState<'console' | 'plotter' | 'variables'>('console');
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const activeTab = controlledTab ?? internalTab;
  const collapsed = controlledCollapsed ?? internalCollapsed;
  const setActiveTab = (tab: 'console' | 'plotter' | 'variables') => {
    setInternalTab(tab);
    onChangeActiveTab?.(tab);
  };
  const setCollapsed = (next: boolean | ((prev: boolean) => boolean)) => {
    const val = typeof next === 'function' ? next(collapsed) : next;
    setInternalCollapsed(val);
    onChangeCollapsed?.(val);
  };
  const [paused, setPaused] = useState(false);
  const [cmdInput, setCmdInput] = useState('');

  const logEndRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frozenHistoryRef = useRef<PlotSeriesSample[]>([]);

  useEffect(() => {
    if (!collapsed && activeTab === 'console') {
      logEndRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [logs.length, collapsed, activeTab]);

  const displayedSamples = paused ? frozenHistoryRef.current : plotHistory;
  if (!paused) {
    frozenHistoryRef.current = plotHistory;
  }

  const channelNames = Array.from(
    displayedSamples.reduce((set, s) => {
      Object.keys(s.channels).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );

  useEffect(() => {
    if (activeTab !== 'plotter' || collapsed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(110, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = darkMode ? '#090d16' : '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Grid lines
    ctx.strokeStyle = darkMode ? '#1e293b' : '#e2e8f0';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (height / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const recent = displayedSamples.slice(-100);
    if (recent.length < 2 || channelNames.length === 0) {
      ctx.fillStyle = darkMode ? '#64748b' : '#94a3b8';
      ctx.font = '12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        lang === 'es'
          ? 'Esperando datos numéricos en la consola serial (ej. dist=24.5)...'
          : 'Waiting for numeric serial output (e.g. dist=24.5)...',
        16,
        height / 2,
      );
      return;
    }

    let minVal = Infinity;
    let maxVal = -Infinity;
    recent.forEach((sample) => {
      Object.values(sample.channels).forEach((v) => {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      });
    });

    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return;
    if (minVal === maxVal) {
      minVal -= 1;
      maxVal += 1;
    }
    const pad = (maxVal - minVal) * 0.1;
    minVal -= pad;
    maxVal += pad;

    const plotLeft = 44;
    const plotRight = width - 12;
    const plotTop = 10;
    const plotBottom = height - 12;

    // Y-axis min/max labels
    ctx.fillStyle = darkMode ? '#94a3b8' : '#64748b';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(maxVal.toFixed(0), 6, plotTop + 8);
    ctx.fillText(minVal.toFixed(0), 6, plotBottom);

    channelNames.forEach((ch, idx) => {
      ctx.strokeStyle = CHANNEL_COLORS[idx % CHANNEL_COLORS.length];
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      let started = false;
      recent.forEach((sample, sIdx) => {
        const val = sample.channels[ch];
        if (val === undefined) return;
        const x =
          plotLeft + (sIdx / Math.max(1, recent.length - 1)) * (plotRight - plotLeft);
        const norm = (val - minVal) / (maxVal - minVal);
        const y = plotBottom - norm * (plotBottom - plotTop);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    });
  }, [activeTab, collapsed, displayedSamples, channelNames, darkMode, lang]);

  const handleSubmitRepl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmdInput.trim()) return;
    onSendReplCommand(cmdInput.trim());
    setCmdInput('');
  };

  return (
    <section
      aria-label="Console and Serial Plotter"
      className={`shrink-0 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-col ${
        collapsed ? 'h-9' : 'h-48'
      }`}
    >
      {/* Header Bar */}
      <div className="h-9 shrink-0 px-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('console');
              setCollapsed(false);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'console'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>{t.consoleTab}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('plotter');
              setCollapsed(false);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'plotter'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{t.plotterTab}</span>
          </button>
          <button
            type="button"
            data-testid="tab-variables"
            onClick={() => {
              setActiveTab('variables');
              setCollapsed(false);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'variables'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Braces className="w-3.5 h-3.5" />
            <span>{lang === 'es' ? 'Variables' : 'Variables'}</span>
            {debugVariables.length > 0 && (
              <span className="px-1 rounded text-[10px] font-mono bg-amber-500/20 text-amber-600 dark:text-amber-300">
                {debugVariables.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {isConnected && activeTab === 'console' && (
            <>
              {onEnterRepl && (
                <button
                  type="button"
                  onClick={onEnterRepl}
                  title={
                    lang === 'es'
                      ? 'Detener code.py y abrir prompt REPL >>> (Ctrl+C)'
                      : 'Stop code.py and open >>> REPL prompt (Ctrl+C)'
                  }
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                    inRepl
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <CornerDownLeft className="w-3 h-3" />
                  <span>{lang === 'es' ? 'REPL (Ctrl+C)' : 'REPL (Ctrl+C)'}</span>
                </button>
              )}
              {onSoftReboot && (
                <button
                  type="button"
                  onClick={onSoftReboot}
                  title={
                    lang === 'es'
                      ? 'Reiniciar placa suavemente y ejecutar code.py (Ctrl+D)'
                      : 'Soft reboot board and run code.py (Ctrl+D)'
                  }
                  className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{lang === 'es' ? 'Reiniciar (Ctrl+D)' : 'Reboot (Ctrl+D)'}</span>
                </button>
              )}
            </>
          )}
          {activeTab === 'plotter' && !collapsed && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{paused ? t.resume : t.pause}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-3 h-3" />
            <span>{t.clear}</span>
          </button>
          <button
            type="button"
            aria-label={collapsed ? 'Expand console' : 'Collapse console'}
            onClick={() => setCollapsed((c) => !c)}
            className="p-1 rounded text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Body */}
      {!collapsed && activeTab === 'console' && (
        <div className="flex-1 flex flex-col min-h-0 bg-slate-950 text-slate-100 font-mono text-xs">
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
            {logs.length === 0 ? (
              <div className="text-slate-500">
                CircuitPython REPL &amp; Simulator Output listo.
              </div>
            ) : (
              logs.map((entry) => {
                const hint =
                  entry.kind === 'error' || entry.kind === 'system'
                    ? explainFriendlyError(entry.text, lang)
                    : null;
                return (
                  <div key={entry.id} className="space-y-1">
                    <div
                      className={
                        entry.kind === 'error'
                          ? 'text-rose-400'
                          : entry.kind === 'system'
                            ? 'text-sky-400'
                            : entry.kind === 'repl'
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                      }
                    >
                      {entry.text}
                    </div>
                    {hint && (
                      <div className="ml-2 rounded-md border border-amber-500/30 bg-amber-950/40 px-2.5 py-1.5 text-[11px] font-sans text-amber-200 leading-relaxed">
                        <span className="font-bold text-amber-300">{hint.title}:</span>{' '}
                        {hint.hint}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={logEndRef} />
          </div>
          <form
            onSubmit={handleSubmitRepl}
            className="h-8 shrink-0 flex items-center gap-2 px-3 border-t border-slate-800 bg-slate-900"
          >
            <span className="text-sky-400 font-semibold select-none">&gt;&gt;&gt;</span>
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder={t.replPlaceholder}
              className="flex-1 bg-transparent text-slate-100 placeholder:text-slate-500 focus:outline-none text-xs"
            />
          </form>
        </div>
      )}

      {!collapsed && activeTab === 'plotter' && (
        <div className="flex-1 flex flex-col min-h-0 relative">
          <canvas
            ref={canvasRef}
            data-testid="serial-plotter-canvas"
            className="w-full h-full block"
          />
          {channelNames.length > 0 && (
            <div className="absolute top-2 right-3 flex items-center gap-3 px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-[11px] font-mono">
              {channelNames.map((ch, idx) => (
                <span key={ch} className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <span
                    className="w-2.5 h-2.5 rounded-xs inline-block"
                    style={{ backgroundColor: CHANNEL_COLORS[idx % CHANNEL_COLORS.length] }}
                  />
                  {ch}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {!collapsed && activeTab === 'variables' && (
        <div
          data-testid="variables-monitor-panel"
          className="flex-1 min-h-0 overflow-y-auto p-2.5 bg-slate-50 dark:bg-slate-950 grid grid-cols-1 md:grid-cols-2 gap-2.5"
        >
          {/* Program Variables Table */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-2 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {lang === 'es' ? 'Variables del Programa' : 'Program Variables'}
              </span>
              {activeDebugLine !== null && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  {lang === 'es' ? `Línea ${activeDebugLine}` : `Line ${activeDebugLine}`}
                </span>
              )}
            </div>
            {debugVariables.length === 0 ? (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 py-2">
                {lang === 'es'
                  ? 'Inicia el simulador o usa "Paso" para ver variables como dist, status o velocidad en vivo.'
                  : 'Start the simulator or use "Step" to inspect variables like dist, status, or speed live.'}
              </div>
            ) : (
              <div className="overflow-y-auto space-y-1 font-mono text-[11px]">
                {debugVariables.map((v) => (
                  <div
                    key={`${v.scope}-${v.name}`}
                    className="flex items-center justify-between gap-2 px-2 py-0.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800"
                  >
                    <span className="font-semibold text-sky-700 dark:text-sky-300 truncate">
                      {v.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-slate-900 dark:text-slate-100 font-medium">
                        {v.value}
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        {v.type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Sumobot Sensor Telemetry */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-2 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {lang === 'es' ? 'Sensores y Motores en Vivo' : 'Live Sensors & Motors'}
              </span>
            </div>
            {hardware ? (
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">HC-SR04</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {hardware.ultrasonicCm > 0 ? `${hardware.ultrasonicCm.toFixed(1)} cm` : 'Libre'}
                  </span>
                </div>
                <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">IR Bits</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {hardware.irBitmask.toString(2).padStart(4, '0')} ({hardware.irBitmask})
                  </span>
                </div>
                <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Motores</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {Math.round(hardware.motor1 * 100)}% / {Math.round(hardware.motor2 * 100)}%
                  </span>
                </div>
                <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Pos (cm)</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {hardware.robot.x.toFixed(0)}, {hardware.robot.y.toFixed(0)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 py-2">
                --
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
