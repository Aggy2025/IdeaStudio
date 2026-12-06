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
  RotateCcw,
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
  stepSumoWebArenaPreview,
  type SumoWebCmd,
  type SumoWebPose,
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
  const [pose, setPose] = useState<SumoWebPose>({ x: 0, y: 0, headingDeg: -90 });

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

  // Smooth Dojo preview physics
  useEffect(() => {
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      if (activeCmd && activeCmd !== 'S') {
        setPose((prev) => stepSumoWebArenaPreview(prev, activeCmd, speed, dt));
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [activeCmd, speed]);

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
        appendLog(
          'tx',
          `${isEs ? 'Demo' : 'Demo'}: ${packet} (${Math.round(safeSpeed * 100)}%)`,
        );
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

  const connectGattDevice = useCallback(
    async (device: BleDeviceLike) => {
      const server = await device.gatt?.connect();
      if (!server) throw new Error('GATT server unavailable');
      const service = await server.getPrimaryService(SUMO_WEB_UART_SERVICE);
      const txChar = await service.getCharacteristic(SUMO_WEB_UART_TX_CHAR);
      bleTxRef.current = txChar;
      setBleConnected(true);
      setBleDeviceName(device.name || SUMO_WEB_BLE_NAME);
      setDemoMode(false);
    },
    [],
  );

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
  const friendlyUsbErr =
    usbStatus?.kind === 'err' ? explainFriendlyError(usbStatus.text, lang) : null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100">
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
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? 'Maneja tu Sumobot en tiempo real con dirección, velocidad y LED virtual sincronizado.'
                : 'Control your Sumobot live with directional pad, speed slider, and synced NeoPixel status LED.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDemoMode((d) => !d)}
              disabled={bleConnected}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                demoMode && !bleConnected
                  ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              } disabled:opacity-50`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isEs ? 'Modo Demo' : 'Demo Mode'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleBle()}
              disabled={bleConnecting || !bleSupported}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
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

            <button
              type="button"
              onClick={() => void handleUploadFirmwareUsb()}
              disabled={uploadingUsb}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap disabled:opacity-50"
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
          </div>
        </div>

        {!bleSupported && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {isEs
              ? 'Tu navegador no soporta Web Bluetooth. Usa Google Chrome, Edge u Opera para conectarte al Sumobot (el Modo Demo sigue funcionando aquí).'
              : 'Web Bluetooth is not supported in this browser. Use Google Chrome, Edge, or Opera to connect to a real Sumobot (Demo Mode still works here).'}
          </div>
        )}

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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column (6 cols): LED Virtual + D-Pad + Speed Slider */}
          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-6">
            {/* Virtual NeoPixel LED + Status */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <div
                aria-label={visual.label}
                className="w-14 h-14 rounded-full border-2 border-slate-400 dark:border-slate-600 shrink-0 transition-all duration-150"
                style={{
                  backgroundColor: visual.ledHex,
                  boxShadow: visual.ledShadow,
                }}
              />
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEs ? 'LED NeoPixel Virtual y Estado' : 'Virtual NeoPixel LED & State'}
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {visual.label}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {bleConnected
                    ? `${isEs ? 'Bluetooth activo:' : 'Bluetooth active:'} ${bleDeviceName}`
                    : demoMode
                      ? isEs
                        ? 'Modo Demo activo · prueba botones o teclado (Flechas / WASD + Espacio)'
                        : 'Demo Mode active · test buttons or keyboard (Arrows / WASD + Space)'
                      : isEs
                        ? 'Desconectado · conecta BLE o activa Modo Demo'
                        : 'Disconnected · connect BLE or enable Demo Mode'}
                </div>
              </div>
            </div>

            {/* Directional Pad */}
            <div className="max-w-sm mx-auto space-y-3">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void sendCommand('F')}
                  aria-label={isEs ? 'Avanzar (F)' : 'Forward (F)'}
                  className={`w-36 min-h-[56px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                    activeCmd === 'F'
                      ? 'bg-emerald-700 text-white ring-2 ring-emerald-400'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <ArrowUp className="w-5 h-5" />
                  <span>{isEs ? 'Avanzar' : 'Forward'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => void sendCommand('L')}
                  aria-label={isEs ? 'Girar 90° izquierda (L)' : 'Turn 90° left (L)'}
                  className={`min-h-[56px] rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-transform active:scale-95 ${
                    activeCmd === 'L'
                      ? 'bg-sky-700 text-white ring-2 ring-sky-400'
                      : 'bg-sky-600 hover:bg-sky-700 text-white'
                  }`}
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span>{isEs ? 'Izq. 90°' : 'Left 90°'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void sendCommand('S')}
                  aria-label="STOP (S)"
                  className={`min-h-[56px] rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-transform active:scale-95 ${
                    activeCmd === 'S'
                      ? 'bg-amber-600 text-white ring-2 ring-amber-300'
                      : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                  }`}
                >
                  <OctagonX className="w-4 h-4" />
                  <span>STOP</span>
                </button>

                <button
                  type="button"
                  onClick={() => void sendCommand('R')}
                  aria-label={isEs ? 'Girar 90° derecha (R)' : 'Turn 90° right (R)'}
                  className={`min-h-[56px] rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-transform active:scale-95 ${
                    activeCmd === 'R'
                      ? 'bg-sky-700 text-white ring-2 ring-sky-400'
                      : 'bg-sky-600 hover:bg-sky-700 text-white'
                  }`}
                >
                  <span>{isEs ? 'Der. 90°' : 'Right 90°'}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void sendCommand('B')}
                  aria-label={isEs ? 'Retroceder (B)' : 'Backward (B)'}
                  className={`w-36 min-h-[56px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                    activeCmd === 'B'
                      ? 'bg-rose-700 text-white ring-2 ring-rose-400'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  <ArrowDown className="w-5 h-5" />
                  <span>{isEs ? 'Retroceder' : 'Backward'}</span>
                </button>
              </div>
            </div>

            {/* Speed Slider */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sumoweb-speed"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {isEs ? 'Velocidad del Sumobot' : 'Sumobot Speed'}
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-sky-700 dark:text-sky-300">
                  {Math.round(speed * 100)}% ({speed.toFixed(2)})
                </span>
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
                <span>10% (Suave)</span>
                <span>50%</span>
                <span>100% (Máx)</span>
              </div>
            </div>
          </section>

          {/* Right Column (6 cols): Dojo Preview + 3-Step Guide + BLE Log */}
          <div className="lg:col-span-6 space-y-5">
            {/* Dojo Preview */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 md:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {isEs ? 'Vista previa en el Dojo' : 'Dojo Motion Preview'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isEs
                      ? 'Simulación instantánea de cómo responde el Sumobot y su LED.'
                      : 'Instant preview of how the Sumobot and its NeoPixel LED respond.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPose({ x: 0, y: 0, headingDeg: -90 });
                    setActiveCmd('S');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Centrar' : 'Center'}</span>
                </button>
              </div>

              <div className="flex items-center justify-center">
                <svg
                  viewBox="-55 -55 110 110"
                  className="w-52 h-52 rounded-xl bg-slate-950 border border-slate-800"
                  aria-label="Sumobot BLE Preview"
                >
                  <circle cx="0" cy="0" r="45" fill="#111827" stroke="#f8fafc" strokeWidth="4.5" />
                  <circle cx="0" cy="0" r="42.5" fill="none" stroke="#1e293b" strokeWidth="0.5" />
                  <line x1="-6" y1="0" x2="6" y2="0" stroke="#334155" strokeWidth="0.8" />
                  <line x1="0" y1="-6" x2="0" y2="6" stroke="#334155" strokeWidth="0.8" />
                  <g transform={`translate(${pose.x}, ${pose.y}) rotate(${pose.headingDeg})`}>
                    <rect
                      x="-7"
                      y="-7"
                      width="14"
                      height="14"
                      rx="2.5"
                      fill="#0f172a"
                      stroke="#38bdf8"
                      strokeWidth="1.4"
                    />
                    <rect x="-5" y="-8.5" width="10" height="2" rx="0.7" fill="#475569" />
                    <rect x="-5" y="6.5" width="10" height="2" rx="0.7" fill="#475569" />
                    <rect x="6" y="-5" width="2" height="10" rx="0.5" fill="#38bdf8" />
                    <circle cx="-1" cy="0" r="2.6" fill={visual.ledHex} />
                  </g>
                </svg>
              </div>
            </section>

            {/* Quick Setup + Code Access */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 md:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Preparar tu Sumobot físico' : 'Prepare Your Physical Sumobot'}
                </h2>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  BLE: "{SUMO_WEB_BLE_NAME}"
                </span>
              </div>
              <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside">
                <li>
                  {isEs
                    ? 'Sube sumobot_ble.py como code.py a tu IdeaBoard por USB.'
                    : 'Upload sumobot_ble.py as code.py to your IdeaBoard via USB.'}
                </li>
                <li>
                  {isEs
                    ? 'Deja el robot quieto 4 segundos mientras calibra el giroscopio (LED rojo → verde).'
                    : 'Keep the robot still for 4 seconds while calibrating the gyro (red → green LED).'}
                </li>
                <li>
                  {isEs
                    ? 'Pulsa "Conectar Bluetooth", elige Sumobot_BLE y maneja con las flechas o teclado.'
                    : 'Click "Connect Bluetooth", select Sumobot_BLE, and drive with the pad or keyboard.'}
                </li>
              </ol>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenSnippetInEditor(SUMOBOT_BLE_PY, 'sumobot_ble.py')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Abrir sumobot_ble.py en Editor' : 'Open sumobot_ble.py in Editor'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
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
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEs ? 'Registro de comandos BLE' : 'BLE Command Log'}
                </h2>
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{isEs ? 'Limpiar' : 'Clear'}</span>
                </button>
              </div>
              <div
                className={`h-32 overflow-y-auto rounded-lg p-2.5 font-mono text-[11px] space-y-1 ${
                  darkMode ? 'bg-slate-950 text-slate-200' : 'bg-slate-900 text-slate-100'
                }`}
              >
                {logs.length === 0 ? (
                  <div className="text-slate-400">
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
