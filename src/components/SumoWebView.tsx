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

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1.0] as const;

export const SumoWebView: React.FC<SumoWebViewProps> = ({
  lang,
  darkMode,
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

  // Log entries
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
    setLogs((prev) => [{ id, time, kind, text }, ...prev.slice(0, 49)]);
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
            `${isEs ? 'BLE enviado' : 'BLE sent'}: ${packet} (${Math.round(safeSpeed * 100)}%)`,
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
        appendLog('tx', `Demo: ${packet} (${Math.round(safeSpeed * 100)}%)`);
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

  // Keyboard shortcuts (Arrows / WASD + Space = STOP) when not typing in an input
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
      appendLog(
        'error',
        isEs
          ? 'Este navegador no soporta Web Bluetooth. Usa Google Chrome o Microsoft Edge.'
          : 'This browser does not support Web Bluetooth. Use Google Chrome or Microsoft Edge.',
      );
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
          ? `¡Listo! sumobot_ble.py cargado y ejecutándose. Deja el Sumobot quieto 4s mientras calibra el giroscopio y luego conecta "${SUMO_WEB_BLE_NAME}".`
          : `Done! sumobot_ble.py uploaded and running. Keep the Sumobot still for 4s while the gyro calibrates, then connect "${SUMO_WEB_BLE_NAME}".`,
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
      <div className="max-w-7xl mx-auto px-5 py-6 md:px-8 md:py-7 space-y-6">
        {/* Clean Editorial Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>{isEs ? 'Control remoto inalámbrico' : 'Wireless Remote Control'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">BLE &quot;{SUMO_WEB_BLE_NAME}&quot;</span>
              <span aria-hidden="true">·</span>
              <span>{isEs ? 'PDI + giros 90°' : 'PID + 90° turns'}</span>
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                {isEs ? 'Control Web del Sumobot (BLE)' : 'Sumobot Web Control (BLE)'}
              </h1>
              <HelpTip
                align="left"
                title={isEs ? '¿Cómo funciona el Control BLE?' : 'How does BLE Control work?'}
                body={
                  isEs
                    ? 'Maneja el Sumobot sin cables desde Chrome o Edge usando Bluetooth. El robot usa su giroscopio para avanzar recto y girar 90 grados exactos.'
                    : 'Drive the Sumobot wirelessly from Chrome or Edge using Bluetooth. The robot uses its gyroscope to drive straight and perform crisp 90-degree turns.'
                }
              />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? 'Maneja tu Sumobot en tiempo real con dirección, velocidad ajustable y LED virtual sincronizado.'
                : 'Control your Sumobot live with directional pad, adjustable speed, and synced NeoPixel status LED.'}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDemoMode((d) => !d)}
                disabled={bleConnected}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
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
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Usb className="w-4 h-4 text-sky-600" />
                <span>
                  {uploadingUsb
                    ? isEs
                      ? 'Subiendo…'
                      : 'Uploading…'
                    : isEs
                      ? 'Subir sumobot_ble.py por USB'
                      : 'Upload sumobot_ble.py via USB'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleBle()}
                disabled={bleConnecting || !bleSupported}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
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
            {!bleSupported && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                {isEs
                  ? 'Web Bluetooth requiere Google Chrome, Edge u Opera (el Modo Demo sigue funcionando).'
                  : 'Web Bluetooth requires Google Chrome, Edge, or Opera (Demo Mode still works).'}
              </p>
            )}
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

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (6 cols): Unified Tactile Hardware Controller */}
          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {/* Virtual NeoPixel LED + Packet Readout Strip */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  aria-label={visual.label}
                  className="w-11 h-11 rounded-full border-2 border-slate-300 dark:border-slate-700 shrink-0 transition-all duration-150"
                  style={{
                    backgroundColor: visual.ledHex,
                    boxShadow: visual.ledShadow,
                  }}
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {isEs ? 'LED NeoPixel Virtual y Estado' : 'Virtual NeoPixel LED & State'}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {visual.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {bleConnected
                      ? `${isEs ? 'Bluetooth activo:' : 'Bluetooth active:'} ${bleDeviceName}`
                      : demoMode
                        ? isEs
                          ? 'Modo Demo · botones o teclado (Flechas / WASD + Espacio)'
                          : 'Demo Mode · buttons or keyboard (Arrows / WASD + Space)'
                        : isEs
                          ? 'Desconectado · conecta BLE o activa Modo Demo'
                          : 'Disconnected · connect BLE or enable Demo Mode'}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                  {isEs ? 'Paquete UART' : 'UART Packet'}
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-slate-200">
                  {currentPacket}
                </div>
              </div>
            </div>

            {/* Tactile Directional Pad */}
            <div className="p-6 flex flex-col items-center justify-center">
              <div className="w-full max-w-[340px] rounded-2xl bg-slate-100/80 dark:bg-slate-950/70 p-4 border border-slate-200/70 dark:border-slate-800 grid grid-cols-3 gap-2.5">
                <div aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => void sendCommand('F')}
                  aria-label={isEs ? 'Avanzar (F)' : 'Forward (F)'}
                  className={`min-h-[68px] rounded-xl border font-semibold text-xs flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    activeCmd === 'F'
                      ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm ring-2 ring-emerald-400/40'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:border-emerald-500'
                  }`}
                >
                  <ArrowUp className="w-5 h-5" />
                  <span>{isEs ? 'Avanzar' : 'Forward'}</span>
                  <span className="font-mono text-[10px] opacity-60">W / ↑</span>
                </button>
                <div aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => void sendCommand('L')}
                  aria-label={isEs ? 'Girar 90° izquierda (L)' : 'Turn 90° left (L)'}
                  className={`min-h-[68px] rounded-xl border font-semibold text-xs flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    activeCmd === 'L'
                      ? 'bg-sky-600 border-sky-500 text-white shadow-sm ring-2 ring-sky-400/40'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-sky-400 hover:bg-sky-50/50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:border-sky-500'
                  }`}
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span>{isEs ? 'Izq. 90°' : 'Left 90°'}</span>
                  <span className="font-mono text-[10px] opacity-60">A / ←</span>
                </button>

                <button
                  type="button"
                  onClick={() => void sendCommand('S')}
                  aria-label="STOP (S)"
                  className={`min-h-[68px] rounded-xl border font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    activeCmd === 'S'
                      ? 'bg-amber-500 border-amber-400 text-slate-950 shadow-sm ring-2 ring-amber-300/50'
                      : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/60'
                  }`}
                >
                  <OctagonX className="w-5 h-5" />
                  <span>STOP</span>
                  <span className="font-mono text-[10px] opacity-70">{isEs ? 'Espacio' : 'Space'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void sendCommand('R')}
                  aria-label={isEs ? 'Girar 90° derecha (R)' : 'Turn 90° right (R)'}
                  className={`min-h-[68px] rounded-xl border font-semibold text-xs flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    activeCmd === 'R'
                      ? 'bg-sky-600 border-sky-500 text-white shadow-sm ring-2 ring-sky-400/40'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-sky-400 hover:bg-sky-50/50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:border-sky-500'
                  }`}
                >
                  <ArrowRight className="w-5 h-5" />
                  <span>{isEs ? 'Der. 90°' : 'Right 90°'}</span>
                  <span className="font-mono text-[10px] opacity-60">D / →</span>
                </button>

                <div aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => void sendCommand('B')}
                  aria-label={isEs ? 'Retroceder (B)' : 'Backward (B)'}
                  className={`min-h-[68px] rounded-xl border font-semibold text-xs flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    activeCmd === 'B'
                      ? 'bg-rose-600 border-rose-500 text-white shadow-sm ring-2 ring-rose-400/40'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-rose-400 hover:bg-rose-50/50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:border-rose-500'
                  }`}
                >
                  <ArrowDown className="w-5 h-5" />
                  <span>{isEs ? 'Retroceder' : 'Backward'}</span>
                  <span className="font-mono text-[10px] opacity-60">S / ↓</span>
                </button>
                <div aria-hidden="true" />
              </div>
            </div>

            {/* Speed Control Footer Strip */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="sumoweb-speed"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {isEs ? 'Velocidad del Sumobot' : 'Sumobot Speed'}
                </label>
                <div className="flex items-center gap-1.5">
                  {SPEED_PRESETS.map((preset) => {
                    const active = Math.abs(speed - preset) < 0.01;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSpeed(preset)}
                        className={`px-2 py-0.5 text-[11px] font-mono rounded-md transition-colors ${
                          active
                            ? 'bg-sky-600 text-white font-semibold'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {Math.round(preset * 100)}%
                      </button>
                    );
                  })}
                  <span className="ml-2 font-mono text-sm font-bold tabular-nums text-sky-700 dark:text-sky-300">
                    {Math.round(speed * 100)}% ({speed.toFixed(2)})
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
                className="w-full accent-sky-600"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                <span>10% ({isEs ? 'Suave' : 'Gentle'})</span>
                <span>50%</span>
                <span>100% ({isEs ? 'Máx' : 'Max'})</span>
              </div>
            </div>
          </section>

          {/* Right Column (6 cols): 3-Step Guide + BLE Log */}
          <div className="lg:col-span-6 space-y-6">
            {/* Quick Setup + Code Access */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Preparar tu Sumobot físico' : 'Prepare Your Physical Sumobot'}
                </h2>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  BLE: &quot;{SUMO_WEB_BLE_NAME}&quot;
                </span>
              </div>

              <ol className="space-y-3">
                {[
                  isEs
                    ? 'Sube sumobot_ble.py como code.py a tu IdeaBoard por USB.'
                    : 'Upload sumobot_ble.py as code.py to your IdeaBoard via USB.',
                  isEs
                    ? 'Deja el robot quieto 4 segundos mientras calibra el giroscopio (LED rojo → verde).'
                    : 'Keep the robot still for 4 seconds while calibrating the gyro (red → green LED).',
                  isEs
                    ? 'Pulsa "Conectar Bluetooth", elige Sumobot_BLE y maneja con las flechas o teclado.'
                    : 'Click "Connect Bluetooth", select Sumobot_BLE, and drive with the pad or keyboard.',
                ].map((stepText, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
                    <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{stepText}</span>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onOpenSnippetInEditor(SUMOBOT_BLE_PY, 'sumobot_ble.py')}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Abrir sumobot_ble.py en Editor' : 'Open sumobot_ble.py in Editor'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCode ? (isEs ? 'Copiado' : 'Copied') : (isEs ? 'Copiar código' : 'Copy code')}</span>
                </button>
              </div>
            </section>

            {/* Command Log */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isEs ? 'Registro de comandos BLE' : 'BLE Command Log'}
                </h2>
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Limpiar' : 'Clear'}</span>
                </button>
              </div>
              <div
                className={`h-60 overflow-y-auto rounded-lg p-3 font-mono text-[11px] space-y-1.5 ${
                  darkMode ? 'bg-slate-950 text-slate-200' : 'bg-slate-900 text-slate-100'
                }`}
              >
                {logs.length === 0 ? (
                  <div className="text-slate-400 leading-relaxed">
                    {isEs
                      ? 'Pulsa ↑ ↓ ← → o STOP para ver los paquetes enviados al Sumobot.'
                      : 'Press ↑ ↓ ← → or STOP to see packets sent to the Sumobot.'}
                  </div>
                ) : (
                  logs.map((entry) => (
                    <div
                      key={entry.id}
                      className={
                        entry.kind === 'error'
                          ? 'text-rose-400'
                          : entry.kind === 'tx'
                            ? 'text-emerald-400'
                            : 'text-sky-300'
                      }
                    >
                      <span className="text-slate-500 mr-1.5">[{entry.time}]</span>
                      {entry.text}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
