import type { LangCode } from '../blockly/sumobotBlocks';

export type KnnMotionClass =
  | 'reposo'
  | 'avance'
  | 'giro'
  | 'inclinacion'
  | 'vibracion'
  | 'golpe';

export type ImuFeatureKey =
  | 'dynAccelRms'
  | 'peakImpulse'
  | 'accelStd'
  | 'gyroMag'
  | 'tiltDeg';

export interface ImuRawSample {
  t: number; // seconds
  ax: number; // m/s^2
  ay: number; // m/s^2
  az: number; // m/s^2
  gx: number; // rad/s
  gy: number; // rad/s
  gz: number; // rad/s
}

export interface ImuFeatureVector {
  dynAccelRms: number;
  peakImpulse: number;
  accelStd: number;
  gyroMag: number;
  tiltDeg: number;
}

export interface KnnTrainingExample {
  id: string;
  label: KnnMotionClass;
  features: ImuFeatureVector;
  source: 'preset' | 'captured';
  createdAt: number;
}

export interface KnnNeighborMatch {
  example: KnnTrainingExample;
  distance: number;
  rank: number;
}

export interface KnnPredictionResult {
  predictedClass: KnnMotionClass | null;
  confidence: number;
  kUsed: number;
  votes: Record<KnnMotionClass, number>;
  weightedScores: Record<KnnMotionClass, number>;
  nearestNeighbors: KnnNeighborMatch[];
  normalizedQuery: Record<ImuFeatureKey, number>;
  bounds: Record<ImuFeatureKey, { min: number; max: number }>;
}

export const GRAVITY_MS2 = 9.81;

export const MOTION_CLASSES: KnnMotionClass[] = [
  'reposo',
  'avance',
  'giro',
  'inclinacion',
  'vibracion',
  'golpe',
];

export const FEATURE_KEYS: ImuFeatureKey[] = [
  'dynAccelRms',
  'peakImpulse',
  'accelStd',
  'gyroMag',
  'tiltDeg',
];

export interface MotionClassMeta {
  id: KnnMotionClass;
  labelEs: string;
  labelEn: string;
  descEs: string;
  descEn: string;
  color: string;
  shape: 'circle' | 'triangle' | 'square' | 'diamond' | 'cross' | 'star';
}

export const MOTION_CLASS_META: Record<KnnMotionClass, MotionClassMeta> = {
  reposo: {
    id: 'reposo',
    labelEs: 'Reposo',
    labelEn: 'At Rest',
    descEs: 'Robot detenido; solo actúa la gravedad (~9.81 m/s² en Z) y giro cercano a 0.',
    descEn: 'Robot stationary; only gravity (~9.81 m/s² on Z) and angular rate near 0.',
    color: '#64748b',
    shape: 'circle',
  },
  avance: {
    id: 'avance',
    labelEs: 'Avance normal',
    labelEn: 'Forward Motion',
    descEs: 'Aceleración sostenida hacia adelante con baja oscilación y giro mínimo.',
    descEn: 'Sustained forward acceleration with low oscillation and minimal yaw rate.',
    color: '#059669',
    shape: 'triangle',
  },
  giro: {
    id: 'giro',
    labelEs: 'Giro',
    labelEn: 'Turning',
    descEs: 'Velocidad angular alta en el eje Z del giroscopio acompañada de aceleración lateral.',
    descEn: 'High Z-axis angular velocity on the gyroscope paired with lateral acceleration.',
    color: '#0284c7',
    shape: 'square',
  },
  inclinacion: {
    id: 'inclinacion',
    labelEs: 'Inclinación',
    labelEn: 'Tilt',
    descEs: 'El vector gravedad se reparte hacia X/Y respecto a Z; ángulo sostenido sin vibración alta.',
    descEn: 'Gravity vector tilts into X/Y relative to Z; sustained angle without high vibration.',
    color: '#7c3aed',
    shape: 'diamond',
  },
  vibracion: {
    id: 'vibracion',
    labelEs: 'Vibración',
    labelEn: 'Vibration',
    descEs: 'Oscilación rápida y repetitiva en aceleración y giroscopio (desviación estándar alta).',
    descEn: 'Rapid repetitive oscillation in acceleration and gyro (high standard deviation).',
    color: '#d97706',
    shape: 'cross',
  },
  golpe: {
    id: 'golpe',
    labelEs: 'Golpe / Impacto',
    labelEn: 'Impact / Hit',
    descEs: 'Pico brusco y breve de aceleración dinámica y sacudida angular en la ventana reciente.',
    descEn: 'Sharp, brief spike in dynamic acceleration and angular jolt in the recent window.',
    color: '#dc2626',
    shape: 'star',
  },
};

export interface FeatureMeta {
  key: ImuFeatureKey;
  labelEs: string;
  labelEn: string;
  unit: string;
  shortEs: string;
  shortEn: string;
}

export const FEATURE_META: Record<ImuFeatureKey, FeatureMeta> = {
  dynAccelRms: {
    key: 'dynAccelRms',
    labelEs: 'Acel. Dinámica RMS',
    labelEn: 'Dynamic Accel RMS',
    unit: 'm/s²',
    shortEs: 'RMS |Δa|',
    shortEn: 'RMS |Δa|',
  },
  peakImpulse: {
    key: 'peakImpulse',
    labelEs: 'Pico de Impacto',
    labelEn: 'Peak Impulse',
    unit: 'm/s²',
    shortEs: 'Pico |Δa|',
    shortEn: 'Peak |Δa|',
  },
  accelStd: {
    key: 'accelStd',
    labelEs: 'Oscilación (σ)',
    labelEn: 'Oscillation (σ)',
    unit: 'm/s²',
    shortEs: 'σ(|a|)',
    shortEn: 'σ(|a|)',
  },
  gyroMag: {
    key: 'gyroMag',
    labelEs: 'Velocidad Angular |g|',
    labelEn: 'Angular Speed |g|',
    unit: 'rad/s',
    shortEs: '|gyro|',
    shortEn: '|gyro|',
  },
  tiltDeg: {
    key: 'tiltDeg',
    labelEs: 'Inclinación',
    labelEn: 'Tilt Angle',
    unit: '°',
    shortEs: 'Inclinación',
    shortEn: 'Tilt',
  },
};

export function extractImuFeatures(window: ImuRawSample[]): ImuFeatureVector {
  if (window.length === 0) {
    return {
      dynAccelRms: 0,
      peakImpulse: 0,
      accelStd: 0,
      gyroMag: 0,
      tiltDeg: 0,
    };
  }

  let sumDynSq = 0;
  let peakImpulse = 0;
  let sumGyroMag = 0;
  let sumTiltDeg = 0;
  let sumAx = 0;
  let sumAy = 0;
  let sumAz = 0;

  for (const s of window) {
    const aMag = Math.hypot(s.ax, s.ay, s.az);
    const dyn = Math.abs(aMag - GRAVITY_MS2);
    sumDynSq += dyn * dyn;
    if (dyn > peakImpulse) {
      peakImpulse = dyn;
    }

    sumAx += s.ax;
    sumAy += s.ay;
    sumAz += s.az;

    const gMag = Math.hypot(s.gx, s.gy, s.gz);
    sumGyroMag += gMag;

    const xy = Math.hypot(s.ax, s.ay);
    const tiltRad = Math.atan2(xy, Math.max(0.1, Math.abs(s.az)));
    sumTiltDeg += (tiltRad * 180) / Math.PI;
  }

  const n = window.length;
  const meanAx = sumAx / n;
  const meanAy = sumAy / n;
  const meanAz = sumAz / n;
  let varSum = 0;
  for (const s of window) {
    varSum +=
      (s.ax - meanAx) * (s.ax - meanAx) +
      (s.ay - meanAy) * (s.ay - meanAy) +
      (s.az - meanAz) * (s.az - meanAz);
  }

  // Include sustained horizontal forward drive delta relative to stationary z-gravity
  // when robot glides smoothly forward at near-constant speed + micro-acceleration.
  const dynAccelRms = Math.sqrt(sumDynSq / n);
  const effectiveDynRms = Math.max(dynAccelRms, Math.abs(meanAx) * 0.65);

  return {
    dynAccelRms: Number(effectiveDynRms.toFixed(3)),
    peakImpulse: Number(peakImpulse.toFixed(3)),
    accelStd: Number(Math.sqrt(varSum / n).toFixed(3)),
    gyroMag: Number((sumGyroMag / n).toFixed(3)),
    tiltDeg: Number((sumTiltDeg / n).toFixed(2)),
  };
}

export function computeFeatureBounds(
  examples: KnnTrainingExample[],
): Record<ImuFeatureKey, { min: number; max: number }> {
  const defaults: Record<ImuFeatureKey, { min: number; max: number }> = {
    dynAccelRms: { min: 0, max: 6 },
    peakImpulse: { min: 0, max: 14 },
    accelStd: { min: 0, max: 4 },
    gyroMag: { min: 0, max: 4 },
    tiltDeg: { min: 0, max: 60 },
  };

  if (examples.length === 0) return defaults;

  const bounds: Record<ImuFeatureKey, { min: number; max: number }> = {
    dynAccelRms: { min: Infinity, max: -Infinity },
    peakImpulse: { min: Infinity, max: -Infinity },
    accelStd: { min: Infinity, max: -Infinity },
    gyroMag: { min: Infinity, max: -Infinity },
    tiltDeg: { min: Infinity, max: -Infinity },
  };

  for (const ex of examples) {
    for (const k of FEATURE_KEYS) {
      const val = ex.features[k];
      if (val < bounds[k].min) bounds[k].min = val;
      if (val > bounds[k].max) bounds[k].max = val;
    }
  }

  for (const k of FEATURE_KEYS) {
    const minFloor = Math.min(defaults[k].min, bounds[k].min);
    const maxCeil = Math.max(defaults[k].max * 0.35, bounds[k].max);
    bounds[k] = {
      min: minFloor,
      max: maxCeil - minFloor < 1e-4 ? minFloor + 1 : maxCeil,
    };
  }

  return bounds;
}

export function normalizeFeatureVector(
  vec: ImuFeatureVector,
  bounds: Record<ImuFeatureKey, { min: number; max: number }>,
): Record<ImuFeatureKey, number> {
  const out = {} as Record<ImuFeatureKey, number>;
  for (const k of FEATURE_KEYS) {
    const span = bounds[k].max - bounds[k].min;
    out[k] = span > 0 ? (vec[k] - bounds[k].min) / span : 0;
  }
  return out;
}

export function classifyKnn(
  query: ImuFeatureVector,
  dataset: KnnTrainingExample[],
  k = 3,
  metric: 'euclidean' | 'manhattan' = 'euclidean',
): KnnPredictionResult {
  const emptyVotes: Record<KnnMotionClass, number> = {
    reposo: 0,
    avance: 0,
    giro: 0,
    inclinacion: 0,
    vibracion: 0,
    golpe: 0,
  };
  const emptyScores: Record<KnnMotionClass, number> = { ...emptyVotes };
  const bounds = computeFeatureBounds(dataset);
  const normalizedQuery = normalizeFeatureVector(query, bounds);

  if (dataset.length === 0) {
    return {
      predictedClass: null,
      confidence: 0,
      kUsed: 0,
      votes: emptyVotes,
      weightedScores: emptyScores,
      nearestNeighbors: [],
      normalizedQuery,
      bounds,
    };
  }

  const kClamped = Math.max(1, Math.min(Math.round(k), dataset.length));

  const scored = dataset.map((example) => {
    const normEx = normalizeFeatureVector(example.features, bounds);
    let dist = 0;
    if (metric === 'manhattan') {
      for (const key of FEATURE_KEYS) {
        dist += Math.abs(normalizedQuery[key] - normEx[key]);
      }
    } else {
      let sq = 0;
      for (const key of FEATURE_KEYS) {
        const diff = normalizedQuery[key] - normEx[key];
        sq += diff * diff;
      }
      dist = Math.sqrt(sq);
    }
    return { example, distance: Number(dist.toFixed(4)) };
  });

  scored.sort((a, b) => a.distance - b.distance);

  const nearestNeighbors: KnnNeighborMatch[] = scored
    .slice(0, kClamped)
    .map((item, idx) => ({
      example: item.example,
      distance: item.distance,
      rank: idx + 1,
    }));

  const votes = { ...emptyVotes };
  const weightedScores = { ...emptyScores };
  let totalWeight = 0;

  for (const match of nearestNeighbors) {
    votes[match.example.label] += 1;
    const w = 1 / (match.distance + 0.05);
    weightedScores[match.example.label] += w;
    totalWeight += w;
  }

  let bestClass: KnnMotionClass = nearestNeighbors[0].example.label;
  let bestVotes = -1;
  let bestScore = -1;

  for (const cls of MOTION_CLASSES) {
    const v = votes[cls];
    const s = weightedScores[cls];
    if (v > bestVotes || (v === bestVotes && s > bestScore)) {
      bestVotes = v;
      bestScore = s;
      bestClass = cls;
    }
  }

  const confidence =
    totalWeight > 0
      ? Math.round((weightedScores[bestClass] / totalWeight) * 100)
      : 0;

  return {
    predictedClass: bestClass,
    confidence,
    kUsed: kClamped,
    votes,
    weightedScores,
    nearestNeighbors,
    normalizedQuery,
    bounds,
  };
}

// Deterministic pseudo-random helper for clean, repeatable educational waveforms
function pseudoNoise(tSec: number, seedOffset: number): number {
  const x = Math.sin(tSec * 47.31 + seedOffset * 19.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export function generateSimulatedImuSample(
  mode: KnnMotionClass,
  tSec: number,
  intensity = 1.0,
  noiseLevel = 0.12,
  impulseAgeSec = 999,
): ImuRawSample {
  const k = Math.max(0.2, Math.min(2.2, intensity));
  const n = Math.max(0, Math.min(1.0, noiseLevel));

  const nAx = pseudoNoise(tSec, 1) * n * 0.25;
  const nAy = pseudoNoise(tSec, 2) * n * 0.25;
  const nAz = pseudoNoise(tSec, 3) * n * 0.25;
  const nGx = pseudoNoise(tSec, 4) * n * 0.04;
  const nGy = pseudoNoise(tSec, 5) * n * 0.04;
  const nGz = pseudoNoise(tSec, 6) * n * 0.04;

  let ax = 0;
  let ay = 0;
  let az = GRAVITY_MS2;
  let gx = 0;
  let gy = 0;
  let gz = 0;

  switch (mode) {
    case 'reposo': {
      ax = 0.02 * Math.sin(tSec * 2.1);
      ay = -0.02 * Math.cos(tSec * 1.7);
      az = GRAVITY_MS2;
      gx = 0.005 * Math.sin(tSec * 1.3);
      gy = -0.004 * Math.cos(tSec * 1.1);
      gz = 0.006 * Math.sin(tSec * 1.9);
      break;
    }
    case 'avance': {
      // Sustained forward surge + subtle DC motor wheel ripple
      ax = (2.15 + 0.32 * Math.sin(tSec * 9.0)) * k;
      ay = 0.22 * Math.sin(tSec * 6.5) * k;
      az = GRAVITY_MS2 + 0.24 * Math.cos(tSec * 11.0) * k;
      gx = 0.04 * Math.sin(tSec * 7.0) * k;
      gy = 0.05 * Math.cos(tSec * 6.0) * k;
      gz = 0.09 * Math.sin(tSec * 3.5) * k;
      break;
    }
    case 'giro': {
      // Strong yaw rotation around Z axis + centripetal acceleration
      const sign = Math.sin(tSec * 0.65) >= 0 ? 1 : -1;
      gz = sign * 2.65 * k + 0.22 * Math.sin(tSec * 6.0);
      gx = 0.14 * Math.sin(tSec * 8.0) * k;
      gy = 0.18 * Math.cos(tSec * 7.0) * k;
      ax = 0.65 * k + 0.25 * Math.sin(tSec * 8.0);
      ay = sign * 1.45 * k;
      az = GRAVITY_MS2 + 0.15 * Math.cos(tSec * 9.0);
      break;
    }
    case 'inclinacion': {
      // Sustained ramp tilt (~30 deg at intensity=1) shifting gravity onto ax/ay
      const tiltRad = Math.min(1.15, 0.54 * k);
      ax = GRAVITY_MS2 * Math.sin(tiltRad) * 0.85;
      ay = GRAVITY_MS2 * Math.sin(tiltRad) * 0.48;
      az = GRAVITY_MS2 * Math.cos(tiltRad);
      gx = 0.06 * Math.sin(tSec * 2.5);
      gy = 0.07 * Math.cos(tSec * 2.2);
      gz = 0.03 * Math.sin(tSec * 1.8);
      break;
    }
    case 'vibracion': {
      // Sustained multi-axis mechanical vibration sampled cleanly at 20 Hz
      const f1 = Math.sin(tSec * 23.0);
      const f2 = Math.cos(tSec * 29.0);
      const f3 = Math.sin(tSec * 19.0);
      ax = 3.1 * k * f1;
      ay = 2.8 * k * f2;
      az = GRAVITY_MS2 + 3.4 * k * f3;
      gx = 0.72 * k * f2;
      gy = 0.68 * k * f1;
      gz = 0.55 * k * f3;
      break;
    }
    case 'golpe': {
      // Sharp transient impact pulse; repeats every 0.55s so the 0.6s window stays active
      const phase =
        impulseAgeSec < 0.55 ? impulseAgeSec : ((tSec % 0.55) + 0.55) % 0.55;
      const envelope =
        phase >= 0 && phase < 0.42
          ? Math.exp(-phase * 9.5) * Math.cos(phase * 22.0)
          : 0;
      const absEnv = Math.abs(envelope);
      ax = 9.8 * k * envelope + 0.2 * Math.sin(tSec * 4.0);
      ay = -6.2 * k * envelope;
      az = GRAVITY_MS2 + 7.4 * k * absEnv;
      gx = 1.65 * k * envelope;
      gy = -1.35 * k * envelope;
      gz = 2.2 * k * envelope;
      break;
    }
  }

  // Superpose a single-shot impact pulse onto any active motion when triggered
  if (mode !== 'golpe' && impulseAgeSec >= 0 && impulseAgeSec < 0.42) {
    const env = Math.exp(-impulseAgeSec * 9.5) * Math.cos(impulseAgeSec * 22.0);
    ax += 10.2 * k * env;
    ay -= 6.4 * k * env;
    az += 7.8 * k * Math.abs(env);
    gx += 1.65 * k * env;
    gy -= 1.35 * k * env;
    gz += 2.2 * k * env;
  }

  return {
    t: Number(tSec.toFixed(3)),
    ax: Number((ax + nAx).toFixed(3)),
    ay: Number((ay + nAy).toFixed(3)),
    az: Number((az + nAz).toFixed(3)),
    gx: Number((gx + nGx).toFixed(4)),
    gy: Number((gy + nGy).toFixed(4)),
    gz: Number((gz + nGz).toFixed(4)),
  };
}

function sampleWindowForClass(
  cls: KnnMotionClass,
  intensity: number,
  noise: number,
  seedT: number,
): ImuRawSample[] {
  const win: ImuRawSample[] = [];
  for (let i = 0; i < 12; i++) {
    const dt = i * 0.05;
    const impulseAge = cls === 'golpe' ? Math.max(0, dt - 0.1) : 999;
    win.push(generateSimulatedImuSample(cls, seedT + dt, intensity, noise, impulseAge));
  }
  return win;
}

export function buildInitialKnnDataset(): KnnTrainingExample[] {
  const variants: Array<{ intensity: number; noise: number; seed: number }> = [
    { intensity: 0.78, noise: 0.08, seed: 0.5 },
    { intensity: 0.96, noise: 0.11, seed: 2.1 },
    { intensity: 1.12, noise: 0.14, seed: 4.3 },
    { intensity: 1.28, noise: 0.16, seed: 6.7 },
  ];

  const list: KnnTrainingExample[] = [];
  let idx = 1;
  for (const cls of MOTION_CLASSES) {
    variants.forEach((v, vIdx) => {
      const win = sampleWindowForClass(cls, v.intensity, v.noise, v.seed);
      list.push({
        id: `preset-${cls}-${vIdx + 1}`,
        label: cls,
        features: extractImuFeatures(win),
        source: 'preset',
        createdAt: idx++,
      });
    });
  }
  return list;
}

export function buildImuStreamProgram(): string {
  return `# IdeaStudio — Transmisor IMU en vivo para KNN (IdeaBoard + LSM6DS3TRC)
import time, board
from ideaboard import IdeaBoard
from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC

ib = IdeaBoard()
i2c = board.I2C()
imu = None
for addr in (0x6B, 0x6A):
    try:
        imu = LSM6DS3TRC(i2c, address=addr)
        print("# IMU LSM6DS3TRC lista en", hex(addr))
        break
    except Exception:
        pass

if imu is None:
    raise RuntimeError("No se detectó el sensor IMU LSM6DS3TRC por I2C")

t0 = time.monotonic()
while True:
    ax, ay, az = imu.acceleration
    gx, gy, gz = imu.gyro
    t_ms = int((time.monotonic() - t0) * 1000)
    print("D,%d,0,0,0,0,-1,%.3f,%.3f,%.3f,%.4f,%.4f,%.4f,-1.0" % (
        t_ms, ax, ay, az, gx, gy, gz
    ))
    time.sleep(0.05)
`;
}

export function buildKnnCircuitPythonCode(
  dataset: KnnTrainingExample[],
  k: number,
  lang: LangCode = 'es',
): string {
  const safeK = Math.max(1, Math.min(k, Math.max(1, dataset.length)));
  const bounds = computeFeatureBounds(dataset);
  const sampleRows = dataset
    .slice(0, 60)
    .map(
      (ex) =>
        `    (${ex.features.dynAccelRms.toFixed(3)}, ${ex.features.peakImpulse.toFixed(3)}, ${ex.features.accelStd.toFixed(3)}, ${ex.features.gyroMag.toFixed(3)}, ${ex.features.tiltDeg.toFixed(2)}, "${ex.label}"),`,
    )
    .join('\n');

  const boundsTuple = `[${FEATURE_KEYS.map(
    (fk) => `(${bounds[fk].min.toFixed(3)}, ${bounds[fk].max.toFixed(3)})`,
  ).join(', ')}]`;

  const commentHeader =
    lang === 'es'
      ? '# IdeaStudio — Clasificador KNN de Movimientos con IMU (IdeaBoard + LSM6DS3TRC)'
      : '# IdeaStudio — IMU Motion KNN Classifier (IdeaBoard + LSM6DS3TRC)';

  return `${commentHeader}
import math
import time
import board
from ideaboard import IdeaBoard
from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC

ib = IdeaBoard()
i2c = board.I2C()
imu = LSM6DS3TRC(i2c, 0x6B)

K = ${safeK}
VENTANA = 12
GRAVEDAD = 9.81

# Límites (min, max) para normalizar las 5 características
BOUNDS = ${boundsTuple}

# Ejemplos entrenados: (dyn_rms, pico_impulso, std_a, gyro_mag, inclinacion_deg, etiqueta)
EJEMPLOS = [
${sampleRows}
]

COLORES = {
    "reposo": (80, 100, 130),
    "avance": (0, 220, 110),
    "giro": (0, 140, 255),
    "inclinacion": (150, 70, 255),
    "vibracion": (255, 165, 0),
    "golpe": (255, 40, 40),
}

def extraer_caracteristicas(ventana):
    n = len(ventana)
    sum_dyn_sq = 0.0
    pico = 0.0
    sum_gyro = 0.0
    sum_tilt = 0.0
    sum_ax = 0.0
    sum_ay = 0.0
    sum_az = 0.0
    for ax, ay, az, gx, gy, gz in ventana:
        mag = math.sqrt(ax * ax + ay * ay + az * az)
        dyn = abs(mag - GRAVEDAD)
        sum_dyn_sq += dyn * dyn
        if dyn > pico:
            pico = dyn
        sum_gyro += math.sqrt(gx * gx + gy * gy + gz * gz)
        xy = math.sqrt(ax * ax + ay * ay)
        sum_tilt += math.atan2(xy, max(0.1, abs(az))) * (180.0 / math.pi)
        sum_ax += ax
        sum_ay += ay
        sum_az += az
    m_ax = sum_ax / n
    m_ay = sum_ay / n
    m_az = sum_az / n
    var_sum = sum((ax - m_ax) ** 2 + (ay - m_ay) ** 2 + (az - m_az) ** 2 for ax, ay, az, _, _, _ in ventana)
    dyn_rms = max(math.sqrt(sum_dyn_sq / n), abs(m_ax) * 0.65)
    return (dyn_rms, pico, math.sqrt(var_sum / n), sum_gyro / n, sum_tilt / n)

def distancia_normalizada(f1, f2):
    sq = 0.0
    for i in range(5):
        lo, hi = BOUNDS[i]
        span = hi - lo if (hi - lo) > 1e-4 else 1.0
        d = ((f1[i] - lo) / span) - ((f2[i] - lo) / span)
        sq += d * d
    return math.sqrt(sq)

def knn_clasificar(caracteristicas, k=K):
    distancias = []
    for ej in EJEMPLOS:
        d = distancia_normalizada(caracteristicas, ej[:5])
        distancias.append((d, ej[5]))
    distancias.sort(key=lambda item: item[0])
    vecinos = distancias[:max(1, min(k, len(distancias)))]
    votos = {}
    for d, etiqueta in vecinos:
        votos[etiqueta] = votos.get(etiqueta, 0.0) + (1.0 / (d + 0.05))
    mejor = max(votos.items(), key=lambda item: item[1])[0]
    return mejor, vecinos[0][0]

ventana = []
print("Iniciando clasificador KNN con IMU (K=%d, ejemplos=%d)..." % (K, len(EJEMPLOS)))

while True:
    ax, ay, az = imu.acceleration
    gx, gy, gz = imu.gyro
    ventana.append((ax, ay, az, gx, gy, gz))
    if len(ventana) > VENTANA:
        ventana.pop(0)
    if len(ventana) == VENTANA:
        feats = extraer_caracteristicas(ventana)
        clase, dist = knn_clasificar(feats)
        ib.pixel = COLORES.get(clase, (255, 255, 255))
        print("clase=%s dist=%.3f pico=%.2f gyro=%.2f tilt=%.1f" % (
            clase, dist, feats[1], feats[3], feats[4]
        ))
    time.sleep(0.05)
`;
}
