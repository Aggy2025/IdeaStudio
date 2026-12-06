import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Code2,
  Copy,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Usb,
  X,
  Zap,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import {
  FEATURE_KEYS,
  FEATURE_META,
  MOTION_CLASSES,
  MOTION_CLASS_META,
  buildImuStreamProgram,
  buildInitialKnnDataset,
  buildKnnCircuitPythonCode,
  classifyKnn,
  extractImuFeatures,
  generateSimulatedImuSample,
  type ImuFeatureKey,
  type ImuRawSample,
  type KnnMotionClass,
  type KnnTrainingExample,
} from '../core/knn/imuKnnEngine';
import { parseDataLine } from '../core/sensors/sumobotSensorsProtocol';
import { WebSerialCircuitPythonClient } from '../core/serial/webSerialClient';
import { HelpTip } from './HelpTip';

interface KnnImuLabViewProps {
  lang: LangCode;
  darkMode: boolean;
  isWorkspaceSerialConnected?: boolean;
  onReleaseWorkspaceSerial?: () => Promise<void>;
  onOpenSnippetInEditor: (code: string, title: string) => void;
}

const WINDOW_SIZE = 12;
const HISTORY_LEN = 120; // ~6 seconds at 20 Hz

function drawMarkerShape(
  ctx: CanvasRenderingContext2D,
  shape: 'circle' | 'triangle' | 'square' | 'diamond' | 'cross' | 'star',
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke: string,
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();

  if (shape === 'circle') {
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'square') {
    ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'triangle') {
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x + r, y + r * 0.85);
    ctx.lineTo(x - r, y + r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'diamond') {
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x + r * 1.1, y);
    ctx.lineTo(x, y + r * 1.15);
    ctx.lineTo(x - r * 1.1, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'cross') {
    const t = r * 0.38;
    ctx.moveTo(x - t, y - r);
    ctx.lineTo(x + t, y - r);
    ctx.lineTo(x + t, y - t);
    ctx.lineTo(x + r, y - t);
    ctx.lineTo(x + r, y + t);
    ctx.lineTo(x + t, y + t);
    ctx.lineTo(x + t, y + r);
    ctx.lineTo(x - t, y + r);
    ctx.lineTo(x - t, y + t);
    ctx.lineTo(x - r, y + t);
    ctx.lineTo(x - r, y - t);
    ctx.lineTo(x - t, y - t);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // 5-point star for impact/hit
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 1.25 : r * 0.55;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export const KnnImuLabView: React.FC<KnnImuLabViewProps> = ({
  lang,
  darkMode,
  isWorkspaceSerialConnected = false,
  onReleaseWorkspaceSerial,
  onOpenSnippetInEditor,
}) => {
  const isEs = lang === 'es';

  // Data source & streaming state
  const [sourceMode, setSourceMode] = useState<'sim' | 'usb'>('sim');
  const [simPlaying, setSimPlaying] = useState(true);
  const [simMotion, setSimMotion] = useState<KnnMotionClass>('reposo');
  const [simIntensity, setSimIntensity] = useState(1.0);
  const [simNoise, setSimNoise] = useState(0.12);
  const impulseAgeRef = useRef<number>(999);
  const simTimeRef = useRef<number>(0);

  // Live IMU buffer (seed full 6s window so oscilloscope fills cleanly on first paint)
  const [samples, setSamples] = useState<ImuRawSample[]>(() => {
    const initial: ImuRawSample[] = [];
    for (let i = 0; i < HISTORY_LEN; i++) {
      initial.push(generateSimulatedImuSample('reposo', i * 0.05, 1.0, 0.12, 999));
    }
    simTimeRef.current = HISTORY_LEN * 0.05;
    return initial;
  });

  // KNN Model & Dataset state
  const [dataset, setDataset] = useState<KnnTrainingExample[]>(() =>
    buildInitialKnnDataset(),
  );
  const [kValue, setKValue] = useState<number>(3);
  const [metric, setMetric] = useState<'euclidean' | 'manhattan'>('euclidean');
  const [captureClass, setCaptureClass] = useState<KnnMotionClass>('golpe');
  const [captureFeedback, setCaptureFeedback] = useState<string | null>(null);
  const [burstRemaining, setBurstRemaining] = useState(0);

  // Scatter plot axes
  const [axisX, setAxisX] = useState<ImuFeatureKey>('gyroMag');
  const [axisY, setAxisY] = useState<ImuFeatureKey>('peakImpulse');

  // USB connection state
  const [usbConnected, setUsbConnected] = useState(false);
  const [usbConnecting, setUsbConnecting] = useState(false);
  const [usbError, setUsbError] = useState<string | null>(null);
  const serialClientRef = useRef<WebSerialCircuitPythonClient | null>(null);

  // CircuitPython code modal
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Canvas refs
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scatterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Simulator 20 Hz sampling loop
  useEffect(() => {
    if (sourceMode !== 'sim' || !simPlaying) return;
    const timer = window.setInterval(() => {
      const dt = 0.05;
      simTimeRef.current += dt;
      const currentImpulseAge = impulseAgeRef.current;
      const next = generateSimulatedImuSample(
        simMotion,
        simTimeRef.current,
        simIntensity,
        simNoise,
        currentImpulseAge,
      );
      if (impulseAgeRef.current < 10) {
        impulseAgeRef.current += dt;
      }
      setSamples((prev) => [...prev.slice(-(HISTORY_LEN - 1)), next]);
    }, 50);
    return () => window.clearInterval(timer);
  }, [sourceMode, simPlaying, simMotion, simIntensity, simNoise]);

  // Cleanup USB serial client on unmount
  useEffect(() => {
    return () => {
      if (serialClientRef.current) {
        void serialClientRef.current.disconnect();
      }
    };
  }, []);

  const handleSelectSimMotion = (cls: KnnMotionClass) => {
    setSourceMode('sim');
    setSimMotion(cls);
    setSimPlaying(true);
    if (cls === 'golpe') {
      simTimeRef.current = 0;
      impulseAgeRef.current = 999;
    } else {
      impulseAgeRef.current = 999;
    }
  };

  const handleTriggerSingleImpact = () => {
    setSourceMode('sim');
    setSimPlaying(true);
    impulseAgeRef.current = 0;
  };

  const handleToggleUsb = async () => {
    if (usbConnected && serialClientRef.current) {
      await serialClientRef.current.disconnect();
      serialClientRef.current = null;
      setUsbConnected(false);
      setSourceMode('sim');
      return;
    }

    if (!WebSerialCircuitPythonClient.isSupported()) {
      setUsbError(
        isEs
          ? 'Web Serial requiere Chrome o Edge en escritorio sobre HTTPS/localhost.'
          : 'Web Serial requires desktop Chrome or Edge over HTTPS/localhost.',
      );
      return;
    }

    setUsbError(null);
    setUsbConnecting(true);
    try {
      if (isWorkspaceSerialConnected && onReleaseWorkspaceSerial) {
        await onReleaseWorkspaceSerial();
      }
      const client = new WebSerialCircuitPythonClient();
      client.onLine = (line) => {
        const parsed = parseDataLine(line.trim(), 'v1');
        if (!parsed) return;
        const sample: ImuRawSample = {
          t: Number((parsed.t / 1000).toFixed(3)),
          ax: parsed.a[0],
          ay: parsed.a[1],
          az: parsed.a[2],
          gx: parsed.g[0],
          gy: parsed.g[1],
          gz: parsed.g[2],
        };
        setSamples((prev) => [...prev.slice(-(HISTORY_LEN - 1)), sample]);
      };
      client.onStatusChange = (connected) => {
        if (!connected) {
          setUsbConnected(false);
        }
      };
      await client.connect(false);
      serialClientRef.current = client;
      setUsbConnected(true);
      setSourceMode('usb');
      await client.uploadAndRunCodePy(buildImuStreamProgram(), 'code.py');
    } catch (err) {
      setUsbError(
        err instanceof Error
          ? err.message
          : isEs
            ? 'No se pudo conectar a la placa IdeaBoard.'
            : 'Could not connect to IdeaBoard.',
      );
      if (serialClientRef.current) {
        await serialClientRef.current.disconnect().catch(() => {});
        serialClientRef.current = null;
      }
      setUsbConnected(false);
    } finally {
      setUsbConnecting(false);
    }
  };

  // Feature extraction from recent sliding window
  const recentWindow = useMemo(
    () => samples.slice(-WINDOW_SIZE),
    [samples],
  );
  const latestSample = samples[samples.length - 1] ?? {
    t: 0,
    ax: 0,
    ay: 0,
    az: 9.81,
    gx: 0,
    gy: 0,
    gz: 0,
  };
  const liveFeatures = useMemo(
    () => extractImuFeatures(recentWindow),
    [recentWindow],
  );
  const prediction = useMemo(
    () => classifyKnn(liveFeatures, dataset, kValue, metric),
    [liveFeatures, dataset, kValue, metric],
  );

  // Capture training example(s)
  const captureSingleExample = useCallback(
    (label: KnnMotionClass) => {
      const nextExample: KnnTrainingExample = {
        id: `cap-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        features: { ...liveFeatures },
        source: 'captured',
        createdAt: Date.now(),
      };
      setDataset((prev) => [...prev, nextExample]);
      const meta = MOTION_CLASS_META[label];
      setCaptureFeedback(
        isEs
          ? `Ejemplo guardado en "${meta.labelEs}"`
          : `Saved example to "${meta.labelEn}"`,
      );
    },
    [liveFeatures, isEs],
  );

  useEffect(() => {
    if (!captureFeedback) return;
    const t = window.setTimeout(() => setCaptureFeedback(null), 2400);
    return () => window.clearTimeout(t);
  }, [captureFeedback]);

  useEffect(() => {
    if (burstRemaining <= 0) return;
    const t = window.setTimeout(() => {
      captureSingleExample(captureClass);
      setBurstRemaining((n) => n - 1);
    }, 240);
    return () => window.clearTimeout(t);
  }, [burstRemaining, captureClass, captureSingleExample]);

  // Draw Live IMU Time-Series Waveform Canvas
  useEffect(() => {
    const canvas = waveCanvasRef.current;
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

    const bgMuted = darkMode ? '#0f172a' : '#f8fafc';
    const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
    const textColor = darkMode ? '#94a3b8' : '#64748b';
    const dividerColor = darkMode ? '#334155' : '#cbd5e1';

    ctx.fillStyle = bgMuted;
    ctx.fillRect(0, 0, w, h);

    const padL = 44;
    const padR = 10;
    const padT = 18;
    const padB = 12;
    const gap = 18;
    const plotW = Math.max(20, w - padL - padR);
    const halfH = Math.max(30, (h - padT - padB - gap) / 2);

    // Draw top band: Accelerometer (-16 to +16 m/s^2)
    // Draw bottom band: Gyroscope (-4 to +4 rad/s)
    const drawBand = (
      topY: number,
      title: string,
      minV: number,
      maxV: number,
      series: Array<{ color: string; values: number[] }>,
    ) => {
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 2; i++) {
        const yy = topY + (halfH * i) / 2;
        ctx.beginPath();
        ctx.moveTo(padL, yy);
        ctx.lineTo(padL + plotW, yy);
        ctx.stroke();
      }

      ctx.fillStyle = textColor;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(maxV), padL - 6, topY + 9);
      ctx.fillText('0', padL - 6, topY + halfH / 2 + 3);
      ctx.fillText(String(minV), padL - 6, topY + halfH);

      ctx.textAlign = 'left';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(title, padL + 2, topY - 5);

      if (samples.length < 2) return;
      const count = samples.length;
      series.forEach((s) => {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        s.values.forEach((val, idx) => {
          const x = padL + (idx / Math.max(1, HISTORY_LEN - 1)) * plotW + ((HISTORY_LEN - count) / Math.max(1, HISTORY_LEN - 1)) * plotW;
          const clamped = Math.max(minV, Math.min(maxV, val));
          const y = topY + (1 - (clamped - minV) / (maxV - minV)) * halfH;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      });
    };

    drawBand(
      padT,
      isEs ? 'Acelerómetro (m/s²): ax, ay, az' : 'Accelerometer (m/s²): ax, ay, az',
      -16,
      16,
      [
        { color: '#ef4444', values: samples.map((s) => s.ax) },
        { color: '#10b981', values: samples.map((s) => s.ay) },
        { color: '#0ea5e9', values: samples.map((s) => s.az) },
      ],
    );

    // Highlight active 12-sample KNN sliding window on right edge
    const winRatio = Math.min(1, WINDOW_SIZE / HISTORY_LEN);
    const winW = plotW * winRatio;
    ctx.fillStyle = darkMode ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.07)';
    ctx.fillRect(padL + plotW - winW, padT, winW, halfH * 2 + gap);
    ctx.strokeStyle = dividerColor;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(padL + plotW - winW, padT);
    ctx.lineTo(padL + plotW - winW, padT + halfH * 2 + gap);
    ctx.stroke();
    ctx.setLineDash([]);

    drawBand(
      padT + halfH + gap,
      isEs ? 'Giroscopio (rad/s): gx, gy, gz' : 'Gyroscope (rad/s): gx, gy, gz',
      -4,
      4,
      [
        { color: '#f59e0b', values: samples.map((s) => s.gx) },
        { color: '#8b5cf6', values: samples.map((s) => s.gy) },
        { color: '#06b6d4', values: samples.map((s) => s.gz) },
      ],
    );
  }, [samples, darkMode, isEs]);

  // Draw Interactive 2D KNN Scatter Plot Canvas
  useEffect(() => {
    const canvas = scatterCanvasRef.current;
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

    const bg = darkMode ? '#0f172a' : '#f8fafc';
    const grid = darkMode ? '#1e293b' : '#e2e8f0';
    const text = darkMode ? '#94a3b8' : '#64748b';
    const strong = darkMode ? '#f8fafc' : '#0f172a';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const padL = 48;
    const padR = 16;
    const padT = 14;
    const padB = 34;
    const plotW = Math.max(20, w - padL - padR);
    const plotH = Math.max(20, h - padT - padB);

    const allX = [
      ...dataset.map((d) => d.features[axisX]),
      liveFeatures[axisX],
    ];
    const allY = [
      ...dataset.map((d) => d.features[axisY]),
      liveFeatures[axisY],
    ];

    const xMin = 0;
    const yMin = 0;
    const xMax = Math.max(1, ...allX) * 1.12;
    const yMax = Math.max(1, ...allY) * 1.12;

    const mapX = (val: number) => padL + ((val - xMin) / (xMax - xMin)) * plotW;
    const mapY = (val: number) => padT + (1 - (val - yMin) / (yMax - yMin)) * plotH;

    // Grid & ticks
    ctx.strokeStyle = grid;
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = text;

    for (let i = 0; i <= 4; i++) {
      const yy = padT + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(padL + plotW, yy);
      ctx.stroke();

      const yVal = yMax - ((yMax - yMin) * i) / 4;
      ctx.textAlign = 'right';
      ctx.fillText(yVal.toFixed(1), padL - 6, yy + 3);

      const xx = padL + (plotW * i) / 4;
      ctx.beginPath();
      ctx.moveTo(xx, padT);
      ctx.lineTo(xx, padT + plotH);
      ctx.stroke();

      const xVal = xMin + ((xMax - xMin) * i) / 4;
      ctx.textAlign = 'center';
      ctx.fillText(xVal.toFixed(1), xx, padT + plotH + 13);
    }

    // Axis labels
    const xMeta = FEATURE_META[axisX];
    const yMeta = FEATURE_META[axisY];
    ctx.fillStyle = text;
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${isEs ? xMeta.labelEs : xMeta.labelEn} (${xMeta.unit})`,
      padL + plotW / 2,
      h - 5,
    );

    ctx.save();
    ctx.translate(12, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(
      `${isEs ? yMeta.labelEs : yMeta.labelEn} (${yMeta.unit})`,
      0,
      0,
    );
    ctx.restore();

    const qx = mapX(liveFeatures[axisX]);
    const qy = mapY(liveFeatures[axisY]);

    // Nearest neighbor connector lines & neighborhood radius circle
    const neighborIds = new Set(
      prediction.nearestNeighbors.map((n) => n.example.id),
    );

    if (prediction.nearestNeighbors.length > 0) {
      let maxPxDist = 0;
      prediction.nearestNeighbors.forEach((n) => {
        const nx = mapX(n.example.features[axisX]);
        const ny = mapY(n.example.features[axisY]);
        maxPxDist = Math.max(maxPxDist, Math.hypot(nx - qx, ny - qy));

        ctx.save();
        ctx.strokeStyle = MOTION_CLASS_META[n.example.label].color;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(qx, qy);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.restore();
      });

      ctx.save();
      ctx.strokeStyle = darkMode ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.35)';
      ctx.fillStyle = darkMode ? 'rgba(56, 189, 248, 0.06)' : 'rgba(2, 132, 199, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(qx, qy, Math.max(16, maxPxDist + 6), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Plot all training examples
    dataset.forEach((ex) => {
      const px = mapX(ex.features[axisX]);
      const py = mapY(ex.features[axisY]);
      const meta = MOTION_CLASS_META[ex.label];
      const isNeighbor = neighborIds.has(ex.id);
      drawMarkerShape(
        ctx,
        meta.shape,
        px,
        py,
        isNeighbor ? 6.5 : 5,
        meta.color,
        isNeighbor ? strong : darkMode ? '#0f172a' : '#ffffff',
      );
    });

    // Plot live query marker on top
    const predColor = prediction.predictedClass
      ? MOTION_CLASS_META[prediction.predictedClass].color
      : '#0284c7';
    ctx.save();
    ctx.strokeStyle = strong;
    ctx.fillStyle = predColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(qx, qy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(qx - 4, qy);
    ctx.lineTo(qx + 4, qy);
    ctx.moveTo(qx, qy - 4);
    ctx.lineTo(qx, qy + 4);
    ctx.stroke();
    ctx.restore();
  }, [dataset, liveFeatures, prediction, axisX, axisY, darkMode, isEs]);

  const classCounts = useMemo(() => {
    const counts: Record<KnnMotionClass, number> = {
      reposo: 0,
      avance: 0,
      giro: 0,
      inclinacion: 0,
      vibracion: 0,
      golpe: 0,
    };
    dataset.forEach((d) => {
      counts[d.label] += 1;
    });
    return counts;
  }, [dataset]);

  const generatedPython = useMemo(
    () => buildKnnCircuitPythonCode(dataset, kValue, lang),
    [dataset, kValue, lang],
  );

  const predictedMeta = prediction.predictedClass
    ? MOTION_CLASS_META[prediction.predictedClass]
    : null;

  const accelTotalMag = Math.hypot(
    latestSample.ax,
    latestSample.ay,
    latestSample.az,
  );
  const gyroTotalMag = Math.hypot(
    latestSample.gx,
    latestSample.gy,
    latestSample.gz,
  );

  const handleCopyPython = () => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(generatedPython).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleDownloadPython = () => {
    const blob = new Blob([generatedPython], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'knn_imu_sumobot.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 md:p-6">
      <div className="max-w-[1380px] mx-auto space-y-4">
        {/* Top Lab Header */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isEs
                ? 'Entrenador de IA: Reconocimiento de Movimientos con Ejemplos'
                : 'AI Motion Trainer: Teach Your Robot with Examples'}
            </h1>
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? 'Enséñale al robot a identificar si está en reposo, avanzando, girando, vibrando o recibiendo un golpe comparando su sensor de movimiento (IMU) con ejemplos guardados (algoritmo KNN).'
                : 'Teach your robot to recognize rest, driving, turning, vibration, or impacts by comparing its motion sensor (IMU) against stored examples (KNN algorithm).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={isEs ? 'Fuente de datos IMU' : 'IMU Data Source'}
              className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => setSourceMode('sim')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  sourceMode === 'sim'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {isEs ? 'Simulación (Sintético)' : 'Simulation (Synthetic)'}
              </button>
              <button
                type="button"
                disabled={usbConnecting}
                onClick={() => void handleToggleUsb()}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  usbConnected && sourceMode === 'usb'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                }`}
              >
                <Usb className="w-3.5 h-3.5" />
                <span>
                  {usbConnecting
                    ? isEs
                      ? 'Conectando…'
                      : 'Connecting…'
                    : usbConnected
                      ? isEs
                        ? 'Placa USB (Datos reales)'
                        : 'USB Board (Real data)'
                      : isEs
                        ? 'Conectar Placa USB (Real)'
                        : 'Connect USB Board (Real)'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCodeModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{isEs ? 'Código Python KNN' : 'KNN Python Code'}</span>
            </button>
          </div>
        </section>

        {/* Unmistakable Data Source Status Banner (Simulation vs Real USB Hardware) */}
        {sourceMode === 'usb' && usbConnected ? (
          <section
            data-testid="knn-source-banner"
            className="rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <Usb className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs md:text-sm font-bold">
                  {isEs
                    ? 'ORIGEN ACTIVO: DATOS REALES EN VIVO DESDE PLACA IDEABOARD (USB)'
                    : 'ACTIVE SOURCE: LIVE REAL HARDWARE DATA FROM IDEABOARD (USB)'}
                </div>
                <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90 mt-0.5">
                  {isEs
                    ? 'Todas las gráficas, características y clasificaciones provienen directamente del sensor físico LSM6DS3TRC conectado por USB. Mueve, inclina, gira o golpea suavemente el robot para probar o capturar ejemplos reales.'
                    : 'All charts, features, and classifications come directly from the physical LSM6DS3TRC sensor over USB. Move, tilt, spin, or gently tap the robot to test or capture real examples.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSourceMode('sim')}
              className="self-start md:self-center shrink-0 px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-400/70 bg-white/80 text-emerald-900 hover:bg-white dark:border-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-100 whitespace-nowrap"
            >
              {isEs ? 'Cambiar a Simulación' : 'Switch to Simulation'}
            </button>
          </section>
        ) : (
          <section
            data-testid="knn-source-banner"
            className="rounded-xl border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <Activity className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs md:text-sm font-bold">
                  {isEs
                    ? 'ORIGEN ACTIVO: SIMULACIÓN (Datos sintéticos generados en el navegador — sin hardware conectado)'
                    : 'ACTIVE SOURCE: SIMULATION (Synthetic browser-generated data — no hardware connected)'}
                </div>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 mt-0.5">
                  {isEs
                    ? 'Estas curvas imitan el comportamiento físico de un acelerómetro y giroscopio para experimentar con el algoritmo KNN sin placa. Para usar lecturas reales de tu Sumobot, conecta tu IdeaBoard con "Conectar Placa USB (Real)".'
                    : 'These waveforms model the physical behavior of an accelerometer and gyroscope so you can experiment with KNN without hardware. To use real Sumobot readings, click "Connect USB Board (Real)".'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={usbConnecting}
              onClick={() => void handleToggleUsb()}
              className="self-start md:self-center shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <Usb className="w-3.5 h-3.5" />
              <span>{isEs ? 'Usar Datos Reales (USB)' : 'Use Real Data (USB)'}</span>
            </button>
          </section>
        )}

        {usbError && (
          <div
            role="status"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200 flex items-center justify-between gap-3"
          >
            <span>{usbError}</span>
            <button
              type="button"
              onClick={() => setUsbError(null)}
              className="font-semibold underline hover:no-underline shrink-0"
            >
              {isEs ? 'Cerrar' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* Theoretical Purpose & Concept Explanation */}
        <section
          aria-label={isEs ? 'Explicación teórica del laboratorio KNN + IMU' : 'Theoretical background of KNN + IMU'}
          className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 md:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isEs
                ? '¿Qué busca enseñar esta ventana a nivel teórico?'
                : 'Theoretical Goal of This Window'}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isEs
                ? 'Aprendizaje supervisado · Extracción de características · Clasificación mediante ejemplos'
                : 'Supervised learning · Feature extraction · Example-based classification'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {isEs ? '1. ¿Qué es KNN y por qué se usa aquí?' : '1. What is KNN and why use it here?'}
              </h3>
              <p>
                {isEs
                  ? 'KNN (K-Nearest Neighbors o K vecinos más cercanos) es un algoritmo de aprendizaje supervisado que clasifica una nueva lectura comparándola con ejemplos ya guardados. Parte de una idea simple: los datos con características parecidas suelen pertenecer a la misma categoría.'
                  : 'KNN (K-Nearest Neighbors) is a supervised learning algorithm that classifies a new observation by comparing it against previously stored examples, based on the principle that data with similar features belong to the same category.'}
              </p>
              <p>
                {isEs
                  ? 'En educación es ideal porque permite que un robot reconozca situaciones con datos de sus propios sensores sin requerir redes neuronales ni modelos matemáticos complejos.'
                  : 'In education it is ideal because a robot can learn to recognize situations from its own sensor data without complex mathematical models.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {isEs ? '2. Aplicación del IMU (Acelerómetro + Giroscopio)' : '2. IMU in Robotics (Accelerometer + Gyroscope)'}
              </h3>
              <p>
                {isEs
                  ? 'Un IMU (Unidad de Medición Inercial) combina un acelerómetro (mide aceleración en ejes para detectar movimiento, inclinaciones y vibraciones) y un giroscopio (mide velocidad angular para detectar giros y cambios de orientación).'
                  : 'An IMU (Inertial Measurement Unit) combines an accelerometer (measures multi-axis acceleration to detect motion, tilt, and vibration) and a gyroscope (measures angular velocity to detect turns and orientation changes).'}
              </p>
              <p>
                {isEs
                  ? 'Al combinar ambos sensores es posible clasificar movimiento normal, giro hacia un lado, inclinación, vibración o golpes e impactos.'
                  : 'Combining both sensors enables classifying normal motion, side turns, tilt, vibration, and impacts.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {isEs ? '3. El sensor mide; el algoritmo interpreta' : '3. The sensor measures; the algorithm interprets'}
              </h3>
              <p>
                {isEs
                  ? 'El sensor IMU no identifica por sí solo que ocurrió un golpe o una vibración: únicamente entrega mediciones numéricas de aceleración y giro. Al extraer características de una ventana reciente de datos, KNN reconoce el patrón entrenado.'
                  : 'An IMU does not recognize by itself that an impact or vibration occurred; it only outputs physical motion and acceleration readings. By extracting features over a recent window, KNN recognizes the trained pattern.'}
              </p>
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {isEs
                  ? 'Aplicaciones: detección de movimientos en robots, reconocimiento de gestos, análisis de vibraciones y detección de impactos.'
                  : 'Applications: robot motion detection, gesture recognition, vibration analysis, and impact detection.'}
              </p>
            </div>
          </div>
        </section>

        {/* 5-Stage Conceptual Pipeline Strip */}
        <section
          aria-label={isEs ? 'Flujo conceptual KNN con IMU' : 'IMU KNN Conceptual Pipeline'}
          className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 rounded-lg bg-slate-50 dark:bg-slate-950/60 overflow-hidden">
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEs ? '01. Sensor IMU' : '01. IMU Sensor'}
              </div>
              <div
                className={`text-xs font-bold mt-0.5 ${
                  sourceMode === 'usb' && usbConnected
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {sourceMode === 'usb' && usbConnected
                  ? isEs
                    ? 'LSM6DS3TRC · USB REAL'
                    : 'LSM6DS3TRC · REAL USB'
                  : isEs
                    ? 'LSM6DS3TRC · SIMULADO'
                    : 'LSM6DS3TRC · SIMULATED'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                20 Hz · 6 ejes
              </div>
            </div>

            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEs ? '02. Lecturas Accel + Gyro' : '02. Accel + Gyro Readings'}
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5 font-mono tabular-nums">
                |a| {accelTotalMag.toFixed(2)} m/s²
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                |g| {gyroTotalMag.toFixed(2)} rad/s
              </div>
            </div>

            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEs ? '03. Extracción de Características' : '03. Feature Extraction'}
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5 font-mono tabular-nums">
                {isEs ? 'Pico' : 'Peak'} {liveFeatures.peakImpulse.toFixed(2)} · σ {liveFeatures.accelStd.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {isEs ? 'Ventana' : 'Window'}: {recentWindow.length} {isEs ? 'muestras' : 'samples'}
              </div>
            </div>

            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEs ? '04. Modelo KNN' : '04. KNN Model'}
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5 font-mono tabular-nums">
                K = {prediction.kUsed} · {dataset.length} {isEs ? 'ejemplos' : 'examples'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {metric === 'euclidean'
                  ? isEs
                    ? 'Distancia Euclidiana'
                    : 'Euclidean Distance'
                  : isEs
                    ? 'Distancia Manhattan'
                    : 'Manhattan Distance'}
              </div>
            </div>

            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEs ? '05. Clasificación del Movimiento' : '05. Motion Classification'}
              </div>
              <div
                className="text-xs font-bold mt-0.5 truncate"
                style={{ color: predictedMeta?.color ?? undefined }}
              >
                {predictedMeta
                  ? isEs
                    ? predictedMeta.labelEs
                    : predictedMeta.labelEn
                  : isEs
                    ? 'Sin ejemplos'
                    : 'No examples'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {isEs ? 'Confianza' : 'Confidence'}: {prediction.confidence}%
              </div>
            </div>
          </div>
        </section>

        {/* Main 2-Zone Interactive Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Stage: Motion Stimulus, Waveforms, Scatter Map & Theory */}
          <div className="lg:col-span-7 space-y-4">
            {/* Motion Stimulus & Live Waveforms */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Activity
                    className={`w-4 h-4 ${
                      sourceMode === 'usb' && usbConnected
                        ? 'text-emerald-600'
                        : 'text-amber-600'
                    }`}
                  />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {isEs
                      ? 'Señales del IMU (Acelerómetro y Giroscopio)'
                      : 'IMU Signals (Accelerometer & Gyroscope)'}
                  </h2>
                  <span
                    className={`text-xs font-semibold ${
                      sourceMode === 'usb' && usbConnected
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    ·{' '}
                    {sourceMode === 'usb' && usbConnected
                      ? isEs
                        ? 'Datos reales por USB'
                        : 'Real USB hardware data'
                      : isEs
                        ? 'Simulación sintética'
                        : 'Synthetic simulation'}
                  </span>
                </div>

                {sourceMode === 'sim' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTriggerSingleImpact}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{isEs ? 'Simular Golpe' : 'Trigger Impact'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimPlaying((p) => !p)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {simPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>{isEs ? 'Pausar' : 'Pause'}</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>{isEs ? 'Reanudar' : 'Resume'}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {sourceMode === 'sim' && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {MOTION_CLASSES.map((cls) => {
                      const meta = MOTION_CLASS_META[cls];
                      const active = simMotion === cls;
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => handleSelectSimMotion(cls)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                            active
                              ? 'text-white border-transparent shadow-xs'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'
                          }`}
                          style={active ? { backgroundColor: meta.color } : undefined}
                        >
                          {isEs ? meta.labelEs : meta.labelEn}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="flex items-center justify-between font-medium">
                        <span>{isEs ? 'Intensidad del movimiento' : 'Motion intensity'}</span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {simIntensity.toFixed(2)}×
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0.4}
                        max={1.7}
                        step={0.05}
                        value={simIntensity}
                        onChange={(e) => setSimIntensity(Number(e.target.value))}
                        className="accent-sky-600"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="flex items-center justify-between font-medium">
                        <span>{isEs ? 'Ruido del sensor' : 'Sensor noise'}</span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          ±{simNoise.toFixed(2)}
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={0.5}
                        step={0.02}
                        value={simNoise}
                        onChange={(e) => setSimNoise(Number(e.target.value))}
                        className="accent-sky-600"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Numeric axis readout */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 pt-1">
                <span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">ax</span>{' '}
                  {latestSample.ax.toFixed(2)}
                </span>
                <span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">ay</span>{' '}
                  {latestSample.ay.toFixed(2)}
                </span>
                <span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">az</span>{' '}
                  {latestSample.az.toFixed(2)} m/s²
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">gx</span>{' '}
                  {latestSample.gx.toFixed(2)}
                </span>
                <span>
                  <span className="text-violet-600 dark:text-violet-400 font-semibold">gy</span>{' '}
                  {latestSample.gy.toFixed(2)}
                </span>
                <span>
                  <span className="text-cyan-600 dark:text-cyan-400 font-semibold">gz</span>{' '}
                  {latestSample.gz.toFixed(2)} rad/s
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <canvas
                  ref={waveCanvasRef}
                  data-testid="knn-imu-waveform-canvas"
                  className="w-full h-48 block"
                />
              </div>
            </section>

            {/* Interactive 2D Feature Space Scatter Plot */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {isEs
                      ? 'Espacio de Características KNN (K Vecinos Más Cercanos)'
                      : 'KNN Feature Space Map (K-Nearest Neighbors)'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isEs
                      ? 'Las líneas punteadas unen la lectura actual del robot con los K ejemplos más parecidos.'
                      : 'Dashed lines connect the robot’s live observation to the K closest stored examples.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="font-medium">X:</span>
                    <select
                      value={axisX}
                      onChange={(e) => setAxisX(e.target.value as ImuFeatureKey)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {FEATURE_KEYS.map((fk) => (
                        <option key={fk} value={fk}>
                          {isEs ? FEATURE_META[fk].labelEs : FEATURE_META[fk].labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="font-medium">Y:</span>
                    <select
                      value={axisY}
                      onChange={(e) => setAxisY(e.target.value as ImuFeatureKey)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {FEATURE_KEYS.map((fk) => (
                        <option key={fk} value={fk}>
                          {isEs ? FEATURE_META[fk].labelEs : FEATURE_META[fk].labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <canvas
                  ref={scatterCanvasRef}
                  data-testid="knn-scatter-canvas"
                  className="w-full h-64 block"
                />
              </div>

              {/* Clean typographic legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                {MOTION_CLASSES.map((cls) => {
                  const meta = MOTION_CLASS_META[cls];
                  return (
                    <span key={cls} className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span>{isEs ? meta.labelEs : meta.labelEn}</span>
                    </span>
                  );
                })}
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                  <span className="inline-block w-2.5 h-2.5 rounded-full border-2 border-slate-900 dark:border-white bg-sky-500 shrink-0" />
                  <span>{isEs ? 'Observación actual' : 'Live query'}</span>
                </span>
              </div>
            </section>

            {/* Practical Reading Guide for Waveforms & K-Space */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Cómo leer ax, ay, az' : 'Reading ax, ay, az'}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {isEs
                    ? 'En reposo plano, az marca ~9.81 m/s² por la gravedad. Al inclinar cambia la proporción entre ejes; los golpes generan picos súbitos en la gráfica superior.'
                    : 'At flat rest, az sits near ~9.81 m/s² due to gravity. Tilting shifts axis ratios; impacts appear as sharp spikes on the top band.'}
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Cómo leer gx, gy, gz' : 'Reading gx, gy, gz'}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {isEs
                    ? 'Cuando el Sumobot gira sobre su eje vertical se eleva gz (rad/s). En vibraciones rápidas oscilan varios ejes en frecuencias altas sin giro neto.'
                    : 'Spinning raises yaw rate gz (rad/s). Fast vibrations oscillate across axes at higher frequency without sustained net turn.'}
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Ventana deslizante y K vecinos' : 'Sliding window & K neighbors'}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {isEs
                    ? 'La franja sombreada de la derecha (12 muestras ≈ 0.6 s) resume el estado actual en un punto del mapa 2D para buscar los K ejemplos más cercanos.'
                    : 'The shaded right band (12 samples ≈ 0.6 s) summarizes current motion into a 2D point to find the K closest stored examples.'}
                </p>
              </div>
            </section>
          </div>

          {/* Right Deck: Live Prediction, Neighbors, & Dataset Capture */}
          <div className="lg:col-span-5 space-y-4">
            {/* Live Classification Readout */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isEs ? 'Clasificación KNN Actual' : 'Live KNN Classification'}
                  </div>
                  <div
                    data-testid="knn-predicted-label"
                    className="text-2xl font-bold tracking-tight mt-0.5"
                    style={{ color: predictedMeta?.color ?? undefined }}
                  >
                    {predictedMeta
                      ? isEs
                        ? predictedMeta.labelEs
                        : predictedMeta.labelEn
                      : isEs
                        ? 'Sin datos de entrenamiento'
                        : 'No training data'}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isEs ? 'Confianza' : 'Confidence'}
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {prediction.confidence}%
                  </div>
                </div>
              </div>

              {predictedMeta && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEs ? predictedMeta.descEs : predictedMeta.descEn}
                </p>
              )}

              {/* Vote Distribution across classes */}
              <div className="space-y-1.5 pt-1">
                {MOTION_CLASSES.map((cls) => {
                  const meta = MOTION_CLASS_META[cls];
                  const voteCount = prediction.votes[cls];
                  const pct =
                    prediction.kUsed > 0
                      ? Math.round((voteCount / prediction.kUsed) * 100)
                      : 0;
                  return (
                    <div key={cls} className="flex items-center gap-2 text-xs">
                      <span className="w-28 truncate text-slate-700 dark:text-slate-300 font-medium">
                        {isEs ? meta.labelEs : meta.labelEn}
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-150"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: meta.color,
                          }}
                        />
                      </div>
                      <span className="w-12 text-right font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                        {voteCount}/{prediction.kUsed}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Extracted Feature Vector */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 inline-flex items-center gap-1.5">
                  <span>
                    {isEs
                      ? 'Características extraídas (últimas 12 muestras)'
                      : 'Extracted features (last 12 samples)'}
                  </span>
                  <HelpTip
                    align="left"
                    title={isEs ? '¿Qué son estas características?' : 'What are these features?'}
                    body={
                      isEs
                        ? 'En lugar de mirar un solo número suelto, la IA resume los últimos 0.6 segundos en fuerza del movimiento, sacudida, giro e inclinación.'
                        : 'Instead of reading one raw number, the AI summarizes the last 0.6 seconds into motion strength, shake, turn rate, and tilt.'
                    }
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FEATURE_KEYS.map((fk) => {
                    const fm = FEATURE_META[fk];
                    return (
                      <div
                        key={fk}
                        className="rounded-lg bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5"
                      >
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {isEs ? fm.shortEs : fm.shortEn}
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                          {liveFeatures[fk].toFixed(2)} {fm.unit}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* K Value, Metric & Nearest Neighbors Table */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                  <span>
                    {isEs ? 'Parámetros K y Vecinos Cercanos' : 'K Parameter & Nearest Neighbors'}
                  </span>
                  <HelpTip
                    align="left"
                    title={isEs ? '¿Cómo decide la IA?' : 'How does the AI decide?'}
                    body={
                      isEs
                        ? 'Busca los K ejemplos guardados más parecidos al movimiento actual (Euclidiana o Manhattan miden esa cercanía) y gana la categoría con más votos.'
                        : 'Finds the K stored examples closest to current motion (Euclidean or Manhattan measure closeness) and picks the majority category.'
                    }
                  />
                </h2>

                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                  {(['euclidean', 'manhattan'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMetric(m)}
                      className={`px-2 py-1 rounded-md font-medium transition-colors ${
                        metric === m
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m === 'euclidean'
                        ? isEs
                          ? 'Euclidiana'
                          : 'Euclidean'
                        : 'Manhattan'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400 inline-flex items-center gap-1">
                  <span>{isEs ? 'Número de vecinos (K):' : 'Neighbors count (K):'}</span>
                  <HelpTip
                    align="left"
                    title={isEs ? 'Número de vecinos (K)' : 'Neighbors count (K)'}
                    body={
                      isEs
                        ? 'K=3 significa que pregunta a los 3 ejemplos más parecidos. Un K muy pequeño es más sensible; un K mayor suaviza errores.'
                        : 'K=3 asks the 3 closest examples. Smaller K reacts faster; larger K smooths out noise.'
                    }
                  />
                </span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {[1, 3, 5, 7, 9].map((kOpt) => (
                    <button
                      key={kOpt}
                      type="button"
                      onClick={() => setKValue(kOpt)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md font-mono tabular-nums transition-colors ${
                        kValue === kOpt
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white/60 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      K={kOpt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">#</th>
                      <th className="px-2.5 py-1.5 font-semibold">
                        {isEs ? 'Categoría' : 'Category'}
                      </th>
                      <th className="px-2.5 py-1.5 font-semibold text-right">
                        {isEs ? 'Distancia' : 'Distance'}
                      </th>
                      <th className="px-2.5 py-1.5 font-semibold text-right">
                        {isEs ? 'Origen' : 'Source'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {prediction.nearestNeighbors.map((n) => {
                      const meta = MOTION_CLASS_META[n.example.label];
                      return (
                        <tr key={n.example.id} className="text-slate-700 dark:text-slate-300">
                          <td className="px-2.5 py-1.5 font-mono tabular-nums">{n.rank}</td>
                          <td className="px-2.5 py-1.5 font-semibold" style={{ color: meta.color }}>
                            {isEs ? meta.labelEs : meta.labelEn}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {n.distance.toFixed(3)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right text-slate-500 dark:text-slate-400">
                            {n.example.source === 'captured'
                              ? isEs
                                ? 'Capturado'
                                : 'Captured'
                              : isEs
                                ? 'Base'
                                : 'Preset'}
                          </td>
                        </tr>
                      );
                    })}
                    {prediction.nearestNeighbors.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-4 text-center text-slate-500 dark:text-slate-400"
                        >
                          {isEs
                            ? 'Captura al menos un ejemplo para clasificar.'
                            : 'Capture at least one example to classify.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Dataset Training & Sample Capture Controls */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEs ? 'Entrenamiento: Capturar Ejemplos' : 'Training: Capture Examples'}
                </h2>
                <span
                  data-testid="knn-dataset-count"
                  className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400"
                >
                  {dataset.length} {isEs ? 'ejemplos' : 'examples'}
                </span>
              </div>

              <div
                className={`text-[11px] font-semibold ${
                  sourceMode === 'usb' && usbConnected
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {isEs ? 'Origen que se grabará: ' : 'Capture source: '}
                {sourceMode === 'usb' && usbConnected
                  ? isEs
                    ? 'Lectura real de placa IdeaBoard (USB)'
                    : 'Live real IdeaBoard reading (USB)'
                  : isEs
                    ? 'Simulación sintética del navegador'
                    : 'Synthetic browser simulation'}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex-1 min-w-[150px]">
                  <span className="sr-only">
                    {isEs ? 'Categoría a entrenar' : 'Category to train'}
                  </span>
                  <select
                    value={captureClass}
                    onChange={(e) => setCaptureClass(e.target.value as KnnMotionClass)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {MOTION_CLASSES.map((cls) => (
                      <option key={cls} value={cls}>
                        {isEs ? MOTION_CLASS_META[cls].labelEs : MOTION_CLASS_META[cls].labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => captureSingleExample(captureClass)}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Capturar Ejemplo' : 'Capture Example'}</span>
                </button>

                <button
                  type="button"
                  disabled={burstRemaining > 0}
                  onClick={() => setBurstRemaining(3)}
                  className="px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {burstRemaining > 0 ? '…' : isEs ? 'Ráfaga ×3' : 'Burst ×3'}
                </button>
              </div>

              {captureFeedback && (
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {captureFeedback}
                </div>
              )}

              {/* Clean typographic sample counts */}
              <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-mono tabular-nums">
                {MOTION_CLASSES.map((cls, idx) => (
                  <React.Fragment key={cls}>
                    {idx > 0 && <span aria-hidden="true"> · </span>}
                    <span>
                      {isEs ? MOTION_CLASS_META[cls].labelEs : MOTION_CLASS_META[cls].labelEn}:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {classCounts[cls]}
                      </strong>
                    </span>
                  </React.Fragment>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDataset(buildInitialKnnDataset())}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Restaurar ejemplos base' : 'Reset preset dataset'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDataset([])}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Vaciar' : 'Clear all'}</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* CircuitPython KNN Code Modal */}
      {showCodeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Código CircuitPython KNN' : 'KNN CircuitPython Code'}
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl max-h-[85vh] rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-col shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEs
                    ? 'Código CircuitPython KNN para IdeaBoard (LSM6DS3TRC)'
                    : 'KNN CircuitPython Code for IdeaBoard (LSM6DS3TRC)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEs
                    ? `Incluye ${dataset.length} ejemplos entrenados y K=${kValue} con retroalimentación en el LED NeoPixel.`
                    : `Includes ${dataset.length} trained examples and K=${kValue} with NeoPixel LED feedback.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCodeModal(false)}
                aria-label={isEs ? 'Cerrar modal' : 'Close modal'}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="flex-1 overflow-auto p-4 text-xs font-mono bg-slate-950 text-slate-100 leading-relaxed">
              <code>{generatedPython}</code>
            </pre>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={handleCopyPython}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? (isEs ? 'Copiado' : 'Copied') : isEs ? 'Copiar' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPython}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEs ? 'Descargar .py' : 'Download .py'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCodeModal(false);
                  onOpenSnippetInEditor(generatedPython, 'knn_imu_sumobot.py');
                }}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{isEs ? 'Probar en Editor' : 'Open in Editor'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
