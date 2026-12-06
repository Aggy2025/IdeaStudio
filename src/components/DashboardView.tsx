import React from 'react';
import { Download, Play } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { formatCsvExport } from '../core/serial/plotterParser';
import type { SimulatorHardwareState } from '../core/simulator/sumobotEngine';
import { getCopy } from '../core/workspace/presets';
import type { PlotSeriesSample } from './ConsolePlotterPanel';

interface DashboardViewProps {
  hardware: SimulatorHardwareState;
  telemetryHistory: PlotSeriesSample[];
  simRunning: boolean;
  onStartSim: () => void;
  lang: LangCode;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  hardware,
  telemetryHistory,
  simRunning,
  onStartSim,
  lang,
}) => {
  const t = getCopy(lang);
  const [r, g, b] = hardware.pixel;

  const handleDownloadCsv = () => {
    const csv = formatCsvExport(telemetryHistory);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sumobot_telemetry.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const recentRows = telemetryHistory.slice(-10).reverse();

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {lang === 'es'
                ? 'Tablero de Telemetría Sumobot e IdeaBoard'
                : 'Sumobot & IdeaBoard Telemetry Dashboard'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {lang === 'es'
                ? 'Sensores infrarrojos, ultrasonido HC-SR04, tracción de motores y registro CSV en vivo.'
                : 'Live 4-channel IR reflectance, HC-SR04 distance, motor throttle, and CSV export.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {!simRunning && (
              <button
                type="button"
                onClick={onStartSim}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t.runSim}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.exportCsv}</span>
            </button>
          </div>
        </div>

        {/* 4 Key Telemetry Readouts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'es' ? 'Distancia HC-SR04' : 'HC-SR04 Distance'}
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {hardware.ultrasonicCm > 0 ? `${hardware.ultrasonicCm} cm` : '-- cm'}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {hardware.ultrasonicCm > 0 && hardware.ultrasonicCm < 38
                ? lang === 'es'
                  ? 'Objetivo detectado'
                  : 'Target locked'
                : lang === 'es'
                  ? 'Sin objetivo en rango'
                  : 'Clear ahead'}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'es' ? 'Sensores de Piso (IR)' : 'Floor Sensors (IR)'}
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {(() => {
                const whiteCount = hardware.irSensors.filter((s) => s.onWhite).length;
                return whiteCount > 0
                  ? lang === 'es'
                    ? `${whiteCount} de 4 en blanco`
                    : `${whiteCount} of 4 white`
                  : lang === 'es'
                    ? 'Piso negro'
                    : 'Black floor';
              })()}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {hardware.irBitmask > 0
                ? lang === 'es'
                  ? 'Contacto con borde blanco'
                  : 'White border detected'
                : lang === 'es'
                  ? 'Dentro del área negra'
                  : 'Inside black arena'}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'es' ? 'Tracción Motores' : 'Motor Throttles'}
            </div>
            <div className="mt-2 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              M1 {hardware.motor1.toFixed(2)} / M2 {hardware.motor2.toFixed(2)}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-600 transition-all"
                  style={{ width: `${Math.abs(hardware.motor1) * 100}%` }}
                />
              </div>
              <div className="h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${Math.abs(hardware.motor2) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              NeoPixel WS2812B
            </div>
            <div className="mt-2 flex items-center gap-3">
              <span
                className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0"
                style={{ backgroundColor: `rgb(${r}, ${g}, ${b})` }}
              />
              <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                ({r}, {g}, {b})
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              t = {hardware.elapsedSeconds.toFixed(1)} s
            </div>
          </div>
        </div>

        {/* 4 IR Channels Detail */}
        <div className="p-5 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {lang === 'es'
              ? 'Sensores Infrarrojos Analógicos (IO36, IO39, IO34, IO35)'
              : 'Analog Infrared Array (IO36, IO39, IO34, IO35)'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {hardware.irSensors.map((s) => (
              <div key={s.pin} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {s.label} · {s.pin}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {s.analogValue}
                  </span>
                </div>
                <div className="h-2.5 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      s.onWhite ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, (s.analogValue / 65535) * 100)}%` }}
                  />
                </div>
                <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {s.onWhite
                    ? lang === 'es'
                      ? 'Superficie blanca (< 10000)'
                      : 'White border (< 10000)'
                    : lang === 'es'
                      ? 'Superficie negra'
                      : 'Black mat'}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Telemetry Log Table */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'es' ? 'Registro Reciente de Muestras' : 'Recent Telemetry Samples'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {telemetryHistory.length} {lang === 'es' ? 'muestras' : 'samples'}
            </span>
          </div>

          {recentRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.dashboardEmpty}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                    <th className="px-4 py-2.5 font-semibold">Canales / Datos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                  {recentRows.map((row, idx) => (
                    <tr
                      key={`${row.timestampMs}-${idx}`}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(row.timestampMs).toLocaleTimeString()}
                      </td>
                      <td className="px-4 py-2 text-slate-900 dark:text-slate-100">
                        {Object.entries(row.channels)
                          .map(([k, v]) => `${k}=${v}`)
                          .join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
