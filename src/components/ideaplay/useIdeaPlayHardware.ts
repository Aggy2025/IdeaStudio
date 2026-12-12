import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_CALIBRATION,
  DEFAULT_TELEMETRY,
  IDEAPLAY_CIRCUITPYTHON_CODE,
  IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE,
  computeControlInput,
  computeTiltDegrees,
  formatIdeaPlayMatrixCommand,
  formatIdeaPlayRgbCommand,
  parseIdeaPlayTelemetryLine,
  type ControlInputState,
  type IdeaPlayCalibration,
  type IdeaPlayFirmwareKind,
  type IdeaSenseTelemetry,
} from '../../core/ideaplay/ideaPlayEngine';
import { WebSerialCircuitPythonClient } from '../../core/serial/webSerialClient';

export interface IdeaPlayUploadNotice {
  kind: 'ok' | 'info' | 'error';
  text: string;
}

export function playArcadeTone(
  muted: boolean,
  freq: number,
  durationMs: number,
  type: OscillatorType = 'square',
  volume = 0.05,
): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const g = (window as unknown as { __ideaplayAudioCtx?: AudioContext });
    if (!g.__ideaplayAudioCtx) {
      g.__ideaplayAudioCtx = new AudioCtx();
    }
    const ctx = g.__ideaplayAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // ignore Web Audio autoplay restrictions
  }
}

export function useIdeaPlayHardware(onPauseToggle?: () => void) {
  const [usbConnected, setUsbConnected] = useState(false);
  const [usbConnecting, setUsbConnecting] = useState(false);
  const [usbError, setUsbError] = useState<string | null>(null);
  const [uploadingCode, setUploadingCode] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<IdeaPlayUploadNotice | null>(null);
  const [firmwareKind, setFirmwareKind] = useState<IdeaPlayFirmwareKind>('ideasense');
  const [muted, setMuted] = useState(false);
  const [telemetry, setTelemetry] = useState<IdeaSenseTelemetry>(DEFAULT_TELEMETRY);
  const [calibration, setCalibration] = useState<IdeaPlayCalibration>(DEFAULT_CALIBRATION);
  const [matrixPreview, setMatrixPreview] = useState<number[]>(() => Array(25).fill(0));

  const telemetryRef = useRef<IdeaSenseTelemetry>(DEFAULT_TELEMETRY);
  const calibrationRef = useRef<IdeaPlayCalibration>(DEFAULT_CALIBRATION);
  const useImuRef = useRef(false);
  const uploadingRef = useRef(false);
  const keySetRef = useRef<Set<string>>(new Set());
  const padAxesRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const padButtonsRef = useRef<{ a: boolean; b: boolean; c: boolean }>({ a: false, b: false, c: false });

  const clientRef = useRef<WebSerialCircuitPythonClient | null>(null);
  const lastSerialSendRef = useRef(0);
  const lastMatrixStrRef = useRef('');

  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  useEffect(() => {
    useImuRef.current = usbConnected;
  }, [usbConnected]);

  // Initialize shared CircuitPython Web Serial client for telemetry + code flashing
  useEffect(() => {
    const client = new WebSerialCircuitPythonClient();
    client.onLine = (line) => {
      if (uploadingRef.current) return;
      const pkt = parseIdeaPlayTelemetryLine(line);
      if (pkt) {
        telemetryRef.current = pkt;
        setTelemetry(pkt);
      }
    };
    client.onStatusChange = (connected) => {
      setUsbConnected(connected);
    };
    clientRef.current = client;
    return () => {
      void client.disconnect();
      clientRef.current = null;
    };
  }, []);

  // Keyboard listener (WASD / Arrows + Space/K/L + P pause + M mute)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }
      if (key === 'p' && !e.repeat) {
        onPauseToggle?.();
      }
      if (key === 'm' && !e.repeat) {
        setMuted((v) => !v);
      }
      keySetRef.current.add(key);
    };
    const up = (e: KeyboardEvent) => {
      keySetRef.current.delete(e.key.toLowerCase());
    };
    const blur = () => keySetRef.current.clear();

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [onPauseToggle]);

  const disconnectUsb = useCallback(async () => {
    await clientRef.current?.disconnect();
    setUsbConnected(false);
  }, []);

  const connectUsb = useCallback(async () => {
    if (!WebSerialCircuitPythonClient.isSupported()) {
      setUsbError('Tu navegador no soporta Web Serial. Usa Google Chrome o Microsoft Edge en escritorio, o juega con teclado o Pad Virtual.');
      return;
    }

    const client = clientRef.current;
    if (!client) return;

    setUsbError(null);
    setUsbConnecting(true);
    try {
      await client.connect(true);
    } catch (err) {
      if (err instanceof Error && err.name === 'NotFoundError') {
        return;
      }
      setUsbError(
        err instanceof Error
          ? err.message
          : 'No se pudo abrir el puerto USB de IdeaBoard.',
      );
      await disconnectUsb();
    } finally {
      setUsbConnecting(false);
    }
  }, [disconnectUsb]);

  const uploadCodeToBoard = useCallback(async (kindOverride?: IdeaPlayFirmwareKind) => {
    const targetKind = kindOverride ?? firmwareKind;
    const codeToFlash =
      targetKind === 'sumobot' ? IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE : IDEAPLAY_CIRCUITPYTHON_CODE;

    if (!WebSerialCircuitPythonClient.isSupported()) {
      const msg = 'Tu navegador no soporta Web Serial. Usa Google Chrome o Microsoft Edge para cargar code.py por USB.';
      setUsbError(msg);
      setUploadNotice({ kind: 'error', text: msg });
      return;
    }

    const client = clientRef.current;
    if (!client) return;

    setUsbError(null);
    setUploadNotice(null);
    setUploadingCode(true);
    uploadingRef.current = true;

    try {
      if (!client.isConnected()) {
        await client.connect(true);
      }

      const writeRes = await client.writeBoardFile('code.py', codeToFlash);
      if (writeRes.saved) {
        await client.softReboot();
        setUploadNotice({
          kind: 'ok',
          text: targetKind === 'sumobot'
            ? 'code.py (Solo IdeaBoard / Sumobot) guardado y ejecutándose. ¡Listo para el Dojo Sumo!'
            : 'code.py guardado y ejecutándose en IdeaBoard. ¡Ya puedes jugar con la placa!',
        });
      } else if (writeRes.readOnly) {
        await client.runCodeInRepl(codeToFlash);
        setUploadNotice({
          kind: 'info',
          text: 'Código ejecutándose en vivo en la placa (CIRCUITPY está en solo-lectura por USB; también puedes copiar code.py manualmente si deseas dejarlo fijo).',
        });
      } else {
        throw new Error(writeRes.error || 'No se pudo cargar code.py en la IdeaBoard.');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'NotFoundError') {
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el código en IdeaBoard.';
      setUploadNotice({ kind: 'error', text: msg });
    } finally {
      uploadingRef.current = false;
      setUploadingCode(false);
    }
  }, [firmwareKind]);

  const calibrateCenter = useCallback(() => {
    const { rollDeg, pitchDeg } = computeTiltDegrees(telemetryRef.current);
    setCalibration((prev) => ({
      ...prev,
      offsetRollDeg: rollDeg,
      offsetPitchDeg: pitchDeg,
    }));
  }, []);

  const updateEnvironmentTelemetry = useCallback((patch: Partial<Pick<IdeaSenseTelemetry, 'temp' | 'light'>>) => {
    const next = { ...telemetryRef.current, ...patch };
    telemetryRef.current = next;
    setTelemetry(next);
  }, []);

  const sendHardwareFeedback = useCallback((bits: number[], rgb?: [number, number, number]) => {
    const key = bits.map((b) => (b ? '1' : '0')).join('');
    if (key !== lastMatrixStrRef.current) {
      lastMatrixStrRef.current = key;
      setMatrixPreview(bits.slice(0, 25));
    }

    const client = clientRef.current;
    if (!client || !client.isConnected() || uploadingRef.current) return;
    const now = performance.now();
    if (now - lastSerialSendRef.current < 70) return;
    lastSerialSendRef.current = now;
    const lines = [formatIdeaPlayMatrixCommand(bits)];
    if (rgb) lines.push(formatIdeaPlayRgbCommand(rgb[0], rgb[1], rgb[2]));
    void client.writeRaw(lines.join('\n') + '\n').catch(() => {
      // ignore transient write failure
    });
  }, []);

  const readControlInput = useCallback((): ControlInputState => {
    const keys = keySetRef.current;
    const kx =
      (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
      (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const ky =
      (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
      (keys.has('w') || keys.has('arrowup') ? 1 : 0);

    return computeControlInput({
      telemetry: telemetryRef.current,
      calibration: calibrationRef.current,
      useImu: useImuRef.current,
      keyboardAxes: { x: kx, y: ky },
      keyboardButtons: {
        a: keys.has(' ') || keys.has('j'),
        b: keys.has('k'),
        c: keys.has('l'),
      },
      padAxes: padAxesRef.current,
      padButtons: padButtonsRef.current,
    });
  }, []);

  const setPadAxes = useCallback((x: number, y: number) => {
    padAxesRef.current = { x, y };
  }, []);

  const setPadButton = useCallback((btn: 'a' | 'b' | 'c', pressed: boolean) => {
    padButtonsRef.current = { ...padButtonsRef.current, [btn]: pressed };
  }, []);

  const setSimulatedSonar = useCallback((active: boolean) => {
    if (clientRef.current?.isConnected()) return;
    const next: IdeaSenseTelemetry = {
      ...telemetryRef.current,
      dist: active ? 16 : -1,
    };
    telemetryRef.current = next;
    setTelemetry(next);
  }, []);

  return {
    usbConnected,
    usbConnecting,
    usbError,
    uploadingCode,
    uploadNotice,
    firmwareKind,
    setFirmwareKind,
    muted,
    setMuted,
    telemetry,
    calibration,
    setCalibration,
    matrixPreview,
    connectUsb,
    disconnectUsb,
    uploadCodeToBoard,
    calibrateCenter,
    updateEnvironmentTelemetry,
    sendHardwareFeedback,
    readControlInput,
    setPadAxes,
    setPadButton,
    setSimulatedSonar,
  };
}
