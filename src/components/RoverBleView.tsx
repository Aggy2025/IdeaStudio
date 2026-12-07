import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  Compass,
  Cpu,
  Download,
  Play,
  RotateCcw,
  Send,
  Sliders,
  Trash2,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { WebSerialCircuitPythonClient } from '../core/serial/webSerialClient';
import {
  ROVER_MODES,
  ROVER_NAME_PREFIX,
  ROVER_PARAM_KEYS,
  ROVER_PRESETS,
  ROVER_UART_UUID,
  RoverSimulado,
  formatAngle,
  formatShortNum,
  mixJoystickToMotors,
  normalizeAngle,
  parseRoverDiagnostic,
  parseTelemetryLine,
  polarPoint,
  validateSequenceLines,
  type RoverPresetKey,
} from '../core/rover/roverBleProtocol';
import { ROVER_CODE_PY } from '../core/rover/roverCodePy';

interface BluetoothCharacteristicLike {
  uuid: string;
  properties: {
    notify?: boolean;
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  startNotifications(): Promise<unknown>;
  addEventListener(type: string, listener: (ev: { target: { value: DataView } }) => void): void;
  writeValueWithResponse?(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
  writeValue?(value: BufferSource): Promise<void>;
}

interface BluetoothDeviceLike {
  name?: string;
  gatt?: {
    connected: boolean;
    connect(): Promise<{
      getPrimaryService(uuid: string): Promise<{
        getCharacteristics(): Promise<BluetoothCharacteristicLike[]>;
      }>;
    }>;
    disconnect(): void;
  };
  addEventListener(type: string, listener: () => void): void;
}

interface NavigatorBluetooth extends Navigator {
  bluetooth?: {
    requestDevice(options: {
      filters: Array<{ services?: string[]; namePrefix?: string }>;
      optionalServices?: string[];
    }): Promise<BluetoothDeviceLike>;
  };
}

type LogKind = 'tx' | 'rx' | 'falla' | 'alerta' | 'nota';
interface BleLogItem {
  id: number;
  time: string;
  text: string;
  kind: LogKind;
}

interface RoverBleViewProps {
  lang: LangCode;
  darkMode: boolean;
  isWorkspaceSerialConnected?: boolean;
  onReleaseWorkspaceSerial?: () => Promise<void>;
}

const CX = 200;
const CY = 200;
const DIAL_R = 150;

export const RoverBleView: React.FC<RoverBleViewProps> = ({
  lang,
  darkMode,
  isWorkspaceSerialConnected = false,
  onReleaseWorkspaceSerial,
}) => {
  const [connected, setConnected] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [bluetoothSupported, setBluetoothSupported] = useState(true);

  // Telemetry state
  const [heading, setHeading] = useState(0);
  const [refAngle, setRefAngle] = useState(0);
  const [mode, setMode] = useState('I');
  const [queueLen, setQueueLen] = useState('—');

  // Controls state
  const [vel, setVel] = useState(0.5);
  const [dur, setDur] = useState(1);
  const [tvel, setTvel] = useState(0.35);
  const [presetKey, setPresetKey] = useState<RoverPresetKey>('cuadrado');
  const [sequenceText, setSequenceText] = useState(ROVER_PRESETS.cuadrado);
  const [paramKey, setParamKey] = useState<string>('KP');
  const [paramValue, setParamValue] = useState<string>('');
  const [freeCmd, setFreeCmd] = useState('');
  const [rawLog, setRawLog] = useState(false);
  const [uploadingUsb, setUploadingUsb] = useState(false);

  const handleAutoUploadToBoard = async () => {
    setUploadingUsb(true);
    let client: WebSerialCircuitPythonClient | null = null;
    try {
      if (isWorkspaceSerialConnected && onReleaseWorkspaceSerial) {
        appendLog(
          lang === 'es'
            ? 'Liberando puerto USB del Espacio de Trabajo...'
            : 'Releasing Workspace USB port...',
          'nota',
        );
        await onReleaseWorkspaceSerial();
      }
      client = new WebSerialCircuitPythonClient();
      appendLog(
        lang === 'es'
          ? 'Conectando a IdeaBoard por USB para cargar código...'
          : 'Connecting to IdeaBoard via USB to load code...',
        'nota',
      );
      await client.connect();
      appendLog(
        lang === 'es'
          ? 'Subiendo código PDI automáticamente como code.py...'
          : 'Uploading PDI code automatically as code.py...',
        'nota',
      );
      await client.uploadAndRunCodePy(ROVER_CODE_PY, 'code.py');
      appendLog(
        lang === 'es'
          ? '¡Código PDI cargado y ejecutándose en la placa con éxito!'
          : 'PDI code successfully uploaded and running on board!',
        'nota',
      );
    } catch (err) {
      appendLog(
        lang === 'es'
          ? `Error al cargar automáticamente: ${err instanceof Error ? err.message : err}`
          : `Automatic upload error: ${err instanceof Error ? err.message : err}`,
        'falla',
      );
    } finally {
      if (client) {
        await client.disconnect().catch(() => {});
      }
      setUploadingUsb(false);
    }
  };

  // IMU & PID diagnostics from # telemetry
  const [detectedAxis, setDetectedAxis] = useState<string | null>(null);
  const [suggestedRg, setSuggestedRg] = useState<number | null>(null);
  const [lastEmax, setLastEmax] = useState<{
    maxErrorDeg: number;
    atSec: number;
    maxCorr: number;
  } | null>(null);
  const [lastAccel, setLastAccel] = useState<{
    launchG: string;
    brakeG: string;
    vibG: string;
  } | null>(null);

  // Compass hover aim state
  const [aimAngle, setAimAngle] = useState<number | null>(null);

  // Joystick visual offset
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const [logs, setLogs] = useState<BleLogItem[]>([
    {
      id: 1,
      time: new Date().toLocaleTimeString('es-CR', { hour12: false }),
      text: lang === 'es'
        ? 'Listo. Conecta el SumoBot BLE o haz clic en "Cargar en Placa (USB)" para programar.'
        : 'Ready. Connect SumoBot BLE or click "Upload to Board (USB)" to upload.',
      kind: 'nota',
    },
  ]);

  // Refs for real-time loops
  const logIdRef = useRef(2);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const connectedRef = useRef(false);
  const demoRef = useRef(false);
  const simRef = useRef<RoverSimulado | null>(null);
  const simIntervalRef = useRef<number | null>(null);
  const deviceRef = useRef<BluetoothDeviceLike | null>(null);
  const writeCharRef = useRef<BluetoothCharacteristicLike | null>(null);
  const txQueueRef = useRef<string[]>([]);
  const transmittingRef = useRef(false);
  const rxBufferRef = useRef('');
  const lastPacketAtRef = useRef(0);
  const silenceWarnedRef = useRef(false);
  const rawLogRef = useRef(rawLog);
  const velRef = useRef(vel);

  // Joystick & Keyboard refs
  const joyRef = useRef({ x: 0, y: 0, active: false });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const manualTimerRef = useRef<number | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const dialRef = useRef<SVGSVGElement | null>(null);

  const encRef = useRef(new TextEncoder());
  const decRef = useRef(new TextDecoder());

  useEffect(() => {
    rawLogRef.current = rawLog;
  }, [rawLog]);

  useEffect(() => {
    velRef.current = vel;
  }, [vel]);

  useEffect(() => {
    const nav = navigator as NavigatorBluetooth;
    setBluetoothSupported(Boolean(nav.bluetooth));
  }, []);

  const appendLog = useCallback((text: string, kind: LogKind = 'nota') => {
    const entry: BleLogItem = {
      id: logIdRef.current++,
      time: new Date().toLocaleTimeString('es-CR', { hour12: false }),
      text,
      kind,
    };
    setLogs((prev) => [...prev.slice(-399), entry]);
  }, []);

  useEffect(() => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs.length]);

  const handleParsedLine = useCallback(
    (line: string) => {
      const ev = parseTelemetryLine(line);
      if (!ev) return;
      if (ev.type === 'heading') {
        setHeading(ev.heading);
        setMode(ev.mode);
        setQueueLen(ev.queueLen);
      } else if (ev.type === 'ref') {
        setRefAngle(ev.ref);
      } else if (ev.type === 'comment') {
        const diag = parseRoverDiagnostic(ev.message);
        if (diag) {
          if (diag.kind === 'rgSug') {
            setSuggestedRg(diag.rg);
          } else if (diag.kind === 'axis') {
            setDetectedAxis(diag.axis);
          } else if (diag.kind === 'axisUncalibrated') {
            setDetectedAxis('uncalibrated');
          } else if (diag.kind === 'emax') {
            setLastEmax({
              maxErrorDeg: diag.maxErrorDeg,
              atSec: diag.atSec,
              maxCorr: diag.maxCorr,
            });
          } else if (diag.kind === 'accelSummary') {
            setLastAccel({
              launchG: diag.launchG,
              brakeG: diag.brakeG,
              vibG: diag.vibG,
            });
          }
        }
        const kind: LogKind = ev.isError ? 'falla' : ev.isWarning ? 'alerta' : 'rx';
        appendLog(`← ${ev.message}`, kind);
      } else {
        appendLog(`← ${ev.line}`, 'rx');
      }
    },
    [appendLog],
  );

  const receiveText = useCallback(
    (text: string) => {
      lastPacketAtRef.current = performance.now();
      rxBufferRef.current += text;
      let cut = rxBufferRef.current.indexOf('\n');
      while (cut >= 0) {
        const line = rxBufferRef.current.slice(0, cut).trim();
        rxBufferRef.current = rxBufferRef.current.slice(cut + 1);
        handleParsedLine(line);
        cut = rxBufferRef.current.indexOf('\n');
      }
      if (rxBufferRef.current.length > 200) {
        rxBufferRef.current = '';
      }
    },
    [handleParsedLine],
  );

  const pumpQueue = useCallback(async () => {
    if (transmittingRef.current) return;
    transmittingRef.current = true;
    try {
      while (txQueueRef.current.length > 0 && connectedRef.current) {
        const line = txQueueRef.current.shift()!;
        if (!line.startsWith('MOTOR') || rawLogRef.current) {
          appendLog(`→ ${line}`, 'tx');
        }
        if (demoRef.current && simRef.current) {
          simRef.current.recibir(line);
          continue;
        }
        const writeChar = writeCharRef.current;
        if (!writeChar) continue;
        const data = encRef.current.encode(line + '\n');
        for (let i = 0; i < data.length; i += 20) {
          const chunk = data.slice(i, i + 20);
          if (writeChar.properties.write && writeChar.writeValueWithResponse) {
            await writeChar.writeValueWithResponse(chunk);
          } else if (writeChar.writeValueWithoutResponse) {
            await writeChar.writeValueWithoutResponse(chunk);
          } else if (writeChar.writeValue) {
            await writeChar.writeValue(chunk);
          }
        }
        await new Promise((r) => setTimeout(r, 35));
      }
    } catch (err) {
      appendLog(`Error al enviar: ${(err as Error).message}`, 'falla');
    } finally {
      transmittingRef.current = false;
    }
  }, [appendLog]);

  const sendLine = useCallback(
    (rawLine: string) => {
      const line = rawLine.trim();
      if (!line) return;
      if (!connectedRef.current) {
        appendLog(`Sin conexión: ${line}`, 'falla');
        return;
      }
      if (line === 'STOP') {
        txQueueRef.current = [];
      } else if (line.startsWith('MOTOR')) {
        txQueueRef.current = txQueueRef.current.filter((l) => !l.startsWith('MOTOR'));
      }
      txQueueRef.current.push(line);
      void pumpQueue();
    },
    [appendLog, pumpQueue],
  );

  const stopAll = useCallback(() => {
    keysHeldRef.current.clear();
    joyRef.current = { x: 0, y: 0, active: false };
    setKnobOffset({ x: 0, y: 0, active: false });
    if (manualTimerRef.current) {
      window.clearInterval(manualTimerRef.current);
      manualTimerRef.current = null;
    }
    if (connectedRef.current) {
      sendLine('STOP');
    }
  }, [sendLine]);

  const stopDemo = useCallback(() => {
    if (simIntervalRef.current) {
      window.clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
    simRef.current = null;
    demoRef.current = false;
    connectedRef.current = false;
    setDemoMode(false);
    setConnected(false);
    setDeviceName(null);
    setMode('I');
    setQueueLen('—');
    setDetectedAxis(null);
    setSuggestedRg(null);
    setLastEmax(null);
    setLastAccel(null);
    appendLog('Demo terminada', 'nota');
  }, [appendLog]);

  const disconnectBle = useCallback(() => {
    if (demoRef.current) {
      stopDemo();
      return;
    }
    sendLine('STOP');
    window.setTimeout(() => {
      if (deviceRef.current?.gatt?.connected) {
        deviceRef.current.gatt.disconnect();
      }
    }, 150);
  }, [sendLine, stopDemo]);

  const connectBle = async () => {
    if (connectedRef.current) {
      disconnectBle();
      return;
    }
    const nav = navigator as NavigatorBluetooth;
    if (!nav.bluetooth) return;
    try {
      appendLog('Buscando dispositivos…', 'nota');
      const device = await nav.bluetooth.requestDevice({
        filters: [{ services: [ROVER_UART_UUID] }, { namePrefix: ROVER_NAME_PREFIX }],
        optionalServices: [ROVER_UART_UUID],
      });
      deviceRef.current = device;
      device.addEventListener('gattserverdisconnected', () => {
        connectedRef.current = false;
        writeCharRef.current = null;
        txQueueRef.current = [];
        setConnected(false);
        setDeviceName(null);
        setMode('I');
        setQueueLen('—');
        appendLog('SumoBot desconectado. Se detuvo por seguridad.', 'falla');
      });

      appendLog(`Conectando a ${device.name || 'SumoBot'}`, 'nota');
      const server = await device.gatt!.connect();
      const service = await server.getPrimaryService(ROVER_UART_UUID);
      let subscribed = 0;
      let writeChar: BluetoothCharacteristicLike | null = null;
      for (const ch of await service.getCharacteristics()) {
        const p = ch.properties;
        appendLog(
          `Característica …${ch.uuid.slice(4, 8)}: ${p.notify ? 'notify ' : ''}${
            p.write ? 'write ' : ''
          }${p.writeWithoutResponse ? 'writeNR' : ''}`,
          'nota',
        );
        if (p.notify) {
          await ch.startNotifications();
          ch.addEventListener('characteristicvaluechanged', (ev) => {
            const txt = decRef.current.decode(ev.target.value);
            if (rawLogRef.current) {
              appendLog(`⇠ ${JSON.stringify(txt)}`, 'rx');
            }
            receiveText(txt);
          });
          subscribed += 1;
        }
        if ((p.write || p.writeWithoutResponse) && !writeChar) {
          writeChar = ch;
        }
      }
      appendLog(
        `Suscrito a ${subscribed}, escritura ${writeChar ? 'lista' : 'no encontrada'}`,
        subscribed ? 'nota' : 'falla',
      );
      if (!writeChar) {
        throw new Error('El dispositivo no expone una característica de escritura');
      }
      writeCharRef.current = writeChar;
      connectedRef.current = true;
      demoRef.current = false;
      lastPacketAtRef.current = performance.now();
      silenceWarnedRef.current = false;
      setDemoMode(false);
      setConnected(true);
      setDeviceName(device.name || 'SumoBot BLE');
      sendLine('PING');
    } catch (err) {
      const error = err as Error;
      if (error.name !== 'NotFoundError') {
        appendLog(`Error: ${error.message}`, 'falla');
      } else {
        appendLog('Búsqueda cancelada', 'nota');
      }
    }
  };

  const toggleDemo = () => {
    if (demoRef.current) {
      stopDemo();
      return;
    }
    const sim = new RoverSimulado(
      (msg) => {
        window.setTimeout(() => receiveText(msg), 5);
      },
      performance.now() / 1000,
    );
    simRef.current = sim;
    simIntervalRef.current = window.setInterval(() => {
      sim.stepTo(performance.now() / 1000);
    }, 10);

    demoRef.current = true;
    connectedRef.current = true;
    setDemoMode(true);
    setConnected(true);
    setHeading(0);
    setRefAngle(0);
    setMode('I');
    setQueueLen('0');
    appendLog('Demo: robot simulado con la misma lógica que code.py', 'nota');
  };

  // Silence warning (real BLE)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        connectedRef.current &&
        !demoRef.current &&
        !silenceWarnedRef.current &&
        performance.now() - lastPacketAtRef.current > 4000
      ) {
        silenceWarnedRef.current = true;
        appendLog(
          'Conectado pero sin datos hace 4 s. Revisa el LED del robot y el código cargado.',
          'falla',
        );
      }
    }, 1000);
    return () => clearInterval(id);
  }, [appendLog]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (manualTimerRef.current) window.clearInterval(manualTimerRef.current);
      if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
      if (deviceRef.current?.gatt?.connected) {
        deviceRef.current.gatt.disconnect();
      }
    };
  }, []);

  // Manual joystick + keyboard drive
  const startManualLoop = useCallback(() => {
    if (manualTimerRef.current || !connectedRef.current) return;
    manualTimerRef.current = window.setInterval(() => {
      if (joyRef.current.active) {
        sendLine(mixJoystickToMotors(joyRef.current.x, joyRef.current.y, velRef.current));
      } else if (keysHeldRef.current.size > 0) {
        const x = (keysHeldRef.current.has('d') ? 1 : 0) - (keysHeldRef.current.has('a') ? 1 : 0);
        const y = (keysHeldRef.current.has('s') ? 1 : 0) - (keysHeldRef.current.has('w') ? 1 : 0);
        sendLine(mixJoystickToMotors(x, y, velRef.current));
      }
    }, 120);
  }, [sendLine]);

  const stopManualIfIdle = useCallback(() => {
    if (joyRef.current.active || keysHeldRef.current.size > 0) return;
    if (manualTimerRef.current) {
      window.clearInterval(manualTimerRef.current);
      manualTimerRef.current = null;
    }
    if (connectedRef.current) sendLine('STOP');
  }, [sendLine]);

  useEffect(() => {
    const KEY_MAP: Record<string, string> = {
      ArrowUp: 'w',
      ArrowDown: 's',
      ArrowLeft: 'a',
      ArrowRight: 'd',
      w: 'w',
      a: 'a',
      s: 's',
      d: 'd',
      W: 'w',
      A: 'a',
      S: 's',
      D: 'd',
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.matches('input, textarea, select')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        stopAll();
        return;
      }
      const key = KEY_MAP[e.key];
      if (!key || !connectedRef.current) return;
      e.preventDefault();
      keysHeldRef.current.add(key);
      startManualLoop();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const key = KEY_MAP[e.key];
      if (!key || !keysHeldRef.current.has(key)) return;
      keysHeldRef.current.delete(key);
      stopManualIfIdle();
    };
    const onBlur = () => {
      if (keysHeldRef.current.size > 0) {
        keysHeldRef.current.clear();
        stopManualIfIdle();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [startManualLoop, stopAll, stopManualIfIdle]);

  const updateJoystickFromEvent = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    let x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    let y = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    joyRef.current.x = Math.abs(x) < 0.08 ? 0 : x;
    joyRef.current.y = Math.abs(y) < 0.08 ? 0 : y;
    setKnobOffset({
      x: x * rect.width * 0.35,
      y: y * rect.height * 0.35,
      active: true,
    });
  };

  // Compass dial markings memoized
  const dialMarkings = useMemo(() => {
    const ticks: Array<{
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      major: boolean;
      label?: string;
      tx?: number;
      ty?: number;
      isZero?: boolean;
    }> = [];
    for (let a = 0; a < 360; a += 5) {
      const major = a % 45 === 0;
      const mid = a % 15 === 0;
      const [x1, y1] = polarPoint(a, DIAL_R);
      const [x2, y2] = polarPoint(a, DIAL_R - (major ? 18 : mid ? 11 : 6));
      if (major) {
        const [tx, ty] = polarPoint(a, DIAL_R + 28);
        const normVal = normalizeAngle(a);
        const label = normVal > 0 && normVal !== 180 ? `+${normVal}` : String(normVal);
        ticks.push({ x1, y1, x2, y2, major, label, tx, ty, isZero: normVal === 0 });
      } else {
        ticks.push({ x1, y1, x2, y2, major });
      }
    }
    return ticks;
  }, []);

  const pointerToAngle = (ev: { clientX: number; clientY: number }): number | null => {
    if (!dialRef.current) return null;
    const rect = dialRef.current.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * 400 - CX;
    const y = ((ev.clientY - rect.top) / rect.height) * 400 - CY;
    if (Math.hypot(x, y) < 40) return null;
    return normalizeAngle(Math.round((Math.atan2(x, -y) * 180) / Math.PI / 5) * 5);
  };

  // Reference arc path
  const diff = normalizeAngle(refAngle - heading);
  let arcPath = '';
  if (connected && Math.abs(diff) >= 0.5) {
    const [x1, y1] = polarPoint(heading, DIAL_R - 28);
    const [x2, y2] = polarPoint(heading + diff, DIAL_R - 28);
    arcPath = `M${x1} ${y1} A${DIAL_R - 28} ${DIAL_R - 28} 0 ${Math.abs(diff) > 180 ? 1 : 0} ${
      diff > 0 ? 1 : 0
    } ${x2} ${y2}`;
  }
  const [refTip, refLeft, refRight] = [
    polarPoint(refAngle, DIAL_R + 1),
    polarPoint(refAngle - 4.5, DIAL_R + 12),
    polarPoint(refAngle + 4.5, DIAL_R + 12),
  ];

  const aimCoords = aimAngle !== null ? polarPoint(aimAngle, DIAL_R - 4) : null;
  const aimTxtCoords = aimAngle !== null ? polarPoint(aimAngle, 78) : null;

  const executeSequence = () => {
    const check = validateSequenceLines(sequenceText);
    if (!check.ok) {
      appendLog(check.error, 'falla');
      return;
    }
    appendLog(`Secuencia de ${check.lines.length} órdenes`, 'nota');
    check.lines.forEach((line) => sendLine(line));
  };

  const downloadCodePy = () => {
    const blob = new Blob([ROVER_CODE_PY], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'code.py';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    appendLog(
      lang === 'es'
        ? 'code.py descargado. Cópialo en la raíz de CIRCUITPY junto con ideaboard.py.'
        : 'code.py downloaded. Copy it to CIRCUITPY root alongside ideaboard.py.',
      'nota',
    );
  };

  const selectedParamMeta = ROVER_PARAM_KEYS.find((p) => p.key === paramKey);
  const modeLabel = connected ? ROVER_MODES[mode]?.[lang] ?? mode : '—';

  return (
    <div className="relative flex-1 min-h-0 overflow-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="max-w-[1160px] mx-auto px-4 py-4 pb-28">
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-500" />
              <span>
                {lang === 'es'
                  ? 'Calibración de PDI · Control PDI'
                  : 'PDI Calibration · SumoBot PDI'}
              </span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'es'
                ? 'Comandos de movimiento con IMU · CenfoBot PDI (Nordic UART BLE)'
                : 'IMU-stabilized motion controller · CenfoBot PDI (Nordic UART BLE)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`text-xs font-semibold px-2 py-1 whitespace-nowrap ${
                connected
                  ? demoMode
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              ●{' '}
              {connected
                ? demoMode
                  ? 'Simulador activo'
                  : `Conectado a ${deviceName}`
                : 'Sin conexión'}
            </span>

            <button
              type="button"
              disabled={uploadingUsb}
              onClick={() => void handleAutoUploadToBoard()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-45 whitespace-nowrap shadow-xs"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>
                {uploadingUsb
                  ? lang === 'es'
                    ? 'Subiendo…'
                    : 'Uploading…'
                  : lang === 'es'
                    ? 'Cargar en Placa (USB)'
                    : 'Upload to Board (USB)'}
              </span>
            </button>

            <button
              type="button"
              onClick={downloadCodePy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-500 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Descargar code.py' : 'Download code.py'}</span>
            </button>

            <button
              type="button"
              disabled={connected && !demoMode}
              onClick={toggleDemo}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-500 disabled:opacity-45 whitespace-nowrap"
            >
              {demoMode ? 'Terminar demo' : 'Probar sin placa'}
            </button>

            <button
              type="button"
              disabled={demoMode || !bluetoothSupported}
              onClick={() => void connectBle()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700 disabled:opacity-45 whitespace-nowrap"
            >
              <Bluetooth className="w-3.5 h-3.5" />
              <span>{connected && !demoMode ? 'Desconectar' : 'Conectar BLE'}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Pedagogical Guide */}
        <details className="mb-3 rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/80 dark:bg-sky-950/40 text-xs text-sky-900 dark:text-sky-200 overflow-hidden">
          <summary className="px-3.5 py-2 cursor-pointer select-none list-none flex flex-wrap items-center justify-between gap-2 font-semibold hover:bg-sky-100/60 dark:hover:bg-sky-900/30 transition-colors">
            <span className="flex items-center gap-1.5">
              <span>💡</span>
              <span>
                {lang === 'es'
                  ? 'Guía rápida: ¿Cómo corrige el rumbo el control PDI?'
                  : 'Quick guide: How does PDI control hold heading?'}
              </span>
            </span>
            <span className="text-[11px] opacity-75 font-mono">
              {lang === 'es' ? 'KP · KD · KI (ver explicación)' : 'KP · KD · KI (expand)'}
            </span>
          </summary>
          <p className="px-3.5 pb-3 pt-1.5 border-t border-sky-200/70 dark:border-sky-800/70 text-[11px] leading-relaxed text-sky-800 dark:text-sky-300">
            {lang === 'es'
              ? 'Este control mantiene el rumbo recto compensando las diferencias de velocidad entre motores. KP corrige el desvío actual respecto al ángulo objetivo, KD amortigua oscilaciones bruscas usando el giroscopio, y KI elimina errores acumulados. Usa "Cargar en Placa (USB)" para probarlo en el robot.'
              : 'This controller holds straight heading by compensating motor differences. KP corrects current heading error, KD damps oscillations via the gyro, and KI eliminates steady-state drift. Click "Upload to Board (USB)" to test on your robot.'}
          </p>
        </details>

        {/* Web Bluetooth availability notice */}
        {!bluetoothSupported && (
          <div className="mb-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs text-rose-800 dark:text-rose-200">
            {lang === 'es' ? (
              <>
                <strong>Web Bluetooth no disponible aquí.</strong> Usa Chrome o Edge en{' '}
                <code className="font-mono">localhost</code> / <code className="font-mono">https://</code>, o{' '}
                <strong>Probar sin placa</strong> / <strong>Cargar en Placa (USB)</strong>.
              </>
            ) : (
              <>
                <strong>Web Bluetooth unavailable here.</strong> Use Chrome or Edge on{' '}
                <code className="font-mono">localhost</code> / <code className="font-mono">https://</code>, or try{' '}
                <strong>Demo mode</strong> / <strong>Upload to Board (USB)</strong>.
              </>
            )}
          </div>
        )}

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(310px,430px)_1fr] gap-4 items-start">
          {/* Left column: Sticky Compass */}
          <section className="lg:sticky lg:top-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <h2 className="text-sm font-bold tracking-tight">Rumbo</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
              Toca el dial para orientar el robot hacia ese ángulo. Positivo es a la derecha.
            </p>

            <svg
              ref={dialRef}
              viewBox="0 0 400 400"
              role="img"
              aria-label="Brújula con el rumbo del SumoBot"
              onPointerMove={(e) => {
                if (!connected) {
                  setAimAngle(null);
                  return;
                }
                setAimAngle(pointerToAngle(e));
              }}
              onPointerLeave={() => setAimAngle(null)}
              onClick={(e) => {
                const a = pointerToAngle(e);
                if (a !== null && connected) {
                  sendLine(`FACE|${a}|${formatShortNum(tvel)}`);
                }
              }}
              className="w-full h-auto block touch-none cursor-crosshair select-none"
            >
              {/* Markings */}
              {dialMarkings.map((t, i) => (
                <g key={i}>
                  <line
                    x1={t.x1}
                    y1={t.y1}
                    x2={t.x2}
                    y2={t.y2}
                    stroke={
                      t.major
                        ? darkMode
                          ? '#e2e8f0'
                          : '#15283a'
                        : darkMode
                          ? '#64748b'
                          : '#566a78'
                    }
                    strokeWidth={t.major ? 2.5 : 1}
                  />
                  {t.label && t.tx !== undefined && t.ty !== undefined && (
                    <text
                      x={t.tx}
                      y={t.ty}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="16"
                      fontWeight="600"
                      fill={
                        t.isZero
                          ? darkMode
                            ? '#f8fafc'
                            : '#0f172a'
                          : darkMode
                            ? '#94a3b8'
                            : '#566a78'
                      }
                    >
                      {t.label}
                    </text>
                  )}
                </g>
              ))}

              <circle
                cx={CX}
                cy={CY}
                r={DIAL_R}
                fill="none"
                stroke={darkMode ? '#e2e8f0' : '#15283a'}
                strokeWidth="2"
              />

              {/* Reference arc */}
              {arcPath && (
                <path
                  d={arcPath}
                  fill="none"
                  stroke="#7a3fbf"
                  strokeWidth="10"
                  strokeLinecap="round"
                  opacity="0.55"
                />
              )}

              {/* Reference triangle */}
              <polygon
                points={`${refTip[0]},${refTip[1]} ${refLeft[0]},${refLeft[1]} ${refRight[0]},${refRight[1]}`}
                fill="#7a3fbf"
              />

              {/* Hover aim guide */}
              {aimAngle !== null && aimCoords && aimTxtCoords && (
                <g>
                  <line
                    x1={CX}
                    y1={CY}
                    x2={aimCoords[0]}
                    y2={aimCoords[1]}
                    stroke="#f5b700"
                    strokeWidth="3"
                    strokeDasharray="6 6"
                  />
                  <text
                    x={aimTxtCoords[0]}
                    y={aimTxtCoords[1]}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="19"
                    fontWeight="700"
                    fill={darkMode ? '#f8fafc' : '#15283a'}
                  >
                    {`${aimAngle > 0 ? '+' : ''}${aimAngle}°`}
                  </text>
                </g>
              )}

              {/* Rover top-down graphic */}
              <g transform={`translate(${CX} ${CY}) rotate(${heading})`}>
                <rect
                  x="-52"
                  y="-34"
                  width="14"
                  height="44"
                  rx="4"
                  fill={darkMode ? '#e2e8f0' : '#15283a'}
                />
                <rect
                  x="38"
                  y="-34"
                  width="14"
                  height="44"
                  rx="4"
                  fill={darkMode ? '#e2e8f0' : '#15283a'}
                />
                <rect
                  x="-40"
                  y="-50"
                  width="80"
                  height="96"
                  rx="12"
                  fill="#f5b700"
                  stroke={darkMode ? '#e2e8f0' : '#15283a'}
                  strokeWidth="3"
                />
                <polygon points="0,-40 -16,-14 16,-14" fill="#15283a" />
              </g>
            </svg>

            {/* 4 tabular telemetry readouts */}
            <dl className="grid grid-cols-2 border-t border-slate-200 dark:border-slate-800 mt-2">
              <div className="p-2.5 border-r border-b border-slate-200 dark:border-slate-800">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Rumbo</dt>
                <dd className="text-3xl font-bold font-mono tabular-nums leading-tight">
                  {connected ? formatAngle(heading) : '—'}
                </dd>
              </div>
              <div className="p-2.5 border-b border-slate-200 dark:border-slate-800">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Referencia</dt>
                <dd className="text-2xl font-bold font-mono tabular-nums text-violet-600 dark:text-violet-400 leading-tight">
                  {connected ? formatAngle(refAngle) : '—'}
                </dd>
              </div>
              <div className="p-2.5 border-r border-slate-200 dark:border-slate-800">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Estado</dt>
                <dd className="text-xl font-bold font-mono tabular-nums leading-tight">
                  {modeLabel}
                </dd>
              </div>
              <div className="p-2.5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">En cola</dt>
                <dd className="text-xl font-bold font-mono tabular-nums leading-tight">
                  {queueLen}
                </dd>
              </div>
            </dl>
          </section>

          {/* Right column: Precise Moves, Joystick + Sequence, Calibration */}
          <div className="flex flex-col gap-4">
            {/* Precise Moves */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <h2 className="text-sm font-bold tracking-tight">Movimientos precisos</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                El robot mantiene el rumbo con el giroscopio. Los giros se suman a la referencia.
              </p>

              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-[7.5em_1fr_3.5em] items-center gap-3">
                  <label htmlFor="rover-vel" className="font-medium">
                    Velocidad
                  </label>
                  <input
                    id="rover-vel"
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={vel}
                    onChange={(e) => setVel(Number(e.target.value))}
                    className="accent-slate-900 dark:accent-sky-500"
                  />
                  <output className="text-right font-mono font-bold tabular-nums">
                    {formatShortNum(vel)}
                  </output>
                </div>

                <div className="grid grid-cols-[7.5em_1fr_3.5em] items-center gap-3">
                  <label htmlFor="rover-dur" className="font-medium">
                    Duración
                  </label>
                  <input
                    id="rover-dur"
                    type="range"
                    min={0.2}
                    max={5}
                    step={0.1}
                    value={dur}
                    onChange={(e) => setDur(Number(e.target.value))}
                    className="accent-slate-900 dark:accent-sky-500"
                  />
                  <output className="text-right font-mono font-bold tabular-nums">
                    {formatShortNum(dur)} s
                  </output>
                </div>

                <div className="grid grid-cols-[7.5em_1fr_3.5em] items-center gap-3">
                  <label htmlFor="rover-tvel" className="font-medium">
                    Vel. de giro
                  </label>
                  <input
                    id="rover-tvel"
                    type="range"
                    min={0.2}
                    max={0.7}
                    step={0.05}
                    value={tvel}
                    onChange={(e) => setTvel(Number(e.target.value))}
                    className="accent-slate-900 dark:accent-sky-500"
                  />
                  <output className="text-right font-mono font-bold tabular-nums">
                    {formatShortNum(tvel)}
                  </output>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                <button
                  type="button"
                  disabled={!connected}
                  onClick={() => sendLine(`FWD|${formatShortNum(dur)}|${formatShortNum(vel)}`)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-900 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                >
                  Avanzar
                </button>
                <button
                  type="button"
                  disabled={!connected}
                  onClick={() => sendLine(`BACK|${formatShortNum(dur)}|${formatShortNum(vel)}`)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-900 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                >
                  Retroceder
                </button>
              </div>

              <div className="flex flex-wrap gap-2 mt-2">
                {[-90, -45, -15, 15, 45, 90, 180].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    disabled={!connected}
                    onClick={() => sendLine(`TURN|${deg}|${formatShortNum(tvel)}`)}
                    className="min-w-[54px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-violet-600 text-violet-700 dark:border-violet-400 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/40 disabled:opacity-40 font-mono tabular-nums"
                  >
                    {deg > 0 && deg !== 180 ? `+${deg}°` : `${deg}°`}
                  </button>
                ))}
              </div>
            </section>

            {/* Manual Joystick + Sequence */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Manual Joystick */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col">
                <h2 className="text-sm font-bold tracking-tight">Manejo manual</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Mantén presionado y arrastra. Al soltar, el robot se detiene.
                </p>

                <div
                  ref={padRef}
                  aria-label="Joystick"
                  onPointerDown={(e) => {
                    if (!connectedRef.current) {
                      appendLog('Conecta el robot o usa la demo', 'falla');
                      return;
                    }
                    e.currentTarget.setPointerCapture(e.pointerId);
                    joyRef.current.active = true;
                    updateJoystickFromEvent(e);
                    startManualLoop();
                  }}
                  onPointerMove={(e) => {
                    if (joyRef.current.active) updateJoystickFromEvent(e);
                  }}
                  onPointerUp={() => {
                    if (!joyRef.current.active) return;
                    joyRef.current = { x: 0, y: 0, active: false };
                    setKnobOffset({ x: 0, y: 0, active: false });
                    stopManualIfIdle();
                  }}
                  onPointerCancel={() => {
                    if (!joyRef.current.active) return;
                    joyRef.current = { x: 0, y: 0, active: false };
                    setKnobOffset({ x: 0, y: 0, active: false });
                    stopManualIfIdle();
                  }}
                  className="relative w-48 aspect-square mx-auto my-1 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 touch-none select-none cursor-grab active:cursor-grabbing"
                >
                  <div className="absolute left-1/2 top-[8%] bottom-[8%] w-px bg-slate-200 dark:bg-slate-800" />
                  <div className="absolute top-1/2 left-[8%] right-[8%] h-px bg-slate-200 dark:bg-slate-800" />
                  <div
                    className={`absolute w-[30%] h-[30%] left-[35%] top-[35%] rounded-full transition-transform duration-100 ${
                      knobOffset.active
                        ? 'bg-emerald-600 transition-none'
                        : 'bg-slate-800 dark:bg-slate-200'
                    }`}
                    style={{
                      transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                    }}
                  />
                </div>

                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 mt-2">
                  Flechas o WASD para manejar, espacio para detener
                </p>
              </section>

              {/* Sequence Editor */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col">
                <h2 className="text-sm font-bold tracking-tight">Secuencia</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  Una orden por línea. El robot las ejecuta en orden.
                </p>
                <textarea
                  aria-label="Secuencia"
                  spellCheck={false}
                  value={sequenceText}
                  onChange={(e) => setSequenceText(e.target.value)}
                  className="flex-1 min-h-[160px] w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs leading-relaxed resize-y"
                />
                <div className="flex flex-wrap items-center gap-2 mt-2.5">
                  <select
                    aria-label="Secuencias de ejemplo"
                    value={presetKey}
                    onChange={(e) => {
                      const nextKey = e.target.value as RoverPresetKey;
                      setPresetKey(nextKey);
                      setSequenceText(ROVER_PRESETS[nextKey]);
                    }}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  >
                    <option value="cuadrado">Cuadrado</option>
                    <option value="idavuelta">Ida y vuelta</option>
                    <option value="zigzag">Zigzag</option>
                    <option value="giro360">Prueba de 360°</option>
                  </select>
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={executeSequence}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700 disabled:opacity-40"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Ejecutar</span>
                  </button>
                </div>
              </section>
            </div>

            {/* Calibration & Settings */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <details>
                <summary className="cursor-pointer text-sm font-bold tracking-tight flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-600" />
                  <span>Calibración y ajustes</span>
                </summary>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 mb-3">
                  Calibra con el robot quieto sobre la mesa. “Detectar eje (EJE)” avanza 0.5 s con
                  espacio libre al frente para activar la verificación del acelerómetro.
                </p>

                <div className="flex flex-wrap gap-2">
                  {[
                    { cmd: 'CAL', label: 'Calibrar giroscopio' },
                    { cmd: 'ZERO', label: 'Fijar cero' },
                    { cmd: 'EJE', label: 'Detectar eje (EJE)' },
                    { cmd: 'STAT', label: 'Ver parámetros' },
                    { cmd: 'PING', label: 'Ping' },
                  ].map((item) => (
                    <button
                      key={item.cmd}
                      type="button"
                      disabled={!connected}
                      onClick={() => sendLine(item.cmd)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:border-sky-500 disabled:opacity-40"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {(detectedAxis !== null || suggestedRg !== null || lastEmax !== null || lastAccel !== null) && (
                  <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                    {detectedAxis !== null && (
                      <div className="font-mono">
                        <span className="text-slate-500 dark:text-slate-400">Eje frente: </span>
                        <span
                          className={
                            detectedAxis === 'uncalibrated'
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          }
                        >
                          {detectedAxis === 'uncalibrated' ? 'Sin calibrar' : detectedAxis}
                        </span>
                      </div>
                    )}

                    {lastEmax && (
                      <div className="font-mono">
                        <span className="text-slate-500 dark:text-slate-400">Desvío máx: </span>
                        <span className="font-semibold">
                          {lastEmax.maxErrorDeg.toFixed(1)}°@{lastEmax.atSec.toFixed(1)}s
                        </span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">
                          (c={lastEmax.maxCorr.toFixed(2)})
                        </span>
                      </div>
                    )}

                    {lastAccel && (
                      <div className="font-mono">
                        <span className="text-slate-500 dark:text-slate-400">IMU: </span>
                        <span>
                          arr {lastAccel.launchG}g · fre {lastAccel.brakeG}g · vib {lastAccel.vibG}g
                        </span>
                      </div>
                    )}

                    {suggestedRg !== null && (
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() => {
                          const formatted = suggestedRg.toFixed(3);
                          sendLine(`SET|RG|${formatted}`);
                          setParamKey('RG');
                          setParamValue(formatted);
                        }}
                        className="ml-auto px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-40 font-mono"
                      >
                        Aplicar RG ({suggestedRg.toFixed(3)})
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <select
                    aria-label="Parámetro"
                    value={paramKey}
                    onChange={(e) => setParamKey(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  >
                    {ROVER_PARAM_KEYS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {lang === 'es' ? p.labelEs : p.labelEn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="any"
                    placeholder={
                      selectedParamMeta ? `${selectedParamMeta.defaultValue}` : 'valor'
                    }
                    aria-label="Valor"
                    value={paramValue}
                    onChange={(e) => setParamValue(e.target.value)}
                    className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() => {
                      if (paramValue === '') {
                        appendLog(`Escribe un valor para ${paramKey}`, 'falla');
                        return;
                      }
                      sendLine(`SET|${paramKey}|${paramValue}`);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-sky-500 disabled:opacity-40"
                  >
                    Aplicar
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-2.5">
                  <input
                    type="text"
                    placeholder="Orden libre, p. ej. HEADING|0|0.5|3"
                    aria-label="Orden libre"
                    value={freeCmd}
                    onChange={(e) => setFreeCmd(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && freeCmd.trim()) {
                        sendLine(freeCmd.trim());
                        setFreeCmd('');
                      }
                    }}
                    className="flex-1 min-w-[180px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() => {
                      if (!freeCmd.trim()) return;
                      sendLine(freeCmd.trim());
                      setFreeCmd('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-sky-500 disabled:opacity-40"
                  >
                    <Send className="w-3 h-3" />
                    <span>Enviar</span>
                  </button>
                </div>
              </details>
            </section>
          </div>
        </div>

        {/* Bottom Log panel */}
        <section className="mt-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-4">
              <h2 className="text-sm font-bold tracking-tight">Registro</h2>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rawLog}
                  onChange={(e) => setRawLog(e.target.checked)}
                  className="accent-sky-600"
                />
                <span>Datos crudos</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              {demoMode && (
                <button
                  type="button"
                  onClick={() => sendLine('ZERO')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border border-slate-200 dark:border-slate-700 hover:border-sky-500"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Cero</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setLogs([])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border border-slate-200 dark:border-slate-700 hover:border-sky-500"
              >
                <Trash2 className="w-3 h-3" />
                <span>Limpiar</span>
              </button>
            </div>
          </div>

          <div
            ref={logContainerRef}
            role="log"
            aria-live="polite"
            className="h-44 overflow-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-2.5 font-mono text-xs leading-relaxed"
          >
            {logs.map((item) => (
              <div
                key={item.id}
                className={
                  item.kind === 'falla'
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : item.kind === 'alerta'
                      ? 'text-amber-700 dark:text-amber-400 font-semibold'
                      : item.kind === 'nota'
                        ? 'text-violet-700 dark:text-violet-400'
                        : item.kind === 'tx'
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-slate-800 dark:text-slate-200'
                }
              >
                <time className="opacity-70 mr-2">{item.time}</time>
                {item.text}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Floating Emergency STOP button */}
      <button
        type="button"
        aria-label="Detener el robot"
        onClick={stopAll}
        className="fixed right-5 bottom-5 z-30 w-20 h-20 rounded-full border-4 border-white dark:border-slate-950 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-lg tracking-wide shadow-lg ring-2 ring-rose-600 transition-transform"
      >
        STOP
      </button>
    </div>
  );
};
