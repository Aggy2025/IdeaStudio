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
  Hand,
  OctagonX,
  Pause,
  Play,
  Trash2,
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
  darkMode,
  isWorkspaceSerialConnected = false,
  onReleaseWorkspaceSerial,
  onOpenSnippetInEditor,
}) => {
  const isEs = lang === 'es';

  // Teachable Machine & camera state
  const [modelUrlInput, setModelUrlInput] = useState(SUMOIA_DEFAULT_MODEL_URL);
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

  // Logs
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
    setLogs((prev) => [{ id, time, kind, text }, ...prev.slice(0, 39)]);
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
        appendLog('tx', `${isEs ? 'Enviado BLE' : 'BLE Sent'} → ${cmd}`);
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
        appendLog(
          'info',
          `${isEs ? 'Prueba manual Sumo' : 'Manual Sumo test'}: ${cmd}`,
        );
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
      const webcam = new tmImage.Webcam(360, 270, true);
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
      appendLog(
        'info',
        `${isEs ? 'Modelo SumoIA cargado' : 'SumoIA model loaded'}: ${urls.baseUrl}`,
      );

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
          ? `No se pudo iniciar la cámara o cargar el modelo (${msg}). Puedes seguir probando el robot con los botones del Modo Práctica.`
          : `Could not start camera or load model (${msg}). You can still test the robot using Practice Mode buttons below.`,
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
      appendLog('info', isEs ? 'Sumobot BLE desconectado.' : 'Sumobot BLE disconnected.');
      return;
    }

    const nav = navigator as NavigatorBluetoothLike;
    if (!nav.bluetooth) {
      setBleSupported(false);
      appendLog(
        'error',
        isEs
          ? 'Tu navegador no soporta Web Bluetooth. Usa Chrome o Edge.'
          : 'Your browser does not support Web Bluetooth. Use Chrome or Edge.',
      );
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
        appendLog('error', isEs ? 'Se perdió la conexión BLE con el Sumobot.' : 'Lost Sumobot BLE connection.');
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
        `${isEs ? 'Conectado por BLE a' : 'Connected via BLE to'} ${device.name || SUMOIA_BLE_NAME}`,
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
            ? `¡Listo! "${selectedFirmware.filename}" ejecutándose en la placa. Ya puedes conectarte por Bluetooth a "${SUMOIA_BLE_NAME}".`
            : `Done! "${selectedFirmware.filename}" is now running on the board. Connect over BLE to "${SUMOIA_BLE_NAME}".`,
        });
      } else {
        const result = await client.writeBoardFile('/lib/statemachine.py', SUMOIA_STATEMACHINE_PY);
        if (!result.saved) {
          setUsbStatus({
            kind: 'err',
            text:
              result.error ||
              (isEs
                ? 'CIRCUITPY está en modo solo-lectura. Usa "Abrir CIRCUITPY" en el Explorador para copiar statemachine.py.'
                : 'CIRCUITPY is read-only over USB. Use "Open CIRCUITPY" in Explorer to save statemachine.py.'),
          });
        } else {
          setUsbStatus({
            kind: 'ok',
            text: isEs
              ? 'Librería /lib/statemachine.py guardada correctamente en la placa.'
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

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <div className="max-w-7xl mx-auto px-5 py-6 md:px-8 md:py-7 space-y-6">
        {/* Clean Editorial Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>{isEs ? 'Visión por computadora' : 'Computer Vision'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Teachable Machine → BLE &quot;{SUMOIA_BLE_NAME}&quot;</span>
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                {isEs ? 'Sumo IA · Control por Cámara' : 'Sumo AI · Camera Control'}
              </h1>
              <HelpTip
                align="left"
                title={isEs ? '¿Cómo funciona Sumo IA?' : 'How does Sumo AI work?'}
                body={
                  isEs
                    ? 'Tu cámara reconoce gestos o señales usando un modelo de Google Teachable Machine y envía órdenes (AVANZAR, DERECHA, IZQUIERDA, STOP) directo al Sumobot por Bluetooth.'
                    : 'Your camera recognizes gestures using a Google Teachable Machine model and sends commands (AVANZAR, DERECHA, IZQUIERDA, STOP) to the Sumobot over Bluetooth.'
                }
              />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? 'Conecta tu modelo visual o usa los botones manuales para enviar órdenes inalámbricas al Sumobot.'
                : 'Connect your visual model or use the manual command buttons to drive your Sumobot wirelessly.'}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleUploadCodeToBoard('code.py')}
                disabled={uploadingUsb}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Usb className="w-4 h-4 text-sky-600" />
                <span>
                  {uploadingUsb
                    ? isEs
                      ? 'Subiendo…'
                      : 'Uploading…'
                    : isEs
                      ? 'Subir code.py por USB'
                      : 'Upload code.py via USB'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleBle()}
                disabled={bleConnecting || !bleSupported}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  bleConnected
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50'
                }`}
              >
                <Bluetooth className="w-4 h-4" />
                <span>
                  {bleConnecting
                    ? isEs
                      ? 'Buscando Sumobot…'
                      : 'Scanning…'
                    : bleConnected
                      ? `${isEs ? 'BLE Conectado' : 'BLE Connected'} (${bleDeviceName})`
                      : isEs
                        ? 'Conectar Sumobot BLE'
                        : 'Connect Sumobot BLE'}
                </span>
              </button>
            </div>
            {!bleSupported && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                {isEs
                  ? 'Web Bluetooth requiere Google Chrome o Microsoft Edge (el Modo Práctica sigue activo).'
                  : 'Web Bluetooth requires Google Chrome or Microsoft Edge (Practice Mode remains active).'}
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

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7 cols): Vision Model Stage + Practice Bar */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Visual Model & Live Inference Card */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {/* Top Model URL Strip */}
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-sky-600" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {isEs ? '1. Modelo Visual para Sumobot' : '1. Sumobot Vision Model'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setModelUrlInput(SUMOIA_DEFAULT_MODEL_URL)}
                      className="font-medium text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300 transition-colors"
                    >
                      {isEs ? 'Usar modelo oficial SumoIA' : 'Use official SumoIA URL'}
                    </button>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      /
                    </span>
                    <a
                      href={SUMOIA_TEACHABLE_TRAIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-400"
                    >
                      <span>{isEs ? 'Entrenar modelo propio' : 'Train custom model'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="sumoia-model-url"
                      className="text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      {isEs ? 'URL del modelo Teachable Machine' : 'Teachable Machine Model URL'}
                    </label>
                    <HelpTip
                      align="left"
                      title={isEs ? 'Nombres de clases requeridos' : 'Required Class Names'}
                      body={
                        isEs
                          ? 'Si entrenas tu propio modelo de imágenes, crea exactamente estas 4 clases en mayúsculas: AVANZAR, DERECHA, IZQUIERDA y STOP.'
                          : 'If you train your own image model, name your 4 classes exactly: AVANZAR, DERECHA, IZQUIERDA, and STOP.'
                      }
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="sumoia-model-url"
                      type="url"
                      value={modelUrlInput}
                      onChange={(e) => setModelUrlInput(e.target.value)}
                      placeholder={SUMOIA_DEFAULT_MODEL_URL}
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-800 focus:outline-2 focus:outline-sky-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => void handleLoadModelAndCamera()}
                      disabled={modelState === 'loading'}
                      className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Camera className="w-4 h-4" />
                      <span>
                        {modelState === 'loading'
                          ? isEs
                            ? 'Cargando…'
                            : 'Loading…'
                          : isEs
                            ? 'Cargar modelo y cámara'
                            : 'Load Model & Camera'}
                      </span>
                    </button>
                  </div>
                </div>

                {modelErrorMsg && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {modelErrorMsg}
                  </div>
                )}
              </div>

              {/* Split Camera Viewfinder + Live Class Probabilities (no nested cards) */}
              <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
                {/* Camera Viewfinder */}
                <div className="md:col-span-6 bg-slate-950 flex flex-col min-h-[260px] relative">
                  {/* Subtle optical viewfinder corner brackets */}
                  <svg
                    className="pointer-events-none absolute inset-3 w-[calc(100%-24px)] h-[calc(100%-24px)] text-slate-600/50"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M 1 10 L 1 1 L 10 1" fill="none" stroke="currentColor" strokeWidth="1" />
                    <path d="M 90 1 L 99 1 L 99 10" fill="none" stroke="currentColor" strokeWidth="1" />
                    <path d="M 1 90 L 1 99 L 10 99" fill="none" stroke="currentColor" strokeWidth="1" />
                    <path d="M 90 99 L 99 99 L 99 90" fill="none" stroke="currentColor" strokeWidth="1" />
                  </svg>

                  <div className="relative flex-1 flex items-center justify-center min-h-[220px]">
                    <div
                      ref={webcamMountRef}
                      className={`w-full h-full flex items-center justify-center ${
                        modelState === 'ready' ? 'block' : 'hidden'
                      }`}
                    />
                    {modelState !== 'ready' && (
                      <div className="p-6 text-center space-y-2.5 max-w-xs">
                        <div className="w-11 h-11 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto">
                          <VideoOff className="w-5 h-5 text-slate-400" />
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {modelState === 'loading'
                            ? isEs
                              ? 'Iniciando TensorFlow y cámara…'
                              : 'Starting TensorFlow & webcam…'
                            : isEs
                              ? 'Cámara apagada. Carga el modelo o prueba con los botones de abajo.'
                              : 'Camera off. Load the model or test with Practice buttons below.'}
                        </p>
                      </div>
                    )}
                  </div>

                  {modelState === 'ready' && (
                    <div className="relative z-10 px-4 py-2.5 bg-slate-900/95 border-t border-slate-800 flex items-center justify-between gap-2">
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

                {/* Live Inference Readout */}
                <div className="md:col-span-6 p-5 flex flex-col justify-between gap-5 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800">
                  {/* Primary Detected Command Readout */}
                  <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isEs ? 'Orden detectada' : 'Detected Command'}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-white"
                          style={{ backgroundColor: activeUi.ledHex }}
                        >
                          {renderCommandIcon(activeCommand, 'w-4 h-4')}
                        </span>
                        <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                          {activeCommand}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {Math.round(topConfidence * 100)}%
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {activeUi.shortDesc}
                      </div>
                    </div>
                  </div>

                  {/* 4 Prediction Bars */}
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
                                isWinner ? 'bg-emerald-500' : 'bg-sky-500/65'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Confidence & Auto-send settings */}
                  <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                        <span>{isEs ? 'Confianza mínima' : 'Min confidence'}</span>
                        <HelpTip
                          align="left"
                          title={isEs ? '¿Qué es la confianza mínima?' : 'What is minimum confidence?'}
                          body={
                            isEs
                              ? 'Solo envía la orden al Sumobot cuando la IA está al menos así de segura (80% recomendado para evitar movimientos accidentales).'
                              : 'Only sends the command when the AI is at least this sure (80% recommended to prevent jitter).'
                          }
                        />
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
                          ? 'Enviar automáticamente al Sumobot por Bluetooth'
                          : 'Auto-send detected orders via Bluetooth'}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Practice / Manual Command Card */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Hand className="w-4 h-4 text-sky-600" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {isEs
                      ? '2. Modo Práctica (sin cámara o para probar BLE)'
                      : '2. Practice Mode (no webcam needed)'}
                  </h2>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {isEs ? 'Envía una orden manual' : 'Send a manual command'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {SUMOIA_CLASSES.map((cmd) => {
                  const ui = getSumoIaClassUi(cmd, lang);
                  const isActive = activeCommand === cmd;
                  return (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => handleTriggerPracticeCommand(cmd)}
                      className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 min-h-[78px] ${
                        isActive
                          ? 'border-sky-500 bg-sky-50/90 dark:border-sky-400 dark:bg-sky-950/50 ring-2 ring-sky-500/20'
                          : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {cmd}
                        </span>
                        <span
                          className="w-6 h-6 rounded-md flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: ui.ledHex }}
                        >
                          {renderCommandIcon(cmd, 'w-3.5 h-3.5')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                        {ui.shortDesc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column (5 cols): SumoIA CircuitPython Scripts + BLE Log */}
          <div className="lg:col-span-5 space-y-6">
            {/* 3. SumoIA CircuitPython Scripts */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? '3. Código del Sumobot (CircuitPython)' : '3. Sumobot Code (CircuitPython)'}
                </h2>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  BLE: &quot;{SUMOIA_BLE_NAME}&quot;
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {SUMOIA_FIRMWARES.map((fw) => {
                  const selected = fw.id === selectedFirmware.id;
                  return (
                    <button
                      key={fw.id}
                      type="button"
                      onClick={() => setSelectedFirmwareId(fw.id)}
                      className={`w-full text-left px-3.5 py-3 transition-colors ${
                        selected
                          ? 'bg-sky-50/90 text-sky-950 dark:bg-sky-950/50 dark:text-sky-100'
                          : 'bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">
                          {isEs ? fw.titleEs : fw.titleEn}
                        </span>
                        {selected && (
                          <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                            {isEs ? 'Seleccionado' : 'Selected'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {isEs ? fw.summaryEs : fw.summaryEn}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedFirmware.requiresStateMachine && (
                <div className="rounded-lg bg-sky-50/80 dark:bg-sky-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-200">
                  <span>
                    {isEs
                      ? 'Esta versión requiere /lib/statemachine.py en la IdeaBoard.'
                      : 'This version requires /lib/statemachine.py on your IdeaBoard.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleUploadCodeToBoard('/lib/statemachine.py')}
                    disabled={uploadingLib}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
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

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onOpenSnippetInEditor(selectedFirmware.code, selectedFirmware.filename)
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Abrir en Editor' : 'Open in Editor'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyFirmware()}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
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

            {/* BLE Events Log */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isEs ? 'Registro Sumo IA' : 'Sumo AI Event Log'}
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
                className={`h-52 overflow-y-auto rounded-lg p-3 font-mono text-[11px] space-y-1.5 ${
                  darkMode ? 'bg-slate-950 text-slate-200' : 'bg-slate-900 text-slate-100'
                }`}
              >
                {logs.length === 0 ? (
                  <div className="text-slate-400 leading-relaxed">
                    {isEs
                      ? 'Carga un modelo o pulsa un botón del Modo Práctica para ver los comandos.'
                      : 'Load a model or press a Practice Mode button to inspect sent commands.'}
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
