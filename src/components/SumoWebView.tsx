import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bluetooth,
  Check,
  Code2,
  Copy,
  Gauge,
  OctagonX,
  Play,
  Trash2,
  Usb,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { explainFriendlyError } from '../core/pedagogy/learningHelpers';
import { WebSerialCircuitPythonClient } from '../core/serial/webSerialClient';
import {
  SUMOBOT_BLE_PY,
  SUMO_WEB_BLE_NAME,
  SUMO_WEB_UART_SERVICE,
  SUMO_WEB_UART_TX_CHAR,
  clampSumoSpeed,
  formatSumoWebPacket,
  getSumoWebVisualState,
  mapKeyToSumoWebCmd,
  type SumoWebCmd,
} from '../core/sumoweb/sumoWebProtocol';
import { HelpTip } from './HelpTip';

interface BleCharacteristicLike {
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
  writeValueWithResponse?(value: BufferSource): Promise<void>;
  writeValue?(value: BufferSource): Promise<void>;
}

interface BleDeviceLike {
  name?: string;
  gatt?: {
    connected: boolean;
    connect(): Promise<{
      getPrimaryService(uuid: string): Promise<{
        getCharacteristic(uuid: string): Promise<BleCharacteristicLike>;
      }>;
    }>;
    disconnect(): void;
  };
  addEventListener(type: string, listener: () => void): void;
}

interface NavigatorBluetoothLike extends Navigator {
  bluetooth?: {
    requestDevice(options: {
      filters?: Array<{ services?: string[]; namePrefix?: string }>;
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }): Promise<BleDeviceLike>;
  };
}

interface SumoWebLogEntry {
  id: number;
  time: string;
  text: string;
  kind: 'info' | 'tx' | 'error';
}

interface SumoWebViewProps {
  lang: LangCode;
  darkMode: boolean;
  isWorkspaceSerialConnected?: boolean;
  onReleaseWorkspaceSerial?: () => Promise<void>;
  onOpenSnippetInEditor: (code: string, title: string) => void;
}

const SPEED_OPTIONS = [
  { value: 0.25, labelEs: 'Suave', labelEn: 'Gentle' },
  { value: 0.5, labelEs: 'Normal', labelEn: 'Normal' },
  { value: 0.75, labelEs: 'Rápido', labelEn: 'Fast' },
  { value: 1.0, labelEs: 'Máximo', labelEn: 'Max' },
] as const;

export const SumoWebView: React.FC<SumoWebViewProps> = ({
  lang,
  darkMode: _darkMode,
  isWorkspaceSerialConnected = false,
  onReleaseWorkspaceSerial,
  onOpenSnippetInEditor,
}) => {
  const isEs = lang === 'es';

  // BLE state
  const [bleSupported, setBleSupported] = useState(true);
  const [bleConnecting, setBleConnecting] = useState(false);
  const [bleConnected, setBleConnected] = useState(false);
  const [bleDeviceName, setBleDeviceName] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(true);

  // Remote state
  const [speed, setSpeed] = useState(0.5);
  const [activeCmd, setActiveCmd] = useState<SumoWebCmd | null>(null);

  // USB upload / copy state
  const [uploadingUsb, setUploadingUsb] = useState(false);
  const [usbStatus, setUsbStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Compact command history
  const [logs, setLogs] = useState<SumoWebLogEntry[]>([]);

  const bleDeviceRef = useRef<BleDeviceLike | null>(null);
  const bleTxRef = useRef<BleCharacteristicLike | null>(null);
  const manualDisconnectRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const logCounterRef = useRef(1);

  const appendLog = useCallback((kind: SumoWebLogEntry['kind'], text: string) => {
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const id = logCounterRef.current++;
    setLogs((prev) => [{ id, time, kind, text }, ...prev.slice(0, 5)]);
  }, []);

  useEffect(() => {
    const nav = navigator as NavigatorBluetoothLike;
    setBleSupported(Boolean(nav.bluetooth));
  }, []);

  // Cleanup BLE + timers on unmount
  useEffect(() => {
    return () => {
      manualDisconnectRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (bleDeviceRef.current?.gatt?.connected) {
        try {
          bleDeviceRef.current.gatt.disconnect();
        } catch {
          // ignore cleanup disconnect error
        }
      }
    };
  }, []);

  const sendCommand = useCallback(
    async (cmd: SumoWebCmd) => {
      const safeSpeed = clampSumoSpeed(speed);
      const packet = formatSumoWebPacket(cmd, safeSpeed);
      setActiveCmd(cmd);

      const tx = bleTxRef.current;
      if (tx && bleConnected) {
        try {
          const encoded = new TextEncoder().encode(packet);
          if (tx.writeValueWithoutResponse) {
            await tx.writeValueWithoutResponse(encoded);
          } else if (tx.writeValueWithResponse) {
            await tx.writeValueWithResponse(encoded);
          } else if (tx.writeValue) {
            await tx.writeValue(encoded);
          }
          appendLog(
            'tx',
            `${isEs ? 'Enviado' : 'Sent'}: ${packet} (${Math.round(safeSpeed * 100)}%)`,
          );
          return;
        } catch (err) {
          appendLog(
            'error',
            err instanceof Error
              ? err.message
              : isEs
                ? 'Error al enviar orden BLE'
                : 'Failed to send BLE command',
          );
          return;
        }
      }

      if (demoMode) {
        appendLog('tx', `Demo → ${packet} (${Math.round(safeSpeed * 100)}%)`);
      } else {
        appendLog(
          'error',
          isEs
            ? 'Bluetooth no conectado. Conecta tu Sumobot o activa Modo Demo.'
            : 'Bluetooth not connected. Connect your Sumobot or enable Demo Mode.',
        );
      }
    },
    [appendLog, bleConnected, demoMode, isEs, speed],
  );

  // Keyboard shortcuts (Arrows / WASD + Space = STOP)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      const mapped = mapKeyToSumoWebCmd(e.key);
      if (!mapped) return;
      e.preventDefault();
      if (!e.repeat) {
        void sendCommand(mapped);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sendCommand]);

  const connectGattDevice = useCallback(async (device: BleDeviceLike) => {
    const server = await device.gatt?.connect();
    if (!server) throw new Error('GATT server unavailable');
    const service = await server.getPrimaryService(SUMO_WEB_UART_SERVICE);
    const txChar = await service.getCharacteristic(SUMO_WEB_UART_TX_CHAR);
    bleTxRef.current = txChar;
    setBleConnected(true);
    setBleDeviceName(device.name || SUMO_WEB_BLE_NAME);
    setDemoMode(false);
  }, []);

  const handleToggleBle = async () => {
    if (bleConnected) {
      manualDisconnectRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      try {
        bleDeviceRef.current?.gatt?.disconnect();
      } catch {
        // ignore
      }
      bleTxRef.current = null;
      bleDeviceRef.current = null;
      setBleConnected(false);
      setBleDeviceName(null);
      setActiveCmd(null);
      appendLog('info', isEs ? 'Bluetooth desconectado.' : 'Bluetooth disconnected.');
      return;
    }

    const nav = navigator as NavigatorBluetoothLike;
    if (!nav.bluetooth) {
      setBleSupported(false);
      return;
    }

    manualDisconnectRef.current = false;
    setBleConnecting(true);
    try {
      const device = await nav.bluetooth.requestDevice({
        filters: [{ services: [SUMO_WEB_UART_SERVICE] }],
      });
      bleDeviceRef.current = device;

      device.addEventListener('gattserverdisconnected', () => {
        bleTxRef.current = null;
        setBleConnected(false);
        setActiveCmd(null);
        appendLog('error', isEs ? 'BLE desconectado.' : 'BLE disconnected.');
        if (!manualDisconnectRef.current) {
          reconnectTimerRef.current = window.setTimeout(() => {
            if (!bleDeviceRef.current || manualDisconnectRef.current) return;
            void connectGattDevice(bleDeviceRef.current)
              .then(() => {
                appendLog('info', isEs ? 'BLE reconectado.' : 'BLE reconnected.');
              })
              .catch(() => {
                appendLog('error', isEs ? 'Error reconectando BLE.' : 'BLE reconnect failed.');
              });
          }, 2000);
        }
      });

      await connectGattDevice(device);
      appendLog(
        'info',
        `${isEs ? 'Conectado a' : 'Connected to'} ${device.name || SUMO_WEB_BLE_NAME}`,
      );
    } catch (err) {
      appendLog(
        'error',
        err instanceof Error ? err.message : isEs ? 'Error BLE.' : 'BLE error.',
      );
    } finally {
      setBleConnecting(false);
    }
  };

  const handleUploadFirmwareUsb = async () => {
    setUploadingUsb(true);
    setUsbStatus(null);
    const client = new WebSerialCircuitPythonClient();
    try {
      if (isWorkspaceSerialConnected && onReleaseWorkspaceSerial) {
        await onReleaseWorkspaceSerial();
      }
      await client.connect();
      await client.uploadAndRunCodePy(SUMOBOT_BLE_PY, 'code.py');
      setUsbStatus({
        kind: 'ok',
        text: isEs
          ? `¡Listo! sumobot_ble.py cargado. Deja el Sumobot quieto 4s mientras calibra y luego conecta "${SUMO_WEB_BLE_NAME}".`
          : `Done! sumobot_ble.py uploaded. Keep the Sumobot still for 4s while calibrating, then connect "${SUMO_WEB_BLE_NAME}".`,
      });
    } catch (err) {
      setUsbStatus({
        kind: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      try {
        await client.disconnect();
      } catch {
        // ignore cleanup
      }
      setUploadingUsb(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(SUMOBOT_BLE_PY);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const visual = getSumoWebVisualState(activeCmd, lang);
  const currentPacket = activeCmd ? formatSumoWebPacket(activeCmd, speed) : `S,${speed.toFixed(2)}`;
  const friendlyUsbErr =
    usbStatus?.kind === 'err' ? explainFriendlyError(usbStatus.text, lang) : null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <div className="max-w-6xl mx-auto px-5 py-6 md:px-8 md:py-8 space-y-6">
        {/* Clean Friendly Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {isEs ? 'Control Bluetooth del Sumobot' : 'Sumobot Bluetooth Control'}
              </h1>
              <HelpTip
                align="left"
                placement="bottom"
                lang={lang}
                title={isEs ? '¿Cómo funciona el Control Bluetooth?' : 'How does Bluetooth Control work?'}
                body={
                  isEs
                    ? 'Controla tu Sumobot sin cables con los botones o con las flechas del teclado. El robot usa su giroscopio para avanzar recto y girar 90 grados.'
                    : 'Drive your Sumobot wirelessly using the directional pad or keyboard arrows. The robot uses its gyro to drive straight and turn 90 degrees.'
                }
              />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? 'Maneja tu robot en vivo con botones, teclado y velocidad regulable.'
                : 'Drive your robot live with on-screen buttons, keyboard keys, and speed control.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDemoMode((d) => !d)}
              disabled={bleConnected}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                demoMode && !bleConnected
                  ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              } disabled:opacity-50`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isEs ? 'Modo Demo' : 'Demo Mode'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleUploadFirmwareUsb()}
              disabled={uploadingUsb}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Usb className="w-4 h-4 text-sky-600" />
              <span>
                {uploadingUsb
                  ? isEs
                    ? 'Subiendo…'
                    : 'Uploading…'
                  : isEs
                    ? 'Subir programa por USB'
                    : 'Upload via USB'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleBle()}
              disabled={bleConnecting || !bleSupported}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                bleConnected
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50'
              }`}
            >
              <Bluetooth className="w-4 h-4" />
              <span>
                {bleConnecting
                  ? isEs
                    ? 'Buscando…'
                    : 'Scanning…'
                  : bleConnected
                    ? `${isEs ? 'Desconectar' : 'Disconnect'} (${bleDeviceName})`
                    : isEs
                      ? 'Conectar Bluetooth'
                      : 'Connect Bluetooth'}
              </span>
            </button>
          </div>
        </header>

        {usbStatus && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              usbStatus.kind === 'ok'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
            }`}
          >
            <div className="font-medium">{usbStatus.text}</div>
            {friendlyUsbErr && (
              <div className="mt-1 text-rose-800 dark:text-rose-300">
                <strong>{friendlyUsbErr.title}:</strong> {friendlyUsbErr.hint}
              </div>
            )}
          </div>
        )}

        {/* Main 12-Col Cockpit */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Hardware-Inspired Tactile Controller Console */}
          <section className="lg:col-span-7 bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 overflow-hidden shadow-sm">
            {/* Top Status & Virtual NeoPixel Bar */}
            <div className="px-6 py-4 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  aria-label={visual.label}
                  className="w-10 h-10 rounded-full border-2 border-slate-700 shrink-0 transition-all duration-150"
                  style={{
                    backgroundColor: visual.ledHex,
                    boxShadow: visual.ledShadow,
                  }}
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{visual.label}</div>
                  <div className="text-xs text-slate-400 truncate">
                    {bleConnected
                      ? `${isEs ? 'Conectado a' : 'Connected to'} ${bleDeviceName}`
                      : demoMode
                        ? isEs
                          ? 'Modo Demo listo · usa botones o teclado'
                          : 'Demo Mode ready · use buttons or keyboard'
                        : isEs
                          ? 'Desconectado · conecta BLE o activa Modo Demo'
                          : 'Disconnected · connect BLE or enable Demo Mode'}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[11px] text-slate-400">
                  {isEs ? 'Orden enviada' : 'Last command'}
                </div>
                <div className="font-mono text-base font-bold tabular-nums text-sky-400">
                  {currentPacket}
                </div>
              </div>
            </div>

            {/* Ergonomic D-Pad Stage */}
            <div className="px-6 py-7 flex flex-col items-center justify-center">
              <div className="w-full max-w-[420px] grid grid-cols-3 gap-3">
                <div aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => void sendCommand('F')}
                  aria-label={isEs ? 'Avanzar (F)' : 'Forward (F)'}
                  className={`min-h-[84px] rounded-2xl border border-b-4 font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all active:translate-y-0.5 active:border-b-2 ${
                    activeCmd === 'F'
                      ? 'bg-emerald-600 border-emerald-400 border-b-emerald-800 text-white shadow-lg shadow-emerald-950/50'
                      : 'bg-slate-800 border-slate-700 border-b-slate-950 text-slate-100 hover:bg-slate-750 hover:border-emerald-500/60'
                  }`}
                >
                  <ArrowUp className="w-5 h-5" />
                  <span>{isEs ? 'Avanzar' : 'Forward'}</span>
                  <span className="font-mono text-[10px] text-slate-300/75">W / ↑</span>
                </button>
                <div aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => void sendCommand('L')}
                  aria-label={isEs ? 'Girar 90° izquierda (L)' : 'Turn 90° left (L)'}
                  className={`min-h-[84px] rounded-2xl border border-b-4 font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all active:translate-y-0.5 active:border-b-2 ${
                    activeCmd === 'L'
                      ? 'bg-sky-600 border-sky-400 border-b-sky-800 text-white shadow-lg shadow-sky-950/50'
                      : 'bg-slate-800 border-slate-700 border-b-slate-950 text-slate-100 hover:border-sky-500/60'
                  }`}
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span>{isEs ? 'Izq. 90°' : 'Left 90°'}</span>
                  <span className="font-mono text-[10px] text-slate-300/75">A / ←</span>
                </button>

                <button
                  type="button"
                  onClick={() => void sendCommand('S')}
                  aria-label="STOP (S)"
                  className={`min-h-[84px] rounded-2xl border border-b-4 font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all active:translate-y-0.5 active:border-b-2 ${
                    activeCmd === 'S'
                      ? 'bg-amber-400 border-amber-300 border-b-amber-600 text-slate-950 shadow-lg'
                      : 'bg-amber-500/15 border-amber-500/40 border-b-amber-700/60 text-amber-300 hover:bg-amber-500/25'
                  }`}
                >
                  <OctagonX className="w-5 h-5" />
                  <span>STOP</span>
                  <span className="font-mono text-[10px] opacity-75">{isEs ? 'Espacio' : 'Space'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void sendCommand('R')}
                  aria-label={isEs ? 'Girar 90° derecha (R)' : 'Turn 90° right (R)'}
                  className={`min-h-[84px] rounded-2xl border border-b-4 font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all active:translate-y-0.5 active:border-b-2 ${
                    activeCmd === 'R'
                      ? 'bg-sky-600 border-sky-400 border-b-sky-800 text-white shadow-lg shadow-sky-950/50'
                      : 'bg-slate-800 border-slate-700 border-b-slate-950 text-slate-100 hover:border-sky-500/60'
                  }`}
                >
                  <ArrowRight className="w-5 h-5" />
                  <span>{isEs ? 'Der. 90°' : 'Right 90°'}</span>
                  <span className="font-mono text-[10px] text-slate-300/75">D / →</span>
                </button>

                <div aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => void sendCommand('B')}
                  aria-label={isEs ? 'Retroceder (B)' : 'Backward (B)'}
                  className={`min-h-[84px] rounded-2xl border border-b-4 font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all active:translate-y-0.5 active:border-b-2 ${
                    activeCmd === 'B'
                      ? 'bg-rose-600 border-rose-400 border-b-rose-800 text-white shadow-lg shadow-rose-950/50'
                      : 'bg-slate-800 border-slate-700 border-b-slate-950 text-slate-100 hover:border-rose-500/60'
                  }`}
                >
                  <ArrowDown className="w-5 h-5" />
                  <span>{isEs ? 'Retroceder' : 'Backward'}</span>
                  <span className="font-mono text-[10px] text-slate-300/75">S / ↓</span>
                </button>
                <div aria-hidden="true" />
              </div>
            </div>

            {/* Speed Selector Bar */}
            <div className="px-6 py-4 bg-slate-950/60 border-t border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="sumoweb-speed"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                >
                  <Gauge className="w-4 h-4 text-sky-400" />
                  <span>{isEs ? 'Velocidad' : 'Speed'}</span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  {SPEED_OPTIONS.map((opt) => {
                    const active = Math.abs(speed - opt.value) < 0.01;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSpeed(opt.value)}
                        className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                          active
                            ? 'bg-sky-600 text-white font-semibold'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {isEs ? opt.labelEs : opt.labelEn} ({Math.round(opt.value * 100)}%)
                      </button>
                    );
                  })}
                  <span className="ml-2 font-mono text-sm font-bold tabular-nums text-sky-400">
                    {Math.round(speed * 100)}%
                  </span>
                </div>
              </div>
              <input
                id="sumoweb-speed"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>
          </section>

          {/* Right 5 Cols: 3-Step Robot Prep + Clean Recent Commands */}
          <div className="lg:col-span-5 space-y-5">
            {/* 3-Step Prep Card */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Cómo conectar tu Sumobot' : 'How to Connect Your Sumobot'}
                </h2>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  &quot;{SUMO_WEB_BLE_NAME}&quot;
                </span>
              </div>

              <ol className="space-y-3">
                {[
                  isEs
                    ? 'Sube sumobot_ble.py al Sumobot usando el botón "Subir programa por USB".'
                    : 'Upload sumobot_ble.py using the "Upload via USB" button.',
                  isEs
                    ? 'Déjalo quieto 4 segundos en la mesa mientras calibra el giroscopio.'
                    : 'Leave the robot still for 4 seconds while the gyro calibrates.',
                  isEs
                    ? 'Pulsa "Conectar Bluetooth" y elige Sumobot_BLE en Google Chrome o Edge.'
                    : 'Click "Connect Bluetooth" and select Sumobot_BLE in Chrome or Edge.',
                ].map((stepText, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
                    <span className="w-5 h-5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{stepText}</span>
                  </li>
                ))}
              </ol>

              {!bleSupported && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEs
                    ? 'Nota: este navegador no tiene Bluetooth web; puedes seguir probando el mando en Modo Demo.'
                    : 'Note: this browser lacks Web Bluetooth; you can still test everything in Demo Mode.'}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onOpenSnippetInEditor(SUMOBOT_BLE_PY, 'sumobot_ble.py')}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Ver sumobot_ble.py en Editor' : 'Open sumobot_ble.py'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCode ? (isEs ? 'Copiado' : 'Copied') : (isEs ? 'Copiar' : 'Copy')}</span>
                </button>
              </div>
            </section>

            {/* Clean Light-Themed Recent Commands List (max 5 rows, no black void) */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Últimas órdenes' : 'Recent commands'}
                </h2>
                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLogs([])}
                    className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Limpiar' : 'Clear'}</span>
                  </button>
                )}
              </div>

              {logs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  {isEs
                    ? 'Pulsa cualquier flecha del mando o usa tu teclado para probar las órdenes.'
                    : 'Press any direction button or arrow key to test commands.'}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {logs.map((entry) => (
                    <li
                      key={entry.id}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs font-mono"
                    >
                      <span
                        className={
                          entry.kind === 'error'
                            ? 'text-rose-600 dark:text-rose-400'
                            : entry.kind === 'tx'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-sky-700 dark:text-sky-300'
                        }
                      >
                        {entry.text}
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                        {entry.time}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
