import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Copy,
  Download,
  FileSpreadsheet,
  Play,
  RotateCcw,
  Settings,
  Square,
  Stethoscope,
  Trash2,
  Usb,
  Volume2,
  X,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import {
  DEFAULT_SENSORS_CONFIG,
  VERSION_SPECS,
  buildDiagnosticsProgram,
  buildDownloadableCodePy,
  buildSensorsProgramV1,
  buildSensorsProgramV2,
  detectVersionMismatch,
  isIrTriggered,
  matchNormalReplPrompt,
  matchPressAnyKeyPrompt,
  matchRawReplPrompt,
  normalizeColorReading,
  normalizeConfig,
  parseDataLine,
  type ColorNormalized,
  type SensorSample,
  type SensorsConfig,
  type SumobotVersion,
} from '../core/sensors/sumobotSensorsProtocol';
import { getSafeSerialSignals } from '../core/serial/webSerialClient';
import { HelpTip } from './HelpTip';

interface SerialPortEventsLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  setSignals?(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
  getInfo?(): { usbVendorId?: number; usbProductId?: number };
  addEventListener?(type: string, listener: () => void): void;
}

interface NavigatorSerial extends Navigator {
  serial?: {
    requestPort(options?: Record<string, unknown>): Promise<SerialPortEventsLike>;
  };
}

interface ChartConfig {
  min?: number;
  max?: number;
  span?: number;
  emptyMax?: number;
  dashLast?: boolean;
}

class ChartBuffer {
  rows: number[][] = [];
  n: number;
  opts: ChartConfig;
  windowSec = 10;

  constructor(n: number, opts: ChartConfig = {}) {
    this.n = n;
    this.opts = opts;
  }

  push(tSec: number, vals: number[]) {
    this.rows.push([tSec, ...vals]);
    const cutoff = tSec - this.windowSec - 1;
    while (this.rows.length > 0 && this.rows[0][0] < cutoff) {
      this.rows.shift();
    }
  }

  clear() {
    this.rows = [];
  }

  draw(canvas: HTMLCanvasElement | null, darkMode: boolean, lang: LangCode = 'es') {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const muted = darkMode ? '#94a3b8' : '#64748b';
    const gridLine = darkMode ? '#1e293b' : '#e2e8f0';
    const colors = darkMode
      ? ['#ff922b', '#69db7c', '#4dabf7', '#da77f2', '#94a3b8']
      : ['#d9480f', '#2b8a3e', '#1c7ed6', '#9c36b5', '#868e96'];

    const L = 40;
    const R = 8;
    const T = 6;
    const B = 16;
    const pw = Math.max(10, w - L - R);
    const ph = Math.max(10, h - T - B);

    let lo = this.opts.min;
    let hi = this.opts.max;
    if (lo === undefined || hi === undefined) {
      let minV = Infinity;
      let maxV = -Infinity;
      for (const row of this.rows) {
        for (let k = 1; k <= this.n; k++) {
          const v = row[k];
          if (Number.isFinite(v)) {
            minV = Math.min(minV, v);
            maxV = Math.max(maxV, v);
          }
        }
      }
      if (!Number.isFinite(minV)) {
        if (lo !== undefined && hi === undefined) {
          hi = this.opts.emptyMax ?? lo + (this.opts.span ?? 10);
        } else {
          minV = -1;
          maxV = 1;
        }
      }
      if (lo === undefined || hi === undefined) {
        const span = this.opts.span ?? 0.5;
        if (maxV - minV < span) {
          const mid = (maxV + minV) / 2;
          minV = mid - span / 2;
          maxV = mid + span / 2;
        }
        const pad = (maxV - minV) * 0.08;
        if (lo === undefined) lo = minV - pad;
        if (hi === undefined) hi = maxV + pad;
      }
    }

    const now = performance.now() / 1000;
    const t0 = now - this.windowSec;
    const mapX = (t: number) => L + ((t - t0) / this.windowSec) * pw;
    const mapY = (v: number) => T + (1 - (v - lo!) / (hi! - lo!)) * ph;

    ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = muted;
    ctx.strokeStyle = gridLine;
    ctx.lineWidth = 1;

    for (let k = 0; k <= 4; k++) {
      const val = lo + ((hi - lo) * k) / 4;
      const yy = mapY(val);
      ctx.beginPath();
      ctx.moveTo(L, yy);
      ctx.lineTo(w - R, yy);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(Math.abs(hi - lo) >= 50 ? val.toFixed(0) : val.toFixed(1), L - 5, yy + 3.5);
    }

    if (lo < 0 && hi > 0) {
      ctx.strokeStyle = muted;
      ctx.beginPath();
      ctx.moveTo(L, mapY(0));
      ctx.lineTo(w - R, mapY(0));
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = muted;
    ctx.fillText(lang === 'en' ? `last ${this.windowSec} s` : `últimos ${this.windowSec} s`, L, h - 3);

    for (let k = 1; k <= this.n; k++) {
      const dash = Boolean(this.opts.dashLast && k === this.n);
      ctx.strokeStyle = colors[k - 1] ?? muted;
      ctx.lineWidth = dash ? 1.2 : 1.8;
      ctx.setLineDash(dash ? [5, 4] : []);
      ctx.beginPath();
      let pen = false;
      for (const row of this.rows) {
        if (row[0] < t0 - 0.2) continue;
        const val = row[k];
        if (!Number.isFinite(val)) {
          pen = false;
          continue;
        }
        const px = mapX(row[0]);
        const py = mapY(val);
        if (pen) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
        pen = true;
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}

type LogTone = 'info' | 'sys' | 'err' | 'boot';
interface SensorLogEntry {
  id: number;
  time: string;
  text: string;
  tone: LogTone;
}

interface SumobotSensorsViewProps {
  lang: LangCode;
  darkMode: boolean;
  isWorkspaceSerialConnected: boolean;
  onReleaseWorkspaceSerial: () => Promise<void>;
}

const CFG_STORAGE_KEY = 'sumobotV2Cfg';
const VER_STORAGE_KEY = 'sumobotVer';

export const SumobotSensorsView: React.FC<SumobotSensorsViewProps> = ({
  lang,
  darkMode,
  isWorkspaceSerialConnected,
  onReleaseWorkspaceSerial,
}) => {
  const [version, setVersion] = useState<SumobotVersion>(() => {
    try {
      const saved = localStorage.getItem(VER_STORAGE_KEY);
      if (saved === 'v1' || saved === 'v2') return saved;
    } catch {
      // ignore storage errors
    }
    return 'v2';
  });

  const [cfg, setCfg] = useState<SensorsConfig>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CFG_STORAGE_KEY) || 'null');
      return normalizeConfig(saved, version);
    } catch {
      return { ...DEFAULT_SENSORS_CONFIG };
    }
  });

  const [statusText, setStatusText] = useState('Desconectado');
  const [statusTone, setStatusTone] = useState<'idle' | 'ok' | 'warn' | 'bad'>('idle');
  const [portConnected, setPortConnected] = useState(false);
  const [busyRepl, setBusyRepl] = useState(false);
  const [runningProgram, setRunningProgram] = useState<'sensores' | 'diagnostico' | null>(null);
  const [demoActive, setDemoActive] = useState(false);
  const [rawLogs, setRawLogs] = useState(false);
  const [recordingCsv, setRecordingCsv] = useState(false);
  const [colorCont, setColorCont] = useState(false);
  const [ledHex, setLedHex] = useState('#000000');
  const [cfgModalOpen, setCfgModalOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Modal draft fields
  const [draftNames, setDraftNames] = useState<[string, string, string, string]>(cfg.names);
  const [draftTrig, setDraftTrig] = useState(cfg.trig);
  const [draftEcho, setDraftEcho] = useState(cfg.echo);
  const [draftHz, setDraftHz] = useState(cfg.hz);

  // Live sensor state
  const [sample, setSample] = useState<SensorSample | null>(null);
  const [yawDeg, setYawDeg] = useState(0);
  const [bootState, setBootState] = useState<{
    status: 'idle' | 'pressed' | 'released';
    time: string;
    seen: boolean;
  }>({ status: 'idle', time: '—', seen: false });
  const [colorData, setColorData] = useState<{
    dark: number;
    R: number;
    G: number;
    B: number;
    norm: ColorNormalized;
  } | null>(null);

  const [logs, setLogs] = useState<SensorLogEntry[]>([
    {
      id: 1,
      time: new Date().toLocaleTimeString(),
      text: 'Listo. Conecta el Sumobot por USB y pulsa “Conectar Sumobot”, o prueba el demo.',
      tone: 'sys',
    },
  ]);

  // Refs for serial I/O, timers, charts & buffers
  const logIdRef = useRef(2);
  const portRef = useRef<SerialPortEventsLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const writerRef = useRef<WritableStreamDefaultWriter<Uint8Array> | null>(null);
  const readingRef = useRef(false);
  const busyReplRef = useRef(false);
  const runningRef = useRef<'sensores' | 'diagnostico' | null>(null);
  const versionRef = useRef<SumobotVersion>(version);
  const cfgRef = useRef<SensorsConfig>(cfg);
  const rawLogsRef = useRef(rawLogs);
  const recordingRef = useRef(recordingCsv);
  const csvRowsRef = useRef<string[]>([]);
  const rxBufRef = useRef('');
  const rxWaitRef = useRef('');
  const rxByteCountRef = useRef(0);
  const lastDataAtRef = useRef(0);
  const silenceUntilRef = useRef(0);
  const versionWarnedRef = useRef(false);
  const lastTRef = useRef<number | null>(null);
  const yawRef = useRef(0);
  const demoTimerRef = useRef<number | null>(null);

  // Chart canvases & ring buffers
  const chIRCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chDistCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chAccCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chGyrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chIRBufRef = useRef(new ChartBuffer(5, { min: 0, max: VERSION_SPECS[version].max, dashLast: true }));
  const chDistBufRef = useRef(new ChartBuffer(1, { min: 0, span: 10, emptyMax: 40 }));
  const chAccBufRef = useRef(new ChartBuffer(3, { span: 2 }));
  const chGyrBufRef = useRef(new ChartBuffer(3, { span: 0.5 }));
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const encRef = useRef(new TextEncoder());

  useEffect(() => {
    versionRef.current = version;
    chIRBufRef.current.opts.max = VERSION_SPECS[version].max;
  }, [version]);

  useEffect(() => {
    cfgRef.current = cfg;
    try {
      localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      // ignore
    }
  }, [cfg]);

  useEffect(() => {
    rawLogsRef.current = rawLogs;
  }, [rawLogs]);

  useEffect(() => {
    recordingRef.current = recordingCsv;
  }, [recordingCsv]);

  const appendLog = useCallback((text: string, tone: LogTone = 'info') => {
    const entry: SensorLogEntry = {
      id: logIdRef.current++,
      time: new Date().toLocaleTimeString(),
      text,
      tone,
    };
    setLogs((prev) => [...prev.slice(-280), entry]);
  }, []);

  useEffect(() => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs.length]);

  useEffect(() => {
    if (!cfgModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCfgModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cfgModalOpen]);

  // Animate 4 HiDPI canvas charts at display refresh rate
  useEffect(() => {
    let rafId = 0;
    const render = () => {
      chIRBufRef.current.draw(chIRCanvasRef.current, darkMode, lang);
      chDistBufRef.current.draw(chDistCanvasRef.current, darkMode, lang);
      chAccBufRef.current.draw(chAccCanvasRef.current, darkMode, lang);
      chGyrBufRef.current.draw(chGyrCanvasRef.current, darkMode, lang);
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [darkMode, lang]);

  const writeSerial = useCallback(async (txt: string) => {
    if (!writerRef.current) return;
    await writerRef.current.write(encRef.current.encode(txt));
  }, []);

  const setActiveProgram = useCallback((prog: 'sensores' | 'diagnostico' | null) => {
    runningRef.current = prog;
    setRunningProgram(prog);
    if (!prog) {
      setColorCont(false);
    }
  }, []);

  const handleSample = useCallback((next: SensorSample, rawLine: string) => {
    const v = versionRef.current;
    const mismatch = detectVersionMismatch(next, v);
    if (mismatch && !versionWarnedRef.current) {
      versionWarnedRef.current = true;
      appendLog(mismatch, 'err');
    }

    if (lastTRef.current !== null) {
      const dt = (next.t - lastTRef.current) / 1000;
      if (dt > 0 && dt < 1) {
        yawRef.current += (next.g[2] * dt * 180) / Math.PI;
      }
    }
    lastTRef.current = next.t;

    const nowSec = performance.now() / 1000;
    const validaDist = next.d > 0 && next.d < 400;
    chAccBufRef.current.push(nowSec, next.a);
    chGyrBufRef.current.push(nowSec, next.g);
    chDistBufRef.current.push(nowSec, [validaDist ? next.d : NaN]);
    chIRBufRef.current.push(nowSec, [
      ...next.ir.map((val) => (val >= 0 ? val : NaN)),
      cfgRef.current.umbral,
    ]);

    if (recordingRef.current) {
      csvRowsRef.current.push(rawLine.slice(2));
    }

    setSample(next);
    setYawDeg(Math.round((((yawRef.current % 360) + 540) % 360) - 180));
  }, [appendLog]);

  const processLine = useCallback((rawInput: string) => {
    const l = rawInput
      .replace(/^(>{1,3} ?)+/, '')
      .replace(/^raw REPL; CTRL-B to exit/, '')
      .replace(/^>?OK/, '')
      .trim();

    if (!l || /^Press any key|^soft reboot|^Adafruit CircuitPython|^Type "help/.test(l)) {
      return;
    }

    if (l.startsWith('D,')) {
      const parsed = parseDataLine(l, versionRef.current);
      if (!parsed) return;
      lastDataAtRef.current = performance.now();
      if (rawLogsRef.current) appendLog(l, 'info');
      handleSample(parsed, l);
      return;
    }

    if (/^BOOT,(PRESSED|RELEASED)$/.test(l)) {
      const pressed = l.endsWith('PRESSED');
      setBootState({
        status: pressed ? 'pressed' : 'released',
        time: new Date().toLocaleTimeString(),
        seen: true,
      });
      appendLog(`Botón BOOT ${pressed ? 'presionado' : 'liberado'}`, 'boot');
      return;
    }

    if (l.startsWith('C,')) {
      const parts = l.split(',').map(Number);
      if (parts.length >= 5 && parts.slice(1, 5).every((n) => Number.isFinite(n))) {
        const [, dark, R, G, B] = parts;
        setColorData({
          dark,
          R,
          G,
          B,
          norm: normalizeColorReading(dark, R, G, B),
        });
      }
      return;
    }

    if (l.startsWith('#ULTRA')) {
      const [, trig, echo] = l.split(/\s+/);
      if (trig && echo) {
        const same = trig === cfgRef.current.trig && echo === cfgRef.current.echo;
        appendLog(
          `Ultrasónico encontrado: TRIG ${trig} · ECHO ${echo}${
            same ? ' (coincide con la configuración)' : ' → configuración actualizada'
          }`,
          'sys',
        );
        if (!same) {
          setCfg((prev) => ({ ...prev, trig, echo }));
        }
      }
      return;
    }

    if (l.startsWith('#DIAG fin')) {
      setActiveProgram(null);
      appendLog('Diagnóstico terminado. Usa “Copiar” si necesitas compartir el registro.', 'sys');
      setStatusText('Conectado');
      setStatusTone('warn');
      void writeSerial('\x02');
      return;
    }

    if (l.startsWith('#ERR')) {
      appendLog(l.slice(1), 'err');
      return;
    }

    if (l.startsWith('#')) {
      appendLog(l.slice(1), 'sys');
      return;
    }

    if (
      performance.now() < silenceUntilRef.current &&
      /Traceback|KeyboardInterrupt|File "/.test(l)
    ) {
      return;
    }

    appendLog(l, /Traceback|Error|error:|File "/.test(l) ? 'err' : 'info');
  }, [appendLog, handleSample, setActiveProgram, writeSerial]);

  const receiveText = useCallback(
    (txt: string) => {
      rxWaitRef.current += txt;
      if (rxWaitRef.current.length > 4000) {
        rxWaitRef.current = rxWaitRef.current.slice(-2000);
      }
      rxBufRef.current += txt;
      let idx = rxBufRef.current.search(/[\r\n\x04]/);
      while (idx >= 0) {
        const ch = rxBufRef.current[idx];
        const line = rxBufRef.current.slice(0, idx);
        rxBufRef.current = rxBufRef.current.slice(idx + 1);
        if (line.trim()) {
          processLine(line.replace(/[\x00-\x08\x0b-\x1f]/g, '').trim());
        }
        if (ch === '\x04' && runningRef.current) {
          setActiveProgram(null);
          setStatusText('Programa terminó');
          setStatusTone('bad');
          appendLog('El programa terminó (revisa el error arriba).', 'err');
          void writeSerial('\x02');
        }
        idx = rxBufRef.current.search(/[\r\n\x04]/);
      }
      if (rxBufRef.current.length > 2000) {
        rxBufRef.current = '';
      }
    },
    [appendLog, processLine, setActiveProgram, writeSerial],
  );

  const cleanupPort = useCallback(() => {
    portRef.current = null;
    writerRef.current = null;
    readerRef.current = null;
    readingRef.current = false;
    rxByteCountRef.current = 0;
    setPortConnected(false);
    setActiveProgram(null);
    setBootState({ status: 'idle', time: '—', seen: false });
    if (!demoTimerRef.current) {
      setStatusText('Desconectado');
      setStatusTone('idle');
    }
  }, [setActiveProgram]);

  const stopProgram = useCallback(
    async (silent = false) => {
      if (!portRef.current || !runningRef.current) return;
      setActiveProgram(null);
      silenceUntilRef.current = performance.now() + 1500;
      await writeSerial('\x03');
      await new Promise((r) => setTimeout(r, 200));
      await writeSerial('\x02');
      await new Promise((r) => setTimeout(r, 150));
      if (!silent) {
        appendLog('Programa detenido. La placa queda en el REPL.', 'sys');
        setStatusText('Conectado');
        setStatusTone('warn');
      }
    },
    [appendLog, setActiveProgram, writeSerial],
  );

  const disconnectPort = useCallback(async () => {
    readingRef.current = false;
    try {
      if (runningRef.current) {
        await writeSerial('\x03');
        await new Promise((r) => setTimeout(r, 150));
        await writeSerial('\x02');
      }
    } catch {
      // ignore
    }
    try {
      await readerRef.current?.cancel();
    } catch {
      // ignore
    }
    try {
      writerRef.current?.releaseLock();
    } catch {
      // ignore
    }
    try {
      await portRef.current?.close();
    } catch {
      // ignore
    }
    cleanupPort();
  }, [cleanupPort, writeSerial]);

  const connectPort = useCallback(async () => {
    if (portRef.current) {
      await disconnectPort();
      return;
    }
    const nav = navigator as NavigatorSerial;
    if (!nav.serial) {
      appendLog('Este navegador no tiene Web Serial. Usa Chrome o Edge de escritorio.', 'err');
      return;
    }
    try {
      if (isWorkspaceSerialConnected) {
        appendLog('Liberando conexión USB del Espacio de Trabajo…', 'sys');
        await onReleaseWorkspaceSerial();
      }
      const port = await nav.serial.requestPort({});
      await port.open({ baudRate: 115200 });
      portRef.current = port;
      writerRef.current = port.writable ? port.writable.getWriter() : null;
      rxByteCountRef.current = 0;
      setPortConnected(true);
      setStatusText('Conectado');
      setStatusTone('warn');
      appendLog('Puerto abierto. Pulsa “Leer sensores”.', 'sys');
      try {
        await new Promise((r) => setTimeout(r, 120));
        await writerRef.current?.write(new TextEncoder().encode('\r\n'));
      } catch {}

      port.addEventListener?.('disconnect', () => {
        appendLog('La placa se desconectó.', 'err');
        cleanupPort();
      });

      const dec = new TextDecoder();
      readingRef.current = true;
      void (async () => {
        while (portRef.current && portRef.current.readable && readingRef.current) {
          const reader = portRef.current.readable.getReader();
          readerRef.current = reader;
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              if (value) {
                rxByteCountRef.current += value.byteLength;
                receiveText(dec.decode(value, { stream: true }));
              }
            }
          } catch (err) {
            if (readingRef.current) {
              appendLog(`Lectura: ${(err as Error).message}`, 'err');
            }
          } finally {
            try {
              reader.releaseLock();
            } catch {
              // ignore
            }
          }
        }
      })();
    } catch (err) {
      const msg = (err as Error).message || 'Cancelado';
      if (!/No port selected/i.test(msg)) {
        appendLog(`No se pudo abrir el puerto: ${msg}`, 'err');
      }
      portRef.current = null;
    }
  }, [appendLog, cleanupPort, disconnectPort, isWorkspaceSerialConnected, onReleaseWorkspaceSerial, receiveText]);

  const waitForRxCheck = async (check: (buf: string) => boolean, ms: number) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (!portRef.current) return false;
      if (check(rxWaitRef.current)) return true;
      await new Promise((r) => setTimeout(r, 30));
    }
    return false;
  };

  const enterRawRepl = async () => {
    for (let intento = 0; intento < 3; intento++) {
      if (!portRef.current || !writerRef.current) return false;
      rxWaitRef.current = '';
      await writeSerial('\r\x03\x03');
      await new Promise((r) => setTimeout(r, 250));
      if (!portRef.current) return false;
      await writeSerial('\r');

      const t0 = performance.now();
      while (performance.now() - t0 < 1200) {
        if (!portRef.current) return false;
        if (
          matchNormalReplPrompt(rxWaitRef.current) ||
          matchRawReplPrompt(rxWaitRef.current) ||
          matchPressAnyKeyPrompt(rxWaitRef.current)
        ) {
          break;
        }
        await new Promise((r) => setTimeout(r, 30));
      }

      if (matchPressAnyKeyPrompt(rxWaitRef.current)) {
        rxWaitRef.current = '';
        await writeSerial('\r');
        await new Promise((r) => setTimeout(r, 200));
      }

      rxWaitRef.current = '';
      await writeSerial('\x01');

      const t1 = performance.now();
      while (performance.now() - t1 < 1500) {
        if (!portRef.current) return false;
        if (matchRawReplPrompt(rxWaitRef.current)) return true;
        await new Promise((r) => setTimeout(r, 30));
      }
    }
    return false;
  };

  const runOnBoard = async (code: string, mode: 'sensores' | 'diagnostico') => {
    if (!portRef.current || busyReplRef.current) return;
    busyReplRef.current = true;
    setBusyRepl(true);
    try {
      await stopProgram(true);
      setStatusText('Preparando…');
      setStatusTone('warn');
      appendLog('Entrando al REPL…', 'sys');
      if (!(await enterRawRepl())) {
        await writeSerial('\x02');
        appendLog(
          'La placa no respondió al REPL. Pulsa “Reiniciar” o “REPL (Ctrl+C)” en la consola, o reconecta el cable USB.',
          'err',
        );
        setStatusText('Sin REPL');
        setStatusTone('bad');
        return;
      }
      const bytes = encRef.current.encode(code.replace(/\r\n/g, '\n'));
      for (let i = 0; i < bytes.length; i += 256) {
        await writerRef.current?.write(bytes.slice(i, i + 256));
        await new Promise((r) => setTimeout(r, 8));
      }
      rxWaitRef.current = '';
      setActiveProgram(mode);
      lastDataAtRef.current = performance.now();
      setBootState({ status: 'idle', time: '—', seen: false });
      await writeSerial('\x04');
      appendLog(`Programa “${mode}” enviado.`, 'sys');
      setStatusText(mode === 'sensores' ? 'Leyendo sensores' : 'Diagnóstico…');
      setStatusTone('ok');
    } finally {
      busyReplRef.current = false;
      setBusyRepl(false);
    }
  };

  const sendV2Command = async (cmd: string) => {
    if (runningRef.current === 'sensores' && versionRef.current === 'v2') {
      await writeSerial(cmd + '\n');
    }
  };

  // Silence watchdog
  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        runningRef.current === 'sensores' &&
        performance.now() - lastDataAtRef.current > 4000
      ) {
        appendLog(
          'Conectado pero sin datos hace 4 s. Revisa el registro por errores o pulsa “Reiniciar”.',
          'err',
        );
        lastDataAtRef.current = performance.now();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [appendLog]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (demoTimerRef.current) window.clearInterval(demoTimerRef.current);
      void disconnectPort();
    };
  }, [disconnectPort]);

  const toggleDemo = () => {
    if (demoTimerRef.current) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
      setDemoActive(false);
      setStatusText(portRef.current ? 'Conectado' : 'Desconectado');
      setStatusTone(portRef.current ? 'warn' : 'idle');
      return;
    }
    setDemoActive(true);
    setStatusText('Demo');
    setStatusTone('ok');
    const t0 = performance.now();
    let tick = 0;
    demoTimerRef.current = window.setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      const v = versionRef.current;
      const ir = [0, 1, 2, 3].map((i) =>
        Math.round(
          300 +
            250 * Math.sin(t * 0.9 + i * 1.7) +
            200 * (Math.sin(t * 0.9 + i * 1.7) > 0.7 ? 1 : 0),
        ),
      );
      const s5 = Math.round(400 + 50 * Math.sin(t));
      const scale = v === 'v1' ? 64 : 1;
      const ax = 0.6 * Math.sin(t * 1.3);
      const ay = 0.4 * Math.cos(t * 0.7);
      const az = 9.81 + 0.2 * Math.sin(t * 5);
      const gx = 0.1 * Math.sin(t * 2);
      const gy = 0.1 * Math.cos(t * 2);
      const gz = 0.8 * Math.sin(t * 0.5);
      const d = 35 + 25 * Math.sin(t * 0.6) + (Math.random() - 0.5) * 2;
      processLine(
        `D,${Math.round(t * 1000)},${ir.map((val) => val * scale).join(',')},${
          v === 'v1' ? -1 : s5
        },${ax.toFixed(2)},${ay.toFixed(2)},${az.toFixed(2)},${gx.toFixed(3)},${gy.toFixed(
          3,
        )},${gz.toFixed(3)},${d.toFixed(1)}`,
      );
      tick += 1;
      if (tick % 20 === 0 && v === 'v2') {
        const ch = Math.floor(t / 3) % 3;
        const base = [120, 140, 130];
        base[ch] += 500;
        processLine(`C,60,${base.join(',')}`);
      }
    }, 50);
  };

  const switchVersion = (nextVer: SumobotVersion) => {
    if (nextVer === version || runningProgram) return;
    setCfg((prev) => {
      const updatedUmb = { ...prev.umb, [version]: prev.umbral };
      return {
        ...prev,
        umb: updatedUmb,
        umbral: updatedUmb[nextVer],
      };
    });
    setVersion(nextVer);
    try {
      localStorage.setItem(VER_STORAGE_KEY, nextVer);
    } catch {
      // ignore
    }
    chAccBufRef.current.clear();
    chGyrBufRef.current.clear();
    chDistBufRef.current.clear();
    chIRBufRef.current.clear();
    yawRef.current = 0;
    lastTRef.current = null;
    versionWarnedRef.current = false;
    setSample(null);
    setYawDeg(0);
    if (!bootState.seen) {
      setBootState({ status: 'idle', time: '—', seen: false });
    }
    appendLog(`Interpretación cambiada a SumoBot ${VERSION_SPECS[nextVer].nombre}.`, 'sys');
  };

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const handleToggleCsv = () => {
    if (!recordingCsv) {
      csvRowsRef.current = [];
      setRecordingCsv(true);
      appendLog('Grabando…', 'sys');
      return;
    }
    setRecordingCsv(false);
    const head =
      't_ms,' +
      cfg.names.map((s) => s.replace(/,/g, ' ')).join(',') +
      (version === 'v1' ? ',s5_no_usado' : ',s5') +
      ',ax,ay,az,gx,gy,gz,dist_cm';
    downloadBlob(
      `${head}\n${csvRowsRef.current.join('\n')}\n`,
      `sumobot_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`,
      'text/csv',
    );
    appendLog(`CSV guardado con ${csvRowsRef.current.length} filas.`, 'sys');
  };

  const handleCopyLog = async () => {
    const txt = logs.map((l) => `${l.time}  ${l.text}`).join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      appendLog('Registro copiado al portapapeles.', 'sys');
    } catch {
      downloadBlob(txt, 'registro_sumobot.txt', 'text/plain');
    }
  };

  const spec = VERSION_SPECS[version];
  const isV2 = version === 'v2';
  const v2ProgActive = runningProgram === 'sensores' && isV2;

  const validDist = sample !== null && sample.d > 0 && sample.d < 400;
  const sonarY = validDist ? 60 - (Math.min(sample!.d, 200) / 200) * 180 : -110;
  const bubbleX = sample ? Math.max(-45, Math.min(45, -sample.a[0] * 6)) : 0;
  const bubbleY = sample ? Math.max(-45, Math.min(45, sample.a[1] * 6)) : 0;

  const bootHint =
    version === 'v1'
      ? lang === 'en'
        ? 'Press the BOOT button on the board to test it.'
        : 'Presiona el botón BOOT en la placa para probarlo.'
      : lang === 'en'
        ? 'Available when your program sends BOOT button events.'
        : 'Disponible si tu programa envía eventos del botón BOOT.';

  const openCfgModal = () => {
    setDraftNames([...cfg.names]);
    setDraftTrig(cfg.trig);
    setDraftEcho(cfg.echo);
    setDraftHz(cfg.hz);
    setCfgModalOpen(true);
  };

  const applyCfgModal = () => {
    const nextCfg: SensorsConfig = {
      ...cfg,
      names: [
        draftNames[0].trim() || 'S1',
        draftNames[1].trim() || 'S2',
        draftNames[2].trim() || 'S3',
        draftNames[3].trim() || 'S4',
      ],
      trig: draftTrig.trim().toUpperCase() || 'IO25',
      echo: draftEcho.trim().toUpperCase() || 'IO26',
      hz: Math.min(50, Math.max(2, Number(draftHz) || 20)),
    };
    setCfg(nextCfg);
    setCfgModalOpen(false);
    appendLog(
      `Configuración aplicada${runningProgram ? '. Pulsa “Leer sensores” para reenviar el programa.' : '.'}`,
      'sys',
    );
  };

  const toneBadgeColor =
    statusTone === 'ok'
      ? 'text-emerald-700 dark:text-emerald-400'
      : statusTone === 'warn'
        ? 'text-amber-700 dark:text-amber-400'
        : statusTone === 'bad'
          ? 'text-rose-700 dark:text-rose-400'
          : 'text-slate-600 dark:text-slate-400';

  const irCoords = [
    { cx: 60, cy: 175, lx: 60, ly: 132 },
    { cx: 560, cy: 175, lx: 560, ly: 132 },
    { cx: 60, cy: 548, lx: 60, ly: 602 },
    { cx: 560, cy: 548, lx: 560, ly: 602 },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 overflow-auto">
      {/* Sub-header toolbar */}
      <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={`${import.meta.env.BASE_URL}assets/cenfotec-logo.webp`}
            alt="Universidad CENFOTEC"
            className="h-8 w-auto rounded bg-white px-1.5 py-0.5 border border-slate-200 dark:border-slate-700"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {lang === 'es'
                ? `SumoBot ${spec.nombre} · Monitor de Sensores`
                : `SumoBot ${spec.nombre} · Sensor Monitor`}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'es'
                ? 'Lectura en vivo por USB · CircuitPython / IdeaBoard'
                : 'Live USB Serial readout · CircuitPython / IdeaBoard'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* V1 / V2 Selector */}
          <div
            role="group"
            aria-label={lang === 'es' ? 'Versión del SumoBot' : 'SumoBot Version'}
            className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800"
          >
            <button
              type="button"
              disabled={runningProgram !== null}
              onClick={() => switchVersion('v1')}
              title="4 IR analógicos directos + botón BOOT"
              className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                version === 'v1'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              } disabled:opacity-50`}
            >
              SumoBot V1
            </button>
            <button
              type="button"
              disabled={runningProgram !== null}
              onClick={() => switchVersion('v2')}
              title="5 lecturas por I2C (0x34), color y LED"
              className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                version === 'v2'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              } disabled:opacity-50`}
            >
              SumoBot V2
            </button>
          </div>

          <span className={`text-xs font-semibold px-2.5 py-1 whitespace-nowrap ${toneBadgeColor}`}>
            ● {statusText}
          </span>

          <button
            type="button"
            onClick={() => void connectPort()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
          >
            <Usb className="w-3.5 h-3.5" />
            <span>{portConnected ? 'Desconectar' : 'Conectar Sumobot'}</span>
          </button>

          <button
            type="button"
            disabled={!portConnected || busyRepl}
            onClick={() => {
              yawRef.current = 0;
              lastTRef.current = null;
              setYawDeg(0);
              const code = isV2 ? buildSensorsProgramV2(cfg) : buildSensorsProgramV1();
              void runOnBoard(code, 'sensores');
            }}
            title="Envía el programa de lectura a la placa (no modifica code.py)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-500 disabled:opacity-45 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Leer sensores</span>
          </button>

          <button
            type="button"
            disabled={!runningProgram}
            onClick={() => void stopProgram(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-rose-500 disabled:opacity-45 whitespace-nowrap"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Detener</span>
          </button>

          <button
            type="button"
            onClick={toggleDemo}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              demoActive
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-500'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{demoActive ? 'Salir del demo' : 'Demo'}</span>
          </button>

          <button
            type="button"
            onClick={openCfgModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-500 whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Configuración</span>
          </button>
        </div>
      </div>

      {/* Main 3-column Grid */}
      <div className="flex-1 min-h-0 p-3 grid grid-cols-1 xl:grid-cols-[minmax(300px,30%)_minmax(270px,305px)_1fr] gap-3">
        {/* Column 1: Robot Top View & IR Threshold */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col min-h-0">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Vista del robot
          </h2>
          <div className="flex-1 min-h-[260px] flex items-center justify-center">
            <svg
              viewBox="-20 -150 660 760"
              preserveAspectRatio="xMidYMid meet"
              aria-label="Vista superior del SumoBot"
              className="w-full h-full max-h-[430px]"
            >
              <defs>
                <radialGradient id="sbConeGrad" cx="50%" cy="100%" r="100%">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                </radialGradient>
              </defs>

              {!imgError ? (
                <image
                  href={`${import.meta.env.BASE_URL}assets/sumobot-topdown.webp`}
                  x="0"
                  y="30"
                  width="620"
                  height="580"
                  onError={() => setImgError(true)}
                />
              ) : (
                <g>
                  <rect
                    x="90"
                    y="90"
                    width="440"
                    height="460"
                    rx="32"
                    fill={darkMode ? '#1e293b' : '#e2e8f0'}
                    stroke={darkMode ? '#475569' : '#64748b'}
                    strokeWidth="6"
                  />
                  <polygon points="310,115 270,175 350,175" fill="#0284c7" />
                </g>
              )}

              {/* Ultrasonic cone + target echo line */}
              <path d="M250 70 L110 -145 L510 -145 L370 70 Z" fill="url(#sbConeGrad)" />
              <line
                x1="170"
                x2="450"
                y1={sonarY}
                y2={sonarY}
                stroke="#0284c7"
                strokeWidth="6"
                strokeLinecap="round"
                opacity={validDist ? 1 : 0.25}
              />
              <text
                x="310"
                y={Math.max(-112, sonarY - 16)}
                textAnchor="middle"
                fontSize="34"
                fontWeight="700"
                fill={darkMode ? '#f1f5f9' : '#0f172a'}
                stroke={darkMode ? '#0f172a' : '#ffffff'}
                strokeWidth="6"
                paintOrder="stroke"
              >
                {validDist ? `${sample!.d.toFixed(0)} cm` : sample ? 'sin eco' : '— cm'}
              </text>

              {/* IR Indicators */}
              {irCoords.map((pos, idx) => {
                const v = sample ? sample.ir[idx] : -1;
                const ok = sample !== null && v >= 0;
                const det = ok && isIrTriggered(v, cfg.umbral, cfg.invert);
                const radius = ok ? 18 + Math.min(1, v / spec.max) * 12 : 24;
                const fill = !ok ? '#94a3b8' : det ? '#f97316' : '#64748b';
                return (
                  <g key={idx}>
                    <circle
                      cx={pos.cx}
                      cy={pos.cy}
                      r={radius}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth="4"
                    />
                    <text
                      x={pos.lx}
                      y={pos.ly}
                      textAnchor="middle"
                      fontSize="24"
                      fontWeight="600"
                      fill={darkMode ? '#f1f5f9' : '#0f172a'}
                      stroke={darkMode ? '#0f172a' : '#ffffff'}
                      strokeWidth="6"
                      paintOrder="stroke"
                    >
                      {cfg.names[idx]}
                    </text>
                  </g>
                );
              })}

              {/* IMU Accel Bubble & Yaw Needle */}
              <g>
                <circle
                  cx="185"
                  cy="395"
                  r="58"
                  fill="rgba(15,23,42,0.65)"
                  stroke="#ffffff"
                  strokeOpacity="0.7"
                  strokeWidth="2"
                />
                <line
                  x1="185"
                  y1="395"
                  x2="185"
                  y2="345"
                  stroke="#e879f9"
                  strokeWidth="6"
                  strokeLinecap="round"
                  transform={`rotate(${-yawDeg} 185 395)`}
                />
                <circle
                  cx={185 + bubbleX}
                  cy={395 + bubbleY}
                  r="11"
                  fill="#38bdf8"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>

              {/* V2 Color Swatch Indicator */}
              {isV2 && (
                <rect
                  x="282"
                  y="586"
                  width="56"
                  height="18"
                  rx="6"
                  fill={colorData ? colorData.norm.cssColor : '#94a3b8'}
                  stroke="#ffffff"
                  strokeWidth="3"
                />
              )}
            </svg>
          </div>

          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
            Frente arriba · punto azul: inclinación · aguja: giro
            {isV2 ? ' · rectángulo inferior: color medido' : ''}
          </p>

          {/* 4 Numeric IR cards */}
          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {cfg.names.map((name, idx) => {
              const v = sample ? sample.ir[idx] : null;
              const ok = v !== null && v >= 0;
              const det = ok && isIrTriggered(v!, cfg.umbral, cfg.invert);
              const pct = ok ? Math.min(100, (v! / spec.max) * 100) : 0;
              return (
                <div
                  key={idx}
                  className={`relative overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800 px-1.5 py-1.5 text-center ${
                    det ? 'ring-2 ring-orange-500' : ''
                  }`}
                >
                  <b className="block text-sm font-mono tabular-nums">
                    {v === null ? '–' : ok ? v : 'error'}
                  </b>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {name}
                  </span>
                  <div
                    className="absolute left-0 bottom-0 h-1 bg-sky-600 transition-all duration-75"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>

          {/* Threshold controls */}
          <div className="mt-2.5 flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 shrink-0 inline-flex items-center gap-1">
              <span>Umbral IR</span>
              <HelpTip
                align="left"
                title={lang === 'es' ? '¿Para qué sirve el Umbral IR?' : 'What is the IR Threshold?'}
                body={
                  lang === 'es'
                    ? 'Es el límite que separa el piso negro del borde blanco. Si ves que el piso negro activa el blanco por error, mueve este control.'
                    : 'Sets the cutoff between black floor and white border. Adjust this slider if the floor triggers white detection.'
                }
              />
            </span>
            <input
              type="range"
              min={0}
              max={spec.max}
              step={spec.paso}
              value={cfg.umbral}
              onChange={(e) => {
                const nextUmb = Number(e.target.value);
                setCfg((prev) => ({
                  ...prev,
                  umbral: nextUmb,
                  umb: { ...prev.umb, [version]: nextUmb },
                }));
              }}
              aria-label="Umbral IR"
              className="flex-1 accent-sky-600"
            />
            <b className="font-mono tabular-nums w-12 text-right">{cfg.umbral}</b>
          </div>

          <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.invert}
              onChange={(e) => setCfg((prev) => ({ ...prev, invert: e.target.checked }))}
              className="accent-sky-600"
            />
            <span>Detectar cuando el valor baja del umbral</span>
          </label>
        </section>

        {/* Column 2: Numeric Readings, IMU, BOOT, V2 Color & LED */}
        <section className="flex flex-col gap-3 min-h-0">
          {/* Ultrasonic */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 inline-flex items-center gap-1">
              <span>{lang === 'es' ? 'Ultrasónico' : 'Ultrasonic'}</span>
              <HelpTip
                align="left"
                title={lang === 'es' ? 'Sensor Ultrasónico (HC-SR04)' : 'Ultrasonic Sensor (HC-SR04)'}
                body={
                  lang === 'es'
                    ? 'Mide en centímetros la distancia al objeto o rival que tiene justo enfrente usando sonido.'
                    : 'Measures the distance in centimeters to an obstacle or opponent directly in front.'
                }
              />
            </h2>
            <div className="text-3xl font-bold font-mono tabular-nums leading-tight">
              {validDist ? sample!.d.toFixed(1) : '—'}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">cm</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
              HC-SR04 · TRIG {cfg.trig} · ECHO {cfg.echo}
            </div>
          </div>

          {/* IMU */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 inline-flex items-center gap-1">
              <span>IMU · LSM6DS3TR-C</span>
              <HelpTip
                align="left"
                title={lang === 'es' ? 'Sensor de Movimiento (IMU)' : 'Motion Sensor (IMU)'}
                body={
                  lang === 'es'
                    ? 'Detecta hacia dónde se inclina, acelera o gira el robot (acelerómetro + giroscopio).'
                    : 'Detects tilt, acceleration, and turning speed (accelerometer + gyroscope).'
                }
              />
            </h2>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              Aceleración (m/s²)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['x', 'y', 'z'] as const).map((axis, idx) => (
                <div key={axis} className="rounded-lg bg-slate-100 dark:bg-slate-800 p-1.5 text-center">
                  <b className="block text-sm font-mono tabular-nums">
                    {sample ? sample.a[idx].toFixed(2) : '–'}
                  </b>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{axis}</span>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 mb-1">
              Giroscopio (rad/s)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['x', 'y', 'z'] as const).map((axis, idx) => (
                <div key={axis} className="rounded-lg bg-slate-100 dark:bg-slate-800 p-1.5 text-center">
                  <b className="block text-sm font-mono tabular-nums">
                    {sample ? sample.g[idx].toFixed(2) : '–'}
                  </b>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{axis}</span>
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Giro acumulado: <b className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">{yawDeg}°</b>
              </span>
              <button
                type="button"
                onClick={() => {
                  yawRef.current = 0;
                  setYawDeg(0);
                }}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-sky-500 text-[11px] font-medium"
              >
                Poner en 0
              </button>
            </div>
          </div>

          {/* BOOT IO0 */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Botón BOOT · IO0
            </h2>
            <div className="flex items-center gap-3">
              <div
                className={`w-8 h-8 rounded-full border-2 shrink-0 transition-colors ${
                  bootState.status === 'pressed'
                    ? 'bg-amber-500 border-amber-300'
                    : bootState.status === 'released'
                      ? 'bg-emerald-500 border-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold">
                  {bootState.status === 'pressed'
                    ? 'BOOT PRESIONADO'
                    : bootState.status === 'released'
                      ? 'BOOT LIBERADO'
                      : 'Sin evento'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {bootState.status === 'pressed'
                    ? 'IO0 activo (nivel bajo).'
                    : bootState.status === 'released'
                      ? 'IO0 liberado.'
                      : bootHint}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  Último evento: {bootState.time}
                </div>
              </div>
            </div>
          </div>

          {/* Color & LED (V2 only) */}
          {isV2 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex-1">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Color y LED <span className="font-normal">(solo V2)</span>
              </h2>
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                  style={{ backgroundColor: colorData ? colorData.norm.cssColor : darkMode ? '#0f172a' : '#f1f5f9' }}
                />
                <div className="flex-1 flex flex-col gap-1 text-xs font-mono tabular-nums">
                  {[
                    { label: 'R', color: '#e03131', val: colorData ? colorData.norm.rNorm : null },
                    { label: 'G', color: '#2f9e44', val: colorData ? colorData.norm.gNorm : null },
                    { label: 'B', color: '#1971c2', val: colorData ? colorData.norm.bNorm : null },
                  ].map((ch) => (
                    <div key={ch.label} className="flex items-center gap-2">
                      <span className="w-3">{ch.label}</span>
                      <div className="flex-1 h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded transition-all"
                          style={{
                            backgroundColor: ch.color,
                            width: `${ch.val !== null ? Math.round(ch.val * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="w-9 text-right">
                        {ch.val !== null ? ch.val.toFixed(2) : '–'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono">
                {colorData
                  ? `crudo: oscuro ${colorData.dark} · R ${colorData.R} · G ${colorData.G} · B ${colorData.B}${
                      colorData.norm.saturated ? ' · ¡saturado!' : ''
                    }`
                  : 'crudo: –'}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!v2ProgActive}
                  onClick={() => void sendV2Command('C')}
                  className="px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:border-sky-500 disabled:opacity-45"
                >
                  Medir color
                </button>
                <button
                  type="button"
                  disabled={!v2ProgActive}
                  onClick={() => {
                    const next = !colorCont;
                    setColorCont(next);
                    void sendV2Command(next ? 'K1' : 'K0');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors disabled:opacity-45 ${
                    colorCont
                      ? 'border-sky-600 text-sky-600 dark:text-sky-400'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Continuo
                </button>
              </div>

              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">LED</span>
                <input
                  type="color"
                  value={ledHex}
                  disabled={!v2ProgActive}
                  onChange={(e) => {
                    const hex = e.target.value;
                    setLedHex(hex);
                    const r = parseInt(hex.slice(1, 3), 16);
                    const g = parseInt(hex.slice(3, 5), 16);
                    const b = parseInt(hex.slice(5, 7), 16);
                    void sendV2Command(`L,${r},${g},${b}`);
                  }}
                  className="h-7 w-10 rounded cursor-pointer border border-slate-200 dark:border-slate-700 disabled:opacity-45"
                />
                <button
                  type="button"
                  disabled={!v2ProgActive}
                  onClick={() => {
                    setLedHex('#000000');
                    void sendV2Command('L,0,0,0');
                  }}
                  className="px-2 py-1 rounded-md text-xs border border-slate-200 dark:border-slate-700 disabled:opacity-45"
                >
                  Apagar
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between text-xs border-t border-slate-100 dark:border-slate-800 pt-2">
                <span className="text-slate-500 dark:text-slate-400">Sensor 5 (luz)</span>
                <b className="font-mono tabular-nums">
                  {sample === null ? '–' : sample.s5 >= 0 ? sample.s5 : 'error'}
                </b>
              </div>
            </div>
          )}
        </section>

        {/* Column 3: 4 Real-time Charts + Log Console */}
        <section className="flex flex-col gap-3 min-h-0">
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Chart 1: IR */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col min-h-[175px]">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Infrarrojos (0–{spec.max})
              </h2>
              <canvas ref={chIRCanvasRef} className="w-full flex-1 min-h-[115px] block" />
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {cfg.names.map((name, i) => (
                  <span key={i} className="inline-flex items-center gap-1">
                    <span
                      className="inline-block w-2.5 h-1 rounded"
                      style={{
                        backgroundColor: ['#d9480f', '#2b8a3e', '#1c7ed6', '#9c36b5'][i],
                      }}
                    />
                    {name}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-2.5 h-1 rounded bg-slate-400" />
                  umbral
                </span>
              </div>
            </div>

            {/* Chart 2: Distance */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col min-h-[175px]">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Distancia (cm)
              </h2>
              <canvas ref={chDistCanvasRef} className="w-full flex-1 min-h-[115px] block" />
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-2.5 h-1 rounded bg-[#d9480f]" />
                  distancia
                </span>
              </div>
            </div>

            {/* Chart 3: Accelerometer */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col min-h-[175px]">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Acelerómetro (m/s²)
              </h2>
              <canvas ref={chAccCanvasRef} className="w-full flex-1 min-h-[115px] block" />
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {['x', 'y', 'z'].map((axis, i) => (
                  <span key={axis} className="inline-flex items-center gap-1">
                    <span
                      className="inline-block w-2.5 h-1 rounded"
                      style={{ backgroundColor: ['#d9480f', '#2b8a3e', '#1c7ed6'][i] }}
                    />
                    {axis}
                  </span>
                ))}
              </div>
            </div>

            {/* Chart 4: Gyroscope */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col min-h-[175px]">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Giroscopio (rad/s)
              </h2>
              <canvas ref={chGyrCanvasRef} className="w-full flex-1 min-h-[115px] block" />
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {['x', 'y', 'z'].map((axis, i) => (
                  <span key={axis} className="inline-flex items-center gap-1">
                    <span
                      className="inline-block w-2.5 h-1 rounded"
                      style={{ backgroundColor: ['#d9480f', '#2b8a3e', '#1c7ed6'][i] }}
                    />
                    {axis}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Log Console */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col h-48 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Registro
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  disabled={!portConnected || busyRepl}
                  onClick={() => void runOnBoard(buildDiagnosticsProgram(version), 'diagnostico')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-sky-500 disabled:opacity-45"
                >
                  <Stethoscope className="w-3 h-3" />
                  <span>Diagnóstico</span>
                </button>
                <button
                  type="button"
                  disabled={!portConnected || busyRepl}
                  onClick={async () => {
                    await stopProgram(true);
                    appendLog('Escuchando el puerto sin enviar programa (espera líneas D,…).', 'sys');
                    setStatusText('Escuchando');
                    setStatusTone('ok');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-sky-500 disabled:opacity-45"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Escuchar</span>
                </button>
                <button
                  type="button"
                  disabled={!portConnected || busyRepl}
                  onClick={async () => {
                    setActiveProgram(null);
                    try {
                      await portRef.current?.setSignals?.(
                        getSafeSerialSignals(portRef.current.getInfo?.()),
                      );
                    } catch {
                      // ignore
                    }
                    await writeSerial('\x03');
                    await new Promise((r) => setTimeout(r, 100));
                    await writeSerial('\x02');
                    await new Promise((r) => setTimeout(r, 100));
                    await writeSerial('\x04');
                    appendLog('Reinicio suave enviado (Ctrl-D).', 'sys');
                    setStatusText('Conectado');
                    setStatusTone('warn');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-sky-500 disabled:opacity-45"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reiniciar</span>
                </button>
                <label className="inline-flex items-center gap-1 px-1.5 text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rawLogs}
                    onChange={(e) => setRawLogs(e.target.checked)}
                    className="accent-sky-600"
                  />
                  <span>crudos</span>
                </label>
                <button
                  type="button"
                  onClick={handleToggleCsv}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border ${
                    recordingCsv
                      ? 'border-rose-500 text-rose-600 dark:text-rose-400'
                      : 'border-slate-200 dark:border-slate-700 hover:border-sky-500'
                  }`}
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  <span>{recordingCsv ? '■ Guardar' : '● CSV'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyLog()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-sky-500"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copiar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-sky-500"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Limpiar</span>
                </button>
              </div>
            </div>

            <div
              ref={logContainerRef}
              className="flex-1 min-h-0 overflow-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-2 font-mono text-[11.5px] leading-relaxed"
            >
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.tone === 'err'
                      ? 'text-rose-600 dark:text-rose-400'
                      : entry.tone === 'sys'
                        ? 'text-sky-700 dark:text-sky-400'
                        : entry.tone === 'boot'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-400'
                  }
                >
                  <span className="opacity-70 mr-2">{entry.time}</span>
                  {entry.text}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Config Modal */}
      {cfgModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configuración de SumoBot Sensores"
          onClick={() => setCfgModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-xl"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold">Configuración · SumoBot {spec.nombre}</h3>
              <button
                type="button"
                aria-label={lang === 'en' ? 'Close configuration' : 'Cerrar configuración'}
                onClick={() => setCfgModalOpen(false)}
                className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 items-center text-xs">
              {draftNames.map((name, i) => (
                <React.Fragment key={i}>
                  <span className="font-mono text-slate-500">S{i + 1}</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const next = [...draftNames] as [string, string, string, string];
                      next[i] = e.target.value;
                      setDraftNames(next);
                    }}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5"
                  />
                </React.Fragment>
              ))}
              <span className="font-mono text-slate-500 mt-1">TRIG</span>
              <input
                type="text"
                disabled={!isV2}
                value={draftTrig}
                onChange={(e) => setDraftTrig(e.target.value)}
                className="mt-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 disabled:opacity-50"
              />
              <span className="font-mono text-slate-500">ECHO</span>
              <input
                type="text"
                disabled={!isV2}
                value={draftEcho}
                onChange={(e) => setDraftEcho(e.target.value)}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 disabled:opacity-50"
              />
              <span className="font-mono text-slate-500">Frecuencia (Hz)</span>
              <input
                type="number"
                min={2}
                max={50}
                disabled={!isV2}
                value={draftHz}
                onChange={(e) => setDraftHz(Number(e.target.value))}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 disabled:opacity-50"
              />
            </div>

            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isV2
                ? 'S1–S4, el sensor 5 y el color se leen de la placa CH32V003 por I2C (0x34), igual que la librería sumobotv2. El programa corre en memoria y no modifica el code.py de la placa.'
                : 'V1: S1–S4 son entradas analógicas directas de la IdeaBoard (IO36, IO39, IO34, IO35; valores 0–65535). El programa de V1 usa IO25/IO26 para el ultrasónico y 20 Hz fijos.'}
            </p>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const previewCfg = normalizeConfig(
                    {
                      ...cfg,
                      names: draftNames,
                      trig: draftTrig,
                      echo: draftEcho,
                      hz: draftHz,
                    },
                    version,
                  );
                  downloadBlob(buildDownloadableCodePy(version, previewCfg), 'code.py', 'text/x-python');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:border-sky-500"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar code.py</span>
              </button>
              <button
                type="button"
                onClick={() => setCfgModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={applyCfgModal}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700"
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
