import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bluetooth,
  Camera,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  OctagonX,
  Pause,
  Play,
  SlidersHorizontal,
  Usb,
  VideoOff,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { explainFriendlyError } from '../core/pedagogy/learningHelpers';
import { WebSerialCircuitPythonClient } from '../core/serial/webSerialClient';
import {
  SUMOIA_BLE_NAME,
  SUMOIA_CLASSES,
  SUMOIA_DEFAULT_MODEL_URL,
  SUMOIA_FIRMWARES,
  SUMOIA_STATEMACHINE_PY,
  SUMOIA_TEACHABLE_TRAIN_URL,
  SUMOIA_UART_SERVICE,
  SUMOIA_UART_TX_CHAR,
  getSumoIaClassUi,
  normalizeTeachableModelUrl,
  pickBestSumoPrediction,
  type SumoIaCommand,
  type SumoIaFirmwareOption,
  type SumoIaPredictionEntry,
} from '../core/sumoia/sumoIaProtocol';
import { HelpTip } from './HelpTip';

interface TmImageModelLike {
  predict(input: HTMLCanvasElement): Promise<SumoIaPredictionEntry[]>;
  getTotalClasses?: () => number;
}

interface TmImageWebcamLike {
  canvas: HTMLCanvasElement;
  setup(): Promise<void>;
  play(): Promise<void>;
  update(): void;
  stop(): void;
}

interface TmImageGlobal {
  load(modelUrl: string, metadataUrl: string): Promise<TmImageModelLike>;
  Webcam: new (width: number, height: number, flip: boolean) => TmImageWebcamLike;
}

interface BleCharacteristicLike {
  writeValueWithResponse?(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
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
      acceptAllDevices?: boolean;
      filters?: Array<{ services?: string[]; namePrefix?: string }>;
      optionalServices?: string[];
    }): Promise<BleDeviceLike>;
  };
}

interface SumoIaLogEntry {
  id: number;
  time: string;
  text: string;
  kind: 'info' | 'tx' | 'error';
}

interface SumoIaViewProps {
  lang: LangCode;
  darkMode: boolean;
  isWorkspaceSerialConnected?: boolean;
  onReleaseWorkspaceSerial?: () => Promise<void>;
  onOpenSnippetInEditor: (code: string, title: string) => void;
}

let tmRuntimePromise: Promise<TmImageGlobal> | null = null;

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if ((existing as HTMLScriptElement).dataset.loaded === '1') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Error cargando ${src}`)), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = '1';
      resolve();
    };
    script.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureTeachableMachineRuntime(): Promise<TmImageGlobal> {
  const win = window as unknown as { tmImage?: TmImageGlobal };
  if (win.tmImage) return win.tmImage;
  if (!tmRuntimePromise) {
    tmRuntimePromise = (async () => {
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.10.0/dist/tf.min.js');
      await loadScriptOnce(
        'https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8/dist/teachablemachine-image.min.js',
      );
      if (!win.tmImage) {
        throw new Error('Teachable Machine runtime unavailable');
      }
      return win.tmImage;
    })().catch((err) => {
      tmRuntimePromise = null;
      throw err;
    });
  }
  return tmRuntimePromise;
}

function renderCommandIcon(cmd: SumoIaCommand, className = 'w-4 h-4') {
  switch (cmd) {
    case 'AVANZAR':
      return <ArrowUp className={className} />;
    case 'DERECHA':
      return <ArrowRight className={className} />;
    case 'IZQUIERDA':
      return <ArrowLeft className={className} />;
    case 'STOP':
      return <OctagonX className={className} />;
  }
}

export const SumoIaView: React.FC<SumoIaViewProps> = ({
  lang,
  darkMode: _darkMode,
  isWorkspaceSerialConnected = false,
  onReleaseWorkspaceSerial,
  onOpenSnippetInEditor,
}) => {
  const isEs = lang === 'es';

  // Teachable Machine & camera state
  const [modelUrlInput, setModelUrlInput] = useState(SUMOIA_DEFAULT_MODEL_URL);
  const [showCustomUrl, setShowCustomUrl] = useState(false);
  const [modelState, setModelState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [modelErrorMsg, setModelErrorMsg] = useState<string | null>(null);
  const [minConfidencePct, setMinConfidencePct] = useState(80);
  const [autoSendBle, setAutoSendBle] = useState(true);
  const [cameraPaused, setCameraPaused] = useState(false);

  // Live predictions & active command
  const [predictions, setPredictions] = useState<SumoIaPredictionEntry[]>(() =>
    SUMOIA_CLASSES.map((c) => ({
      className: c,
      probability: c === 'STOP' ? 1 : 0,
    })),
  );
  const [activeCommand, setActiveCommand] = useState<SumoIaCommand>('STOP');
  const [topConfidence, setTopConfidence] = useState(1);

  // BLE connection state
  const [bleSupported, setBleSupported] = useState(true);
  const [bleConnecting, setBleConnecting] = useState(false);
  const [bleConnected, setBleConnected] = useState(false);
  const [bleDeviceName, setBleDeviceName] = useState<string | null>(null);

  // Firmware picker & USB upload state
  const [selectedFirmwareId, setSelectedFirmwareId] =
    useState<SumoIaFirmwareOption['id']>('ble_basico');
  const [uploadingUsb, setUploadingUsb] = useState(false);
  const [uploadingLib, setUploadingLib] = useState(false);
  const [usbStatus, setUsbStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedFirmware, setCopiedFirmware] = useState(false);

  // Activity feed (kept compact)
  const [logs, setLogs] = useState<SumoIaLogEntry[]>([]);

  const webcamMountRef = useRef<HTMLDivElement | null>(null);
  const tmModelRef = useRef<TmImageModelLike | null>(null);
  const tmWebcamRef = useRef<TmImageWebcamLike | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const bleDeviceRef = useRef<BleDeviceLike | null>(null);
  const bleCharRef = useRef<BleCharacteristicLike | null>(null);
  const lastSentCmdRef = useRef<SumoIaCommand | null>(null);
  const autoSendRef = useRef(autoSendBle);
  const minConfidenceRef = useRef(minConfidencePct / 100);
  const cameraPausedRef = useRef(cameraPaused);
  const logCounterRef = useRef(1);

  autoSendRef.current = autoSendBle;
  minConfidenceRef.current = minConfidencePct / 100;
  cameraPausedRef.current = cameraPaused;

  const selectedFirmware = useMemo(
    () =>
      SUMOIA_FIRMWARES.find((f) => f.id === selectedFirmwareId) ?? SUMOIA_FIRMWARES[0],
    [selectedFirmwareId],
  );

  const appendLog = useCallback((kind: SumoIaLogEntry['kind'], text: string) => {
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const id = logCounterRef.current++;
    setLogs((prev) => [{ id, time, kind, text }, ...prev.slice(0, 14)]);
  }, []);

  useEffect(() => {
    const nav = navigator as NavigatorBluetoothLike;
    setBleSupported(Boolean(nav.bluetooth));
  }, []);

  const sendBleCommand = useCallback(
    async (cmd: SumoIaCommand) => {
      const char = bleCharRef.current;
      if (!char) return;
      try {
        const bytes = new TextEncoder().encode(`${cmd}\n`);
        if (char.writeValueWithResponse) {
          await char.writeValueWithResponse(bytes);
        } else if (char.writeValueWithoutResponse) {
          await char.writeValueWithoutResponse(bytes);
        } else if (char.writeValue) {
          await char.writeValue(bytes);
        }
        appendLog('tx', `${isEs ? 'Enviado al robot' : 'Sent to robot'} → ${cmd}`);
      } catch (err) {
        appendLog(
          'error',
          err instanceof Error
            ? err.message
            : isEs
              ? 'Error al enviar comando BLE'
              : 'Failed to send BLE command',
        );
      }
    },
    [appendLog, isEs],
  );

  const stopCameraAndLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (tmWebcamRef.current) {
      try {
        tmWebcamRef.current.stop();
      } catch {
        // ignore stop errors
      }
      tmWebcamRef.current = null;
    }
    if (webcamMountRef.current) {
      webcamMountRef.current.innerHTML = '';
    }
    tmModelRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stopCameraAndLoop();
      if (bleDeviceRef.current?.gatt?.connected) {
        try {
          bleDeviceRef.current.gatt.disconnect();
        } catch {
          // ignore disconnect cleanup errors
        }
      }
    };
  }, [stopCameraAndLoop]);

  const handleTriggerPracticeCommand = useCallback(
    (cmd: SumoIaCommand) => {
      setActiveCommand(cmd);
      setTopConfidence(1);
      setPredictions(
        SUMOIA_CLASSES.map((c) => ({
          className: c,
          probability: c === cmd ? 1 : 0,
        })),
      );
      if (bleConnected && autoSendRef.current) {
        lastSentCmdRef.current = cmd;
        void sendBleCommand(cmd);
      } else {
        appendLog('info', `${isEs ? 'Prueba manual' : 'Manual test'} → ${cmd}`);
      }
    },
    [appendLog, bleConnected, isEs, sendBleCommand],
  );

  const handleLoadModelAndCamera = async () => {
    setModelErrorMsg(null);
    let urls: ReturnType<typeof normalizeTeachableModelUrl>;
    try {
      urls = normalizeTeachableModelUrl(modelUrlInput);
    } catch {
      setModelState('error');
      setModelErrorMsg(
        isEs
          ? 'Escribe una URL válida de Teachable Machine (ej. https://teachablemachine.withgoogle.com/models/xDaPhLJzn/).'
          : 'Enter a valid Teachable Machine model URL (e.g. https://teachablemachine.withgoogle.com/models/xDaPhLJzn/).',
      );
      return;
    }

    stopCameraAndLoop();
    setModelState('loading');
    setCameraPaused(false);

    try {
      const tmImage = await ensureTeachableMachineRuntime();
      const loadedModel = await tmImage.load(urls.modelJsonUrl, urls.metadataJsonUrl);
      const webcam = new tmImage.Webcam(480, 320, true);
      await webcam.setup();
      await webcam.play();

      tmModelRef.current = loadedModel;
      tmWebcamRef.current = webcam;

      if (webcamMountRef.current) {
        webcamMountRef.current.innerHTML = '';
        webcam.canvas.className = 'w-full h-full object-cover';
        webcamMountRef.current.appendChild(webcam.canvas);
      }

      setModelState('ready');
      appendLog('info', isEs ? 'Cámara y modelo listos.' : 'Camera & model ready.');

      const runFrame = async () => {
        const curModel = tmModelRef.current;
        const curCam = tmWebcamRef.current;
        if (!curModel || !curCam) return;

        if (!cameraPausedRef.current) {
          curCam.update();
          const preds = await curModel.predict(curCam.canvas);
          setPredictions(preds);
          const best = pickBestSumoPrediction(
            preds,
            minConfidenceRef.current,
            lastSentCmdRef.current,
          );
          if (best.resolvedCommand && best.meetsThreshold) {
            setActiveCommand(best.resolvedCommand);
          }
          setTopConfidence(best.topProbability);

          if (best.commandToSend) {
            lastSentCmdRef.current = best.commandToSend;
            if (autoSendRef.current && bleCharRef.current) {
              void sendBleCommand(best.commandToSend);
            }
          }
        }
        rafIdRef.current = requestAnimationFrame(() => {
          void runFrame();
        });
      };

      rafIdRef.current = requestAnimationFrame(() => {
        void runFrame();
      });
    } catch (err) {
      stopCameraAndLoop();
      setModelState('error');
      const msg = err instanceof Error ? err.message : String(err);
      setModelErrorMsg(
        isEs
          ? `No se pudo iniciar la cámara (${msg}). Puedes seguir probando con los botones manuales.`
          : `Could not start camera (${msg}). You can still test with the manual buttons below.`,
      );
      appendLog('error', msg);
    }
  };

  const handleToggleBle = async () => {
    if (bleConnected) {
      try {
        bleDeviceRef.current?.gatt?.disconnect();
      } catch {
        // ignore
      }
      bleCharRef.current = null;
      bleDeviceRef.current = null;
      setBleConnected(false);
      setBleDeviceName(null);
      lastSentCmdRef.current = null;
      appendLog('info', isEs ? 'Sumobot desconectado.' : 'Sumobot disconnected.');
      return;
    }

    const nav = navigator as NavigatorBluetoothLike;
    if (!nav.bluetooth) {
      setBleSupported(false);
      return;
    }

    setBleConnecting(true);
    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [SUMOIA_UART_SERVICE],
      });
      bleDeviceRef.current = device;
      device.addEventListener('gattserverdisconnected', () => {
        bleCharRef.current = null;
        setBleConnected(false);
        setBleDeviceName(null);
        lastSentCmdRef.current = null;
        appendLog('error', isEs ? 'Se perdió la conexión Bluetooth.' : 'Bluetooth connection lost.');
      });

      const server = await device.gatt?.connect();
      if (!server) throw new Error('GATT server unavailable');
      const service = await server.getPrimaryService(SUMOIA_UART_SERVICE);
      const txChar = await service.getCharacteristic(SUMOIA_UART_TX_CHAR);
      bleCharRef.current = txChar;
      setBleConnected(true);
      setBleDeviceName(device.name || SUMOIA_BLE_NAME);
      appendLog(
        'info',
        `${isEs ? 'Conectado a' : 'Connected to'} ${device.name || SUMOIA_BLE_NAME}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', msg);
    } finally {
      setBleConnecting(false);
    }
  };

  const handleUploadCodeToBoard = async (targetPath: 'code.py' | '/lib/statemachine.py') => {
    if (targetPath === 'code.py') setUploadingUsb(true);
    else setUploadingLib(true);
    setUsbStatus(null);

    const client = new WebSerialCircuitPythonClient();
    try {
      if (isWorkspaceSerialConnected && onReleaseWorkspaceSerial) {
        await onReleaseWorkspaceSerial();
      }
      await client.connect();
      if (targetPath === 'code.py') {
        await client.uploadAndRunCodePy(selectedFirmware.code, 'code.py');
        setUsbStatus({
          kind: 'ok',
          text: isEs
            ? `¡Listo! "${selectedFirmware.filename}" ejecutándose en el robot. Ya puedes conectar Bluetooth "${SUMOIA_BLE_NAME}".`
            : `Done! "${selectedFirmware.filename}" is running on the board. Connect Bluetooth to "${SUMOIA_BLE_NAME}".`,
        });
      } else {
        const result = await client.writeBoardFile('/lib/statemachine.py', SUMOIA_STATEMACHINE_PY);
        if (!result.saved) {
          setUsbStatus({
            kind: 'err',
            text:
              result.error ||
              (isEs
                ? 'CIRCUITPY está en modo solo-lectura. Usa "Abrir CIRCUITPY" en el Explorador.'
                : 'CIRCUITPY is read-only over USB. Use "Open CIRCUITPY" in Explorer.'),
          });
        } else {
          setUsbStatus({
            kind: 'ok',
            text: isEs
              ? 'Librería /lib/statemachine.py guardada en la placa.'
              : 'Library /lib/statemachine.py saved to the board.',
          });
        }
      }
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
      setUploadingLib(false);
    }
  };

  const handleCopyFirmware = async () => {
    try {
      await navigator.clipboard.writeText(selectedFirmware.code);
      setCopiedFirmware(true);
      window.setTimeout(() => setCopiedFirmware(false), 1600);
    } catch {
      // ignore clipboard restriction
    }
  };

  const activeUi = getSumoIaClassUi(activeCommand, lang);
  const friendlyUsbErr =
    usbStatus?.kind === 'err' ? explainFriendlyError(usbStatus.text, lang) : null;
  const latestLog = logs[0] ?? null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <div className="max-w-6xl mx-auto px-5 py-5 md:px-8 md:py-6 space-y-5">
        {/* Clean Friendly Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {isEs ? 'Sumo IA · Control por Cámara' : 'Sumo AI · Camera Control'}
              </h1>
              <HelpTip
                align="left"
                placement="bottom"
                lang={lang}
                title={isEs ? '¿Cómo funciona Sumo IA?' : 'How does Sumo AI work?'}
                body={
                  isEs
                    ? 'Muestra gestos o tarjetas frente a la cámara y la inteligencia artificial enviará la orden (AVANZAR, DERECHA, IZQUIERDA o STOP) al Sumobot.'
                    : 'Show gestures to the webcam and the AI model sends commands (AVANZAR, DERECHA, IZQUIERDA, STOP) to your Sumobot.'
                }
              />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? 'Muestra una señal a tu cámara y controla el Sumobot sin cables.'
                : 'Show a visual cue to your camera and control your Sumobot wirelessly.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleUploadCodeToBoard('code.py')}
              disabled={uploadingUsb}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-50"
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
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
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
                    ? `${isEs ? 'Conectado' : 'Connected'} (${bleDeviceName})`
                    : isEs
                      ? 'Conectar Sumobot BLE'
                      : 'Connect Sumobot BLE'}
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

        {/* Main 12-Col Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 Cols: Camera Stage + Quick Test */}
          <div className="lg:col-span-7 space-y-4">
            {/* Clean Camera Stage */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              {/* Camera Viewport */}
              <div className="relative bg-slate-950 aspect-[16/9] flex items-center justify-center overflow-hidden">
                <div
                  ref={webcamMountRef}
                  className={`w-full h-full flex items-center justify-center ${
                    modelState === 'ready' ? 'block' : 'hidden'
                  }`}
                />

                {modelState !== 'ready' && (
                  <div className="px-6 py-8 text-center space-y-4 max-w-sm">
                    <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto">
                      {modelState === 'loading' ? (
                        <Camera className="w-6 h-6 text-sky-400 animate-pulse" />
                      ) : (
                        <VideoOff className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold text-white">
                        {modelState === 'loading'
                          ? isEs
                            ? 'Iniciando cámara y modelo visual…'
                            : 'Starting webcam and AI model…'
                          : isEs
                            ? 'Listo para reconocer señales con tu cámara'
                            : 'Ready to recognize visual cues'}
                      </h2>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {isEs
                          ? 'Usa el modelo oficial SumoIA o entrena el tuyo en Teachable Machine.'
                          : 'Use the official SumoIA model or load your own Teachable Machine link.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleLoadModelAndCamera()}
                      disabled={modelState === 'loading'}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 transition-colors disabled:opacity-50"
                    >
                      <Camera className="w-4 h-4" />
                      <span>
                        {modelState === 'loading'
                          ? isEs
                            ? 'Cargando…'
                            : 'Loading…'
                          : isEs
                            ? 'Encender cámara'
                            : 'Start Camera'}
                      </span>
                    </button>
                  </div>
                )}

                {modelState === 'ready' && (
                  <div className="absolute bottom-3 inset-x-3 px-3.5 py-2 rounded-xl bg-slate-900/90 backdrop-blur-sm border border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setCameraPaused((p) => !p)}
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white"
                    >
                      {cameraPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                      <span>{cameraPaused ? (isEs ? 'Reanudar' : 'Resume') : (isEs ? 'Pausar' : 'Pause')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopCameraAndLoop();
                        setModelState('idle');
                      }}
                      className="text-xs font-medium text-rose-400 hover:text-rose-300"
                    >
                      {isEs ? 'Apagar cámara' : 'Stop camera'}
                    </button>
                  </div>
                )}
              </div>

              {/* Sleek Model Bar underneath camera */}
              <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span className="font-medium">
                      {modelUrlInput === SUMOIA_DEFAULT_MODEL_URL
                        ? isEs
                          ? 'Modelo activo: Oficial SumoIA (4 clases)'
                          : 'Active model: Official SumoIA (4 classes)'
                        : isEs
                          ? 'Modelo activo: Personalizado'
                          : 'Active model: Custom URL'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowCustomUrl((v) => !v)}
                      className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{isEs ? 'Cambiar modelo' : 'Change model'}</span>
                    </button>
                    <a
                      href={SUMOIA_TEACHABLE_TRAIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-400"
                    >
                      <span>{isEs ? 'Entrenar propio' : 'Train own'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {showCustomUrl && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      id="sumoia-model-url"
                      type="url"
                      value={modelUrlInput}
                      onChange={(e) => setModelUrlInput(e.target.value)}
                      placeholder={SUMOIA_DEFAULT_MODEL_URL}
                      aria-label={isEs ? 'URL del modelo Teachable Machine' : 'Teachable Machine Model URL'}
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono text-slate-800 focus:outline-2 focus:outline-sky-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setModelUrlInput(SUMOIA_DEFAULT_MODEL_URL)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {isEs ? 'Usar oficial' : 'Use official'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLoadModelAndCamera()}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 whitespace-nowrap"
                    >
                      {isEs ? 'Aplicar' : 'Apply'}
                    </button>
                  </div>
                )}

                {modelErrorMsg && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {modelErrorMsg}
                  </div>
                )}
              </div>
            </section>

            {/* Quick Manual Command Bar */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Probar órdenes sin cámara' : 'Test commands without camera'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {bleConnected
                    ? isEs
                      ? 'Se envían directo al robot'
                      : 'Sent live to robot'
                    : isEs
                      ? 'Prueba local instantánea'
                      : 'Instant local test'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SUMOIA_CLASSES.map((cmd) => {
                  const ui = getSumoIaClassUi(cmd, lang);
                  const isActive = activeCommand === cmd;
                  return (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => handleTriggerPracticeCommand(cmd)}
                      className={`px-3 py-3 rounded-xl border text-center transition-all flex flex-col items-center gap-2 ${
                        isActive
                          ? 'border-sky-500 bg-sky-50/90 dark:border-sky-400 dark:bg-sky-950/50 ring-2 ring-sky-500/20'
                          : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: ui.ledHex }}
                      >
                        {renderCommandIcon(cmd, 'w-4 h-4')}
                      </span>
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {cmd}
                        </div>
                        <div className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                          {ui.shortDesc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right 5 Cols: AI Decision Card + Firmware Card */}
          <div className="lg:col-span-5 space-y-4">
            {/* What the AI Detects */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 transition-colors"
                    style={{ backgroundColor: activeUi.ledHex }}
                  >
                    {renderCommandIcon(activeCommand, 'w-5 h-5')}
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {isEs ? 'Acción actual' : 'Active decision'}
                    </div>
                    <div className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                      {activeCommand}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {activeUi.shortDesc}
                    </div>
                  </div>
                </div>
                <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {Math.round(topConfidence * 100)}%
                </div>
              </div>

              {/* Clean Probability Bars */}
              <div className="space-y-2.5">
                {predictions.map((p) => {
                  const pct = Math.round(Math.max(0, Math.min(1, p.probability)) * 100);
                  const isWinner =
                    p.className.trim().toUpperCase() === activeCommand && pct >= minConfidencePct;
                  return (
                    <div key={p.className} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={
                            isWinner
                              ? 'font-bold text-slate-900 dark:text-slate-100'
                              : 'font-medium text-slate-600 dark:text-slate-400'
                          }
                        >
                          {p.className}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            isWinner ? 'bg-emerald-500' : 'bg-sky-500/60'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Confidence + Auto-send */}
              <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">
                    {isEs ? 'Confianza mínima para enviar' : 'Minimum confidence'}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-sky-700 dark:text-sky-300">
                    {minConfidencePct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  step={5}
                  value={minConfidencePct}
                  onChange={(e) => setMinConfidencePct(Number(e.target.value))}
                  className="w-full accent-sky-600"
                  aria-label={isEs ? 'Confianza mínima' : 'Minimum confidence'}
                />
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoSendBle}
                    onChange={(e) => setAutoSendBle(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>
                    {isEs
                      ? 'Enviar órdenes automáticamente al Sumobot'
                      : 'Auto-send detected orders to Sumobot'}
                  </span>
                </label>
              </div>

              {/* Compact 1-line Activity Strip (no empty dark console void) */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate font-mono">
                  {latestLog
                    ? `[${latestLog.time}] ${latestLog.text}`
                    : !bleSupported
                      ? isEs
                        ? 'Usa Chrome o Edge para conectar Bluetooth real.'
                        : 'Use Chrome or Edge for live Bluetooth.'
                      : isEs
                        ? 'Sin comandos enviados todavía.'
                        : 'No commands sent yet.'}
                </span>
                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLogs([])}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                  >
                    {isEs ? 'Limpiar' : 'Clear'}
                  </button>
                )}
              </div>
            </section>

            {/* CircuitPython Code Picker */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Código para el Sumobot' : 'Sumobot Firmware'}
                </h2>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  BLE: {SUMOIA_BLE_NAME}
                </span>
              </div>

              <div className="space-y-2">
                {SUMOIA_FIRMWARES.map((fw) => {
                  const selected = fw.id === selectedFirmware.id;
                  return (
                    <button
                      key={fw.id}
                      type="button"
                      onClick={() => setSelectedFirmwareId(fw.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl border transition-colors ${
                        selected
                          ? 'border-sky-500 bg-sky-50/80 text-sky-950 dark:border-sky-500 dark:bg-sky-950/40 dark:text-sky-100'
                          : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          {isEs ? fw.titleEs : fw.titleEn}
                        </span>
                        {selected && (
                          <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                        {isEs ? fw.summaryEs : fw.summaryEn}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedFirmware.requiresStateMachine && (
                <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-200">
                  <span>
                    {isEs
                      ? 'Requiere /lib/statemachine.py en la placa.'
                      : 'Requires /lib/statemachine.py on the board.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleUploadCodeToBoard('/lib/statemachine.py')}
                    disabled={uploadingLib}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    <Download className="w-3 h-3" />
                    <span>
                      {uploadingLib
                        ? isEs
                          ? 'Subiendo…'
                          : 'Uploading…'
                        : isEs
                          ? 'Subir statemachine.py'
                          : 'Upload statemachine.py'}
                    </span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onOpenSnippetInEditor(selectedFirmware.code, selectedFirmware.filename)
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Ver en Editor' : 'Open in Editor'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyFirmware()}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedFirmware ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedFirmware ? (isEs ? 'Copiado' : 'Copied') : (isEs ? 'Copiar' : 'Copy')}</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
