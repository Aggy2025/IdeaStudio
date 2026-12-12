export type IdeaPlayGameId = 'condor' | 'escudo' | 'drone' | 'laberinto' | 'tunel' | 'sumo';

export type IdeaPlayFirmwareKind = 'ideasense' | 'sumobot';

export interface IdeaPlayGameMeta {
  id: IdeaPlayGameId;
  num: string;
  tabLabel: string;
  shortTag: string;
  title: string;
  description: string;
  startLabel: string;
  controlsHint: string;
  accentColor: string;
}

export const IDEAPLAY_GAMES: IdeaPlayGameMeta[] = [
  {
    id: 'condor',
    num: '01.',
    tabLabel: '01. Cóndor-1',
    shortTag: 'Combate Aéreo',
    title: 'Cóndor-1: Escuadrón IdeaSense',
    description:
      'Pilota el caza táctico inclinando el giroscopio LSM6DS3TR-C y dispara el cañón, misiles buscadores y tonel evasivo con los botones A, B y C.',
    startLabel: 'Despegar Misión',
    controlsHint:
      'Giroscopio o WASD Alabeo/Cabeceo · Botón A / Espacio Cañón · Botón B / K Misil · Botón C / L Tonel · P Pausa',
    accentColor: '#f59e0b',
  },
  {
    id: 'escudo',
    num: '02.',
    tabLabel: '02. Escudo 5×5',
    shortTag: 'Defensa Orbital',
    title: 'Escudo Orbital 5×5',
    description:
      'Gira el deflector de plasma inclinando tu IdeaSense y destruye orbes energizados con pulsos de los botones A, B y descarga EMP en C.',
    startLabel: 'Activar Escudo',
    controlsHint:
      'Giroscopio o A/D Rotar Escudo · Botón A / Espacio Pulso Ámbar · Botón B / K Pulso Cian · Botón C / L EMP',
    accentColor: '#06b6d4',
  },
  {
    id: 'drone',
    num: '03.',
    tabLabel: '03. Drone VTOL',
    shortTag: 'Estabilidad',
    title: 'Drone VTOL & Estabilidad',
    description:
      'Mantén el drone estable frente a ráfagas de viento usando ambos ejes del acelerómetro mientras respondes a las balizas A, B y C.',
    startLabel: 'Iniciar Vuelo',
    controlsHint:
      'Giroscopio o WASD Estabilizar · Botón A / Espacio Baliza A · Botón B / K Baliza B · Botón C / L Baliza C',
    accentColor: '#10b981',
  },
  {
    id: 'laberinto',
    num: '04.',
    tabLabel: '04. Laberinto IMU',
    shortTag: 'Gravedad PCB',
    title: 'Laberinto Cinético IMU',
    description:
      'Inclina la placa IdeaSense como un tablero de gravedad para guiar la esfera de plasma, saltar láseres con A, frenar con B y alternar compuertas con C.',
    startLabel: 'Entrar al Tablero',
    controlsHint:
      'Giroscopio o WASD Inclinar Tablero · Botón A / Espacio Salto · Botón B / K Freno · Botón C / L Polaridad',
    accentColor: '#8b5cf6',
  },
  {
    id: 'tunel',
    num: '05.',
    tabLabel: '05. Túnel Mach',
    shortTag: 'Hiperespacio 3D',
    title: 'Túnel Hiperespacial Mach',
    description:
      'Vuela a toda velocidad por un túnel hexagonal esquivando compuertas con el giroscopio mientras pulverizas cristales con láser A, onda B y escudo C.',
    startLabel: 'Entrar al Túnel',
    controlsHint:
      'Giroscopio o WASD Esquivar · Botón A / Espacio Láser · Botón B / K Onda Sónica · Botón C / L Escudo Fase',
    accentColor: '#ec4899',
  },
  {
    id: 'sumo',
    num: '06.',
    tabLabel: '06. Dojo Sumo',
    shortTag: 'IdeaBoard + Sumo',
    title: 'Dojo Sumo: Duelo IdeaBoard',
    description:
      'Empuja rivales fuera del dohyo usando solo tu IdeaBoard y Sumobot: detecta rivales con el ultrasónico HC-SR04, esquiva bordes con los sensores IR o activa Turbo Embiste con el botón BOOT (IO0).',
    startLabel: 'Entrar al Dojo',
    controlsHint:
      'Sumobot / WASD Mover · BOOT / Botón A / Espacio Turbo Embiste · B / K Esquive 180° · C / L Pulso Radar · P Pausa',
    accentColor: '#f97316',
  },
];

export interface IdeaSenseTelemetry {
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  a: boolean;
  b: boolean;
  c: boolean;
  temp: number;
  light: number;
  dist: number;
  ir: [number, number, number, number];
  hasImu: boolean;
}

export const DEFAULT_TELEMETRY: IdeaSenseTelemetry = {
  ax: 0,
  ay: 0,
  az: 9.8,
  gx: 0,
  gy: 0,
  gz: 0,
  a: false,
  b: false,
  c: false,
  temp: 24.5,
  light: 420,
  dist: -1,
  ir: [0, 0, 0, 0],
  hasImu: false,
};

export interface IdeaPlayCalibration {
  sensitivity: number;
  deadzone: number;
  invertX: boolean;
  invertY: boolean;
  offsetRollDeg: number;
  offsetPitchDeg: number;
}

export const DEFAULT_CALIBRATION: IdeaPlayCalibration = {
  sensitivity: 1.25,
  deadzone: 0.08,
  invertX: false,
  invertY: false,
  offsetRollDeg: 0,
  offsetPitchDeg: 0,
};

export interface ControlInputState {
  x: number;
  y: number;
  a: boolean;
  b: boolean;
  c: boolean;
  rollDeg: number;
  pitchDeg: number;
}

export function clampUnit(v: number): number {
  return Math.max(-1, Math.min(1, v));
}

export function parseIdeaPlayTelemetryLine(line: string): IdeaSenseTelemetry | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const raw = JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
    if (typeof raw !== 'object' || raw === null) return null;
    const num = (k: string, fallback: number) => {
      const val = Number(raw[k]);
      return Number.isFinite(val) ? val : fallback;
    };
    const bool = (k: string) => Boolean(raw[k] === 1 || raw[k] === true);
    const rawIr = Array.isArray(raw.ir) ? raw.ir : [0, 0, 0, 0];
    const normIr = (val: unknown): number => {
      const n = Number(val);
      if (!Number.isFinite(n) || n <= 0) return 0;
      if (n <= 1.05) return Math.min(1, Math.max(0, n));
      if (n <= 1023) return Math.min(1, n / 1023);
      return Math.min(1, n / 65535);
    };
    const ir: [number, number, number, number] = [
      normIr(rawIr[0]),
      normIr(rawIr[1]),
      normIr(rawIr[2]),
      normIr(rawIr[3]),
    ];
    return {
      ax: num('ax', 0),
      ay: num('ay', 0),
      az: num('az', 9.8),
      gx: num('gx', 0),
      gy: num('gy', 0),
      gz: num('gz', 0),
      a: bool('a'),
      b: bool('b'),
      c: bool('c'),
      temp: num('temp', 24.5),
      light: num('light', 420),
      dist: num('dist', -1),
      ir,
      hasImu: Boolean(raw.imu === 1 || raw.imu === true || (Math.abs(num('ax', 0)) + Math.abs(num('ay', 0)) > 0.15)),
    };
  } catch {
    return null;
  }
}

export function computeTiltDegrees(telemetry: IdeaSenseTelemetry): {
  rollDeg: number;
  pitchDeg: number;
} {
  const rollDeg = (Math.atan2(telemetry.ax, Math.max(0.5, Math.hypot(telemetry.ay, telemetry.az))) * 180) / Math.PI;
  const pitchDeg = (Math.atan2(telemetry.ay, Math.max(0.5, Math.hypot(telemetry.ax, telemetry.az))) * 180) / Math.PI;
  return {
    rollDeg: Number(rollDeg.toFixed(1)),
    pitchDeg: Number(pitchDeg.toFixed(1)),
  };
}

function wrapDeltaDegrees(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d < -85) d = -85;
  if (d > 85) d = 85;
  return d;
}

export function normalizeScreenAngle(angle: number | undefined | null): 0 | 90 | 180 | 270 {
  const clean = ((((Math.round(Number(angle || 0) / 90) * 90) % 360) + 360) % 360);
  if (clean === 90) return 90;
  if (clean === 180) return 180;
  if (clean === 270) return 270;
  return 0;
}

export function mapDeviceOrientationToAccel(params: {
  beta: number;
  gamma: number;
  screenAngle?: number;
  baseline?: { rollDeg: number; pitchDeg: number } | null;
}): {
  ax: number;
  ay: number;
  az: number;
  rawRollDeg: number;
  rawPitchDeg: number;
} {
  const orientation = normalizeScreenAngle(params.screenAngle);
  let rawRollDeg = params.gamma;
  let rawPitchDeg = params.beta;

  if (orientation === 90) {
    rawRollDeg = params.beta;
    rawPitchDeg = -params.gamma;
  } else if (orientation === 180) {
    rawRollDeg = -params.gamma;
    rawPitchDeg = -params.beta;
  } else if (orientation === 270) {
    rawRollDeg = -params.beta;
    rawPitchDeg = params.gamma;
  }

  const relRoll = params.baseline
    ? wrapDeltaDegrees(rawRollDeg - params.baseline.rollDeg)
    : Math.max(-85, Math.min(85, rawRollDeg));
  const relPitch = params.baseline
    ? wrapDeltaDegrees(rawPitchDeg - params.baseline.pitchDeg)
    : Math.max(-85, Math.min(85, rawPitchDeg));

  const rollRad = (relRoll * Math.PI) / 180;
  const pitchRad = (relPitch * Math.PI) / 180;
  return {
    ax: Number((Math.sin(rollRad) * 9.8).toFixed(2)),
    ay: Number((Math.sin(pitchRad) * 9.8).toFixed(2)),
    az: Number((Math.cos(rollRad) * Math.cos(pitchRad) * 9.8).toFixed(2)),
    rawRollDeg,
    rawPitchDeg,
  };
}

export function mapDeviceMotionToAccel(params: {
  x: number;
  y: number;
  z: number;
  screenAngle?: number;
}): { ax: number; ay: number; az: number } {
  const orientation = normalizeScreenAngle(params.screenAngle);
  let ax = -params.x;
  let ay = -params.y;

  if (orientation === 90) {
    ax = params.y;
    ay = -params.x;
  } else if (orientation === 180) {
    ax = params.x;
    ay = params.y;
  } else if (orientation === 270) {
    ax = -params.y;
    ay = params.x;
  }

  return {
    ax: Number(ax.toFixed(2)),
    ay: Number(ay.toFixed(2)),
    az: Number(Math.abs(params.z).toFixed(2)),
  };
}

function applyDeadzoneAndSensitivity(raw: number, deadzone: number, sensitivity: number): number {
  const abs = Math.abs(raw);
  if (abs <= deadzone) return 0;
  const normalized = (abs - deadzone) / Math.max(0.05, 1 - deadzone);
  return clampUnit(Math.sign(raw) * normalized * sensitivity);
}

export function computeControlInput(params: {
  telemetry: IdeaSenseTelemetry;
  calibration: IdeaPlayCalibration;
  useImu: boolean;
  keyboardAxes: { x: number; y: number };
  keyboardButtons: { a: boolean; b: boolean; c: boolean };
  padAxes: { x: number; y: number };
  padButtons: { a: boolean; b: boolean; c: boolean };
}): ControlInputState {
  const { rollDeg: rawRoll, pitchDeg: rawPitch } = computeTiltDegrees(params.telemetry);
  const rollDeg = rawRoll - params.calibration.offsetRollDeg;
  const pitchDeg = rawPitch - params.calibration.offsetPitchDeg;

  let imuX = 0;
  let imuY = 0;
  if (params.useImu) {
    imuX = applyDeadzoneAndSensitivity(
      clampUnit(rollDeg / 35),
      params.calibration.deadzone,
      params.calibration.sensitivity,
    );
    imuY = applyDeadzoneAndSensitivity(
      clampUnit(pitchDeg / 35),
      params.calibration.deadzone,
      params.calibration.sensitivity,
    );
    if (params.calibration.invertX) imuX = -imuX;
    if (params.calibration.invertY) imuY = -imuY;
  }

  const x = clampUnit(imuX + params.keyboardAxes.x + params.padAxes.x);
  const y = clampUnit(imuY + params.keyboardAxes.y + params.padAxes.y);

  return {
    x,
    y,
    a: params.telemetry.a || params.keyboardButtons.a || params.padButtons.a,
    b: params.telemetry.b || params.keyboardButtons.b || params.padButtons.b,
    c: params.telemetry.c || params.keyboardButtons.c || params.padButtons.c,
    rollDeg: Number(rollDeg.toFixed(1)),
    pitchDeg: Number(pitchDeg.toFixed(1)),
  };
}

export function formatIdeaPlayMatrixCommand(bits: number[]): string {
  const normalized = Array.from({ length: 25 }, (_, i) => (bits[i] ? '1' : '0')).join('');
  return `M:${normalized}`;
}

export function formatIdeaPlayRgbCommand(r: number, g: number, b: number): string {
  const clamp255 = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `RGB:${clamp255(r)},${clamp255(g)},${clamp255(b)}`;
}

export interface SumoHardwareAssist {
  sonarDetected: boolean;
  sonarDistCm: number;
  driveBoost: number;
  irSteerX: number;
  irEvasion: boolean;
}

export function computeSumoHardwareAssist(telemetry: IdeaSenseTelemetry): SumoHardwareAssist {
  const dist = Number.isFinite(telemetry.dist) ? telemetry.dist : -1;
  const sonarDetected = dist > 0.5 && dist <= 45;
  const driveBoost = sonarDetected ? Math.max(0.25, Math.min(1, (45 - dist) / 30)) : 0;

  const [s1, s2, s3, s4] = telemetry.ir;
  const leftTrig = s1 > 0.6 || s2 > 0.6;
  const rightTrig = s3 > 0.6 || s4 > 0.6;
  const irSteerX = (leftTrig ? 0.55 : 0) + (rightTrig ? -0.55 : 0);
  const irEvasion = leftTrig || rightTrig;

  return {
    sonarDetected,
    sonarDistCm: dist,
    driveBoost: Number(driveBoost.toFixed(2)),
    irSteerX: Number(irSteerX.toFixed(2)),
    irEvasion,
  };
}

export const IDEAPLAY_RECORDS_STORAGE_KEY = 'ideastudio_ideaplay_records_v1';

export type IdeaPlayRecords = Record<IdeaPlayGameId, number>;

export const EMPTY_IDEAPLAY_RECORDS: IdeaPlayRecords = {
  condor: 0,
  escudo: 0,
  drone: 0,
  laberinto: 0,
  tunel: 0,
  sumo: 0,
};

export function loadIdeaPlayRecords(): IdeaPlayRecords {
  try {
    const raw = localStorage.getItem(IDEAPLAY_RECORDS_STORAGE_KEY);
    if (!raw) return { ...EMPTY_IDEAPLAY_RECORDS };
    const parsed = JSON.parse(raw) as Partial<IdeaPlayRecords>;
    return {
      condor: Number(parsed.condor) || 0,
      escudo: Number(parsed.escudo) || 0,
      drone: Number(parsed.drone) || 0,
      laberinto: Number(parsed.laberinto) || 0,
      tunel: Number(parsed.tunel) || 0,
      sumo: Number(parsed.sumo) || 0,
    };
  } catch {
    return { ...EMPTY_IDEAPLAY_RECORDS };
  }
}

export function saveIdeaPlayRecord(
  current: IdeaPlayRecords,
  gameId: IdeaPlayGameId,
  score: number,
): IdeaPlayRecords {
  const cleanScore = Math.max(0, Math.floor(score));
  if (cleanScore <= (current[gameId] || 0)) return current;
  const next: IdeaPlayRecords = { ...current, [gameId]: cleanScore };
  try {
    localStorage.setItem(IDEAPLAY_RECORDS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export const IDEAPLAY_CIRCUITPYTHON_CODE = `# IdeaPlay — Firmware CircuitPython para IdeaBoard + IdeaSense Explorer
# Carga este archivo como code.py desde IdeaStudio o IdeaCode
# Hardware: ESP32 IdeaBoard + IdeaSense (LSM6DS3TR-C 0x6A, HT16K33 0x70, SHT30 0x44, LTR-303 0x29)

import time
import json
import sys
import supervisor
from ideaboard import IdeaBoard
from ideasense import IdeaSense

ib = IdeaBoard()
idea = IdeaSense()

ib.pixel = (0, 180, 120)  # Verde esmeralda: enlace USB activo

def aplicar_matriz(bits):
    if len(bits) != 25:
        return
    for y in range(5):
        for x in range(5):
            idea.matrix[x, y] = 1 if bits[y * 5 + x] == "1" else 0

while True:
    # 1. Leer IMU LSM6DS3TR-C (acelerómetro m/s^2 y giroscopio rad/s)
    ax, ay, az = idea.accel
    gx, gy, gz = idea.gyro

    # 2. Leer botones A, B, C del controlador HT16K33
    held = idea.held
    btn_a = 1 if ("A" in held) else 0
    btn_b = 1 if ("B" in held) else 0
    btn_c = 1 if ("C" in held) else 0

    # 3. Leer sensores ambientales SHT30 y LTR-303
    temp = round(idea.temp, 1)
    light = round(idea.light, 0)

    # 4. Enviar paquete JSON por USB Serial (115200 baud) a IdeaPlay
    paquete = {
        "ax": round(ax, 2),
        "ay": round(ay, 2),
        "az": round(az, 2),
        "gx": round(gx, 2),
        "gy": round(gy, 2),
        "gz": round(gz, 2),
        "a": btn_a,
        "b": btn_b,
        "c": btn_c,
        "temp": temp,
        "light": light
    }
    print(json.dumps(paquete))

    # 5. Recibir feedback visual desde el juego hacia la matriz 5x5 / NeoPixel
    if supervisor.runtime.serial_bytes_available:
        cmd = sys.stdin.readline().strip()
        if cmd.startswith("M:"):
            aplicar_matriz(cmd[2:])
        elif cmd.startswith("RGB:"):
            r, g, b = [int(v) for v in cmd[4:].split(",")]
            ib.pixel = (r, g, b)

    time.sleep(0.025)  # ~40 Hz de telemetría fluida
`;

export const IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE = `# IdeaPlay — Firmware CircuitPython para Solo IdeaBoard + Sumobot (V1 y V2)
# Funciona con IdeaBoard solo (botón BOOT IO0 + NeoPixel) o conectado al Sumobot (HC-SR04, IR, IMU)

import time
import json
import sys
import board
import keypad
import supervisor
from ideaboard import IdeaBoard

ib = IdeaBoard()
ib.pixel = (249, 115, 22)  # Naranja Dojo Sumo

# Botón BOOT integrado en toda IdeaBoard (IO0) -> Turbo Embiste (Botón A)
keys = keypad.Keys((board.IO0,), value_when_pressed=False, pull=True)
boot_pressed = False

# Detección opcional de I2C (IMU LSM6DS3TRC y placa SumoBot v2 0x34)
i2c = None
imu = None
sb_v2 = False
try:
    i2c = board.I2C()
    try:
        from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC
        for addr in (0x6B, 0x6A):
            try:
                imu = LSM6DS3TRC(i2c, address=addr)
                break
            except Exception:
                pass
    except Exception:
        imu = None

    try:
        while not i2c.try_lock():
            pass
        try:
            buf = bytearray(1)
            i2c.writeto_then_readfrom(0x34, bytes([0x10]), buf)
            sb_v2 = (buf[0] == 0x34)
        except Exception:
            sb_v2 = False
        finally:
            i2c.unlock()
    except Exception:
        sb_v2 = False
except Exception:
    i2c = None

# Sensores infrarrojos analógicos SumoBot V1 (si no hay placa V2)
irs_v1 = []
if not sb_v2:
    for pin_name in ("IO36", "IO39", "IO34", "IO35"):
        try:
            irs_v1.append(ib.AnalogIn(getattr(board, pin_name)))
        except Exception:
            pass

# Sensor ultrasónico HC-SR04 (IO25/IO26 o IO26/IO25)
sonar = None
for trig_pin, echo_pin in ((board.IO25, board.IO26), (board.IO26, board.IO25)):
    if sonar is not None:
        break
    try:
        from hcsr04 import HCSR04
        sonar = HCSR04(trig_pin, echo_pin)
    except Exception:
        sonar = None

abuf = bytearray(10)
ultima_dist = 0.0
dist_cm = -1.0

while True:
    ev = keys.events.get()
    if ev:
        if ev.pressed:
            boot_pressed = True
        elif ev.released:
            boot_pressed = False

    ax = ay = gx = gy = gz = 0.0
    az = 9.8
    if imu is not None:
        try:
            ax, ay, az = imu.acceleration
            gx, gy, gz = imu.gyro
        except Exception:
            pass

    ir_vals = [0.0, 0.0, 0.0, 0.0]
    if sb_v2 and i2c is not None:
        try:
            while not i2c.try_lock():
                pass
            try:
                i2c.writeto_then_readfrom(0x34, bytes([0x00]), abuf)
                for i in range(4):
                    raw = abuf[2 * i] | (abuf[2 * i + 1] << 8)
                    ir_vals[i] = round(min(1.0, raw / 1023.0), 2)
            finally:
                i2c.unlock()
        except Exception:
            pass
    elif len(irs_v1) > 0:
        for i, s in enumerate(irs_v1[:4]):
            try:
                ir_vals[i] = round(min(1.0, s.value / 65535.0), 2)
            except Exception:
                pass

    ahora = time.monotonic()
    if sonar is not None and ahora - ultima_dist >= 0.08:
        ultima_dist = ahora
        try:
            d = sonar.dist_cm()
            dist_cm = round(float(d), 1) if d is not None else -1.0
        except Exception:
            dist_cm = -1.0

    paquete = {
        "mode": "sumo",
        "ax": round(ax, 2),
        "ay": round(ay, 2),
        "az": round(az, 2),
        "gx": round(gx, 2),
        "gy": round(gy, 2),
        "gz": round(gz, 2),
        "a": 1 if boot_pressed else 0,
        "b": 0,
        "c": 0,
        "dist": dist_cm,
        "ir": ir_vals,
        "imu": 1 if imu is not None else 0,
    }
    print(json.dumps(paquete))

    if supervisor.runtime.serial_bytes_available:
        cmd = sys.stdin.readline().strip()
        if cmd.startswith("RGB:"):
            try:
                r, g, b = [int(v) for v in cmd[4:].split(",")]
                ib.pixel = (r, g, b)
            except Exception:
                pass

    time.sleep(0.028)  # ~35 Hz de telemetría fluida
`;
