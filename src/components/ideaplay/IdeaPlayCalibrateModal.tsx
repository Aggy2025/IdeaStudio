import React, { useState } from 'react';
import { Check, Code2, Copy, Sliders, Upload, Usb, X } from 'lucide-react';
import {
  IDEAPLAY_CIRCUITPYTHON_CODE,
  IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE,
  computeTiltDegrees,
  type IdeaPlayCalibration,
  type IdeaPlayFirmwareKind,
  type IdeaSenseTelemetry,
} from '../../core/ideaplay/ideaPlayEngine';
import type { IdeaPlayUploadNotice } from './useIdeaPlayHardware';

interface IdeaPlayCalibrateModalProps {
  open: boolean;
  initialTab?: 'calibrate' | 'code';
  onClose: () => void;
  usbConnected: boolean;
  usbConnecting: boolean;
  usbError: string | null;
  uploadingCode: boolean;
  uploadNotice: IdeaPlayUploadNotice | null;
  firmwareKind: IdeaPlayFirmwareKind;
  onChangeFirmwareKind: (kind: IdeaPlayFirmwareKind) => void;
  telemetry: IdeaSenseTelemetry;
  calibration: IdeaPlayCalibration;
  matrixPreview: number[];
  onConnectUsb: () => void;
  onDisconnectUsb: () => void;
  onUploadCode: () => void;
  onCalibrateCenter: () => void;
  onChangeCalibration: (next: IdeaPlayCalibration) => void;
  onChangeEnv: (patch: Partial<Pick<IdeaSenseTelemetry, 'temp' | 'light'>>) => void;
}

export const IdeaPlayCalibrateModal: React.FC<IdeaPlayCalibrateModalProps> = ({
  open,
  initialTab = 'calibrate',
  onClose,
  usbConnected,
  usbConnecting,
  usbError,
  uploadingCode,
  uploadNotice,
  firmwareKind,
  onChangeFirmwareKind,
  telemetry,
  calibration,
  matrixPreview,
  onConnectUsb,
  onDisconnectUsb,
  onUploadCode,
  onCalibrateCenter,
  onChangeCalibration,
  onChangeEnv,
}) => {
  const [tab, setTab] = useState<'calibrate' | 'code'>(initialTab);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const { rollDeg, pitchDeg } = computeTiltDegrees(telemetry);
  const adjRoll = Number((rollDeg - calibration.offsetRollDeg).toFixed(1));
  const adjPitch = Number((pitchDeg - calibration.offsetPitchDeg).toFixed(1));
  const activeCode =
    firmwareKind === 'sumobot' ? IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE : IDEAPLAY_CIRCUITPYTHON_CODE;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ideaplay-hw-dialog-title"
      onClick={onClose}
      className="fixed inset-0 z-[250] bg-black/70 backdrop-blur-[1px] flex items-center justify-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full bg-[#0f1724] text-slate-100 border-l border-white/10 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 id="ideaplay-hw-dialog-title" className="text-base font-bold text-white">
              IdeaBoard &amp; IdeaSense Explorer
            </h2>
            <p className="text-xs text-slate-400">
              Listo para USB-C Web Serial, teclado o Pad Virtual
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="shrink-0 px-6 pt-3 pb-2 border-b border-white/10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('calibrate')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'calibrate'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Conexión y Calibración</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('code')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'code'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Código CircuitPython (code.py)</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {tab === 'calibrate' ? (
            <>
              {/* USB & Hardware Firmware Box */}
              <div className="rounded-xl border border-white/10 bg-[#17212e] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white">
                    Enlace directo USB-C (Web Serial)
                  </div>
                  <div className="inline-flex rounded-lg border border-white/10 bg-black/30 p-0.5 text-[11px]">
                    <button
                      type="button"
                      data-testid="ideaplay-fw-ideasense"
                      onClick={() => onChangeFirmwareKind('ideasense')}
                      className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                        firmwareKind === 'ideasense'
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      IdeaSense
                    </button>
                    <button
                      type="button"
                      data-testid="ideaplay-fw-sumobot"
                      onClick={() => onChangeFirmwareKind('sumobot')}
                      className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                        firmwareKind === 'sumobot'
                          ? 'bg-orange-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Solo IdeaBoard / Sumo
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  {firmwareKind === 'sumobot'
                    ? 'Modo Solo IdeaBoard + Sumobot (V1/V2): botón BOOT (IO0), ultrasónico HC-SR04, sensores IR e IMU opcional.'
                    : 'Compatible con IdeaBoard + IdeaSense Explorer en Chrome y Edge a 115200 baud.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={usbConnected ? onDisconnectUsb : onConnectUsb}
                    disabled={usbConnecting}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      usbConnected
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-sky-600 hover:bg-sky-700 text-white'
                    }`}
                  >
                    <Usb className="w-3.5 h-3.5" />
                    <span>
                      {usbConnecting
                        ? 'Conectando...'
                        : usbConnected
                          ? 'Desconectar IdeaBoard USB'
                          : 'Conectar IdeaBoard USB'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onUploadCode}
                    disabled={uploadingCode}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-60 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingCode ? 'Cargando code.py...' : 'Cargar code.py'}</span>
                  </button>
                </div>

                {usbError && (
                  <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                    {usbError}
                  </p>
                )}
                {uploadNotice && (
                  <p
                    className={`text-[11px] rounded-lg px-3 py-2 border ${
                      uploadNotice.kind === 'ok'
                        ? 'text-emerald-200 bg-emerald-500/15 border-emerald-400/40'
                        : uploadNotice.kind === 'info'
                          ? 'text-sky-200 bg-sky-500/15 border-sky-400/40'
                          : 'text-rose-200 bg-rose-500/15 border-rose-400/40'
                    }`}
                  >
                    {uploadNotice.text}
                  </p>
                )}
              </div>

              {/* IMU + Matrix Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#17212e] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-200 truncate">Horizonte IMU (LSM6DS3TR-C)</span>
                    <span className="font-mono text-sky-300 whitespace-nowrap shrink-0">
                      {adjRoll}° / {adjPitch}°
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px] bg-black/25 rounded-lg p-2">
                    <div>
                      <div className="text-slate-400">ax</div>
                      <div>{telemetry.ax.toFixed(1)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">ay</div>
                      <div>{telemetry.ay.toFixed(1)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">az</div>
                      <div>{telemetry.az.toFixed(1)}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#17212e] p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">
                    {firmwareKind === 'sumobot'
                      ? 'Sensores Sumobot & BOOT (IO0)'
                      : 'Matriz 5×5 & Botones (HT16K33)'}
                  </div>
                  {firmwareKind === 'sumobot' ? (
                    <div className="space-y-2 text-[11px] font-mono">
                      <div className="flex items-center justify-between bg-black/25 rounded-lg px-2.5 py-1.5">
                        <span className="text-slate-400">Sonar HC-SR04</span>
                        <span className="text-sky-300 font-bold">
                          {telemetry.dist > 0 ? `${telemetry.dist.toFixed(1)} cm` : 'Sin lectura'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 text-center">
                        {telemetry.ir.map((val, idx) => (
                          <div
                            key={idx}
                            className={`rounded py-1 border ${
                              val > 0.6
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : 'border-white/10 bg-black/25 text-slate-400'
                            }`}
                          >
                            S{idx + 1} {(val * 100).toFixed(0)}%
                          </div>
                        ))}
                      </div>
                      <div
                        className={`px-2.5 py-1 rounded border text-center ${
                          telemetry.a
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                            : 'border-white/10 bg-white/5 text-slate-400'
                        }`}
                      >
                        Botón BOOT (IO0): {telemetry.a ? 'ACTIVO' : 'Listo'}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="grid grid-cols-5 gap-1 p-1.5 rounded-lg bg-black/40 border border-white/10">
                        {Array.from({ length: 25 }, (_, i) => (
                          <span
                            key={i}
                            className={`w-3 h-3 rounded-xs ${
                              matrixPreview[i] ? 'bg-rose-500 shadow-[0_0_6px_#f43f5e]' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-col gap-1 text-[11px] font-mono">
                        {(['a', 'b', 'c'] as const).map((b) => (
                          <span
                            key={b}
                            className={`px-2 py-0.5 rounded border ${
                              telemetry[b]
                                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                                : 'border-white/10 bg-white/5 text-slate-400'
                            }`}
                          >
                            BTN {b.toUpperCase()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Flight Calibration */}
              <div className="rounded-xl border border-white/10 bg-[#17212e] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Calibración de vuelo</span>
                  <button
                    type="button"
                    onClick={onCalibrateCenter}
                    className="px-2.5 py-1 rounded-md bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 text-[11px] font-semibold"
                  >
                    Calibrar Centro
                  </button>
                </div>

                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Sensibilidad del giroscopio</span>
                    <span className="font-mono text-sky-300">{calibration.sensitivity.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.5"
                    step="0.05"
                    value={calibration.sensitivity}
                    onChange={(e) =>
                      onChangeCalibration({ ...calibration, sensitivity: Number(e.target.value) })
                    }
                    className="w-full accent-sky-500"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Zona muerta central</span>
                    <span className="font-mono text-sky-300">{Math.round(calibration.deadzone * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.25"
                    step="0.01"
                    value={calibration.deadzone}
                    onChange={(e) =>
                      onChangeCalibration({ ...calibration, deadzone: Number(e.target.value) })
                    }
                    className="w-full accent-sky-500"
                  />
                </label>

                <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={calibration.invertY}
                      onChange={(e) =>
                        onChangeCalibration({ ...calibration, invertY: e.target.checked })
                      }
                      className="accent-sky-500"
                    />
                    <span>Invertir cabeceo (eje Y)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={calibration.invertX}
                      onChange={(e) =>
                        onChangeCalibration({ ...calibration, invertX: e.target.checked })
                      }
                      className="accent-sky-500"
                    />
                    <span>Invertir alabeo (eje X)</span>
                  </label>
                </div>
              </div>

              {/* Environmental Simulator (SHT30 & LTR-303) */}
              <div className="rounded-xl border border-white/10 bg-[#17212e] p-4 space-y-3">
                <div className="text-xs font-bold text-white">
                  Simulador ambiental (SHT30 &amp; LTR-303)
                </div>
                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Luz ambiental (LTR-303)</span>
                    <span className="font-mono text-amber-300">{Math.round(telemetry.light)} lx</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1000"
                    step="10"
                    value={telemetry.light}
                    onChange={(e) => onChangeEnv({ light: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Temperatura (SHT30)</span>
                    <span className="font-mono text-emerald-300">{telemetry.temp.toFixed(1)} °C</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="45"
                    step="0.5"
                    value={telemetry.temp}
                    onChange={(e) => onChangeEnv({ temp: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </label>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">Hardware destino del firmware:</span>
                <div className="inline-flex rounded-lg border border-white/10 bg-black/30 p-0.5 text-[11px]">
                  <button
                    type="button"
                    data-testid="ideaplay-code-fw-ideasense"
                    onClick={() => onChangeFirmwareKind('ideasense')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      firmwareKind === 'ideasense'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    IdeaSense Explorer
                  </button>
                  <button
                    type="button"
                    data-testid="ideaplay-code-fw-sumobot"
                    onClick={() => onChangeFirmwareKind('sumobot')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      firmwareKind === 'sumobot'
                        ? 'bg-orange-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Solo IdeaBoard / Sumobot
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {firmwareKind === 'sumobot' ? (
                  <>
                    Firmware autónomo para <strong>Solo IdeaBoard</strong> o <strong>IdeaBoard + Sumobot (V1 y V2)</strong> sin requerir IdeaSense Explorer. Usa el botón <code className="text-amber-300">BOOT (IO0)</code>, NeoPixel y sensores del Sumobot.
                  </>
                ) : (
                  <>
                    Presiona <strong>Cargar en IdeaBoard</strong> para enviar y ejecutar este <code className="text-amber-300">code.py</code> directamente por USB sin salir de aquí, o cópialo manualmente en tu placa con la tarjeta IdeaSense Explorer.
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="ideaplay-upload-code-btn"
                  onClick={onUploadCode}
                  disabled={uploadingCode}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 disabled:opacity-60 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingCode ? 'Cargando en IdeaBoard...' : 'Cargar en IdeaBoard'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado' : 'Copiar code.py'}</span>
                </button>
              </div>

              {uploadNotice && (
                <p
                  className={`text-[11px] rounded-lg px-3 py-2 border ${
                    uploadNotice.kind === 'ok'
                      ? 'text-emerald-200 bg-emerald-500/15 border-emerald-400/40'
                      : uploadNotice.kind === 'info'
                        ? 'text-sky-200 bg-sky-500/15 border-sky-400/40'
                        : 'text-rose-200 bg-rose-500/15 border-rose-400/40'
                  }`}
                >
                  {uploadNotice.text}
                </p>
              )}

              <pre
                data-testid="ideaplay-code-preview"
                className="p-4 rounded-xl bg-black/50 border border-white/10 font-mono text-[11px] leading-relaxed text-slate-200 overflow-x-auto"
              >
                {activeCode}
              </pre>

              <div className="rounded-xl border border-white/10 bg-[#17212e] p-3 text-[11px] text-slate-400 space-y-1">
                {firmwareKind === 'sumobot' ? (
                  <>
                    <div className="font-semibold text-slate-200">Mapa de Pines IdeaBoard + Sumobot</div>
                    <div>IdeaBoard: Botón BOOT (IO0) = Turbo Embiste · NeoPixel RGB integrado</div>
                    <div>Sumobot V1/V2: Ultrasónico HC-SR04 (IO25/IO26) · IR S1..S4 (IO36/39/34/35 o 0x34) · IMU opcional (0x6A/0x6B)</div>
                  </>
                ) : (
                  <>
                    <div className="font-semibold text-slate-200">Mapa I²C IdeaSense Explorer (QWIIC)</div>
                    <div>LSM6DS3TR-C (0x6A): Acelerómetro + Giroscopio · HT16K33 (0x70): Matriz 5×5 + Botones A/B/C</div>
                    <div>SHT30 (0x44): Temperatura / Humedad · LTR-303 (0x29): Sensor de luz</div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
