import type { LangCode } from '../blockly/sumobotBlocks';

export const SUMOIA_DEFAULT_MODEL_URL =
  'https://teachablemachine.withgoogle.com/models/xDaPhLJzn/';
export const SUMOIA_TEACHABLE_TRAIN_URL =
  'https://teachablemachine.withgoogle.com/train/image';

export const SUMOIA_BLE_NAME = 'Sumobot';
export const SUMOIA_UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const SUMOIA_UART_TX_CHAR = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';

export const SUMOIA_CLASSES = ['AVANZAR', 'DERECHA', 'IZQUIERDA', 'STOP'] as const;
export type SumoIaCommand = (typeof SUMOIA_CLASSES)[number];

export interface SumoIaPredictionEntry {
  className: string;
  probability: number;
}

export interface NormalizedTeachableUrl {
  baseUrl: string;
  modelJsonUrl: string;
  metadataJsonUrl: string;
}

export interface SumoIaPose {
  x: number;
  y: number;
  headingDeg: number;
}

export interface SumoIaFirmwareOption {
  id: 'ble_basico' | 'pdi_estados' | 'ideasense_matriz';
  filename: string;
  requiresStateMachine: boolean;
  titleEs: string;
  titleEn: string;
  summaryEs: string;
  summaryEn: string;
  code: string;
}

export function normalizeTeachableModelUrl(rawUrl: string): NormalizedTeachableUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('EMPTY_URL');
  }
  const withoutFile = trimmed
    .replace(/\/(model|metadata)\.json$/i, '')
    .replace(/\/+$/, '');

  let parsed: URL;
  try {
    parsed = new URL(withoutFile);
  } catch {
    throw new Error('INVALID_URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('INVALID_PROTOCOL');
  }

  return {
    baseUrl: `${withoutFile}/`,
    modelJsonUrl: `${withoutFile}/model.json`,
    metadataJsonUrl: `${withoutFile}/metadata.json`,
  };
}

export function resolveSumoIaAction(rawClassName: string): SumoIaCommand | null {
  const clean = rawClassName.trim().toUpperCase();
  if (!clean) return null;
  if (clean === 'AVANZAR' || clean === 'ADELANTE' || clean === 'FORWARD') return 'AVANZAR';
  if (clean === 'DERECHA' || clean === 'RIGHT') return 'DERECHA';
  if (clean === 'IZQUIERDA' || clean === 'LEFT') return 'IZQUIERDA';
  if (clean === 'STOP' || clean === 'DETENER' || clean === 'PARAR') return 'STOP';
  return null;
}

export function pickBestSumoPrediction(
  predictions: SumoIaPredictionEntry[],
  minConfidence: number,
  lastSentCommand: SumoIaCommand | null,
): {
  topClass: string;
  topProbability: number;
  resolvedCommand: SumoIaCommand | null;
  meetsThreshold: boolean;
  commandToSend: SumoIaCommand | null;
} {
  if (predictions.length === 0) {
    return {
      topClass: '',
      topProbability: 0,
      resolvedCommand: null,
      meetsThreshold: false,
      commandToSend: null,
    };
  }

  let best = predictions[0];
  for (let i = 1; i < predictions.length; i++) {
    if (predictions[i].probability > best.probability) {
      best = predictions[i];
    }
  }

  const topProb = Math.max(0, Math.min(1, best.probability));
  const resolved = resolveSumoIaAction(best.className);
  const meetsThreshold = topProb >= minConfidence;
  const commandToSend =
    meetsThreshold && resolved && resolved !== lastSentCommand ? resolved : null;

  return {
    topClass: best.className,
    topProbability: topProb,
    resolvedCommand: resolved,
    meetsThreshold,
    commandToSend,
  };
}

export function stepSumoIaArenaPreview(
  pose: SumoIaPose,
  command: SumoIaCommand,
  dtSec: number,
): SumoIaPose {
  const dt = Math.max(0, Math.min(0.1, dtSec));
  let { x, y, headingDeg } = pose;

  if (command === 'AVANZAR') {
    const rad = (headingDeg * Math.PI) / 180;
    x += Math.cos(rad) * 26 * dt;
    y += Math.sin(rad) * 26 * dt;
  } else if (command === 'DERECHA') {
    headingDeg = (headingDeg + 110 * dt) % 360;
  } else if (command === 'IZQUIERDA') {
    headingDeg = (headingDeg - 110 * dt + 360) % 360;
  }

  // Keep preview safely inside the Dojo ring visual radius (36 cm margin inside 45 cm)
  const dist = Math.hypot(x, y);
  if (dist > 34) {
    const scale = 34 / dist;
    x *= scale;
    y *= scale;
  }

  return { x, y, headingDeg };
}

export function getSumoIaClassUi(
  cmd: SumoIaCommand,
  lang: LangCode,
): {
  label: string;
  shortDesc: string;
  ledHex: string;
  badgeClass: string;
} {
  const isEs = lang === 'es';
  switch (cmd) {
    case 'AVANZAR':
      return {
        label: isEs ? 'AVANZAR' : 'AVANZAR (Forward)',
        shortDesc: isEs ? 'Avanza hacia el rival' : 'Drives forward',
        ledHex: '#10b981',
        badgeClass:
          'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200',
      };
    case 'DERECHA':
      return {
        label: isEs ? 'DERECHA' : 'DERECHA (Right)',
        shortDesc: isEs ? 'Gira sobre su eje a la derecha' : 'Turns right',
        ledHex: '#f59e0b',
        badgeClass:
          'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200',
      };
    case 'IZQUIERDA':
      return {
        label: isEs ? 'IZQUIERDA' : 'IZQUIERDA (Left)',
        shortDesc: isEs ? 'Gira sobre su eje a la izquierda' : 'Turns left',
        ledHex: '#0284c7',
        badgeClass:
          'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-200',
      };
    case 'STOP':
      return {
        label: 'STOP',
        shortDesc: isEs ? 'Motores detenidos' : 'Motors stopped',
        ledHex: '#e11d48',
        badgeClass:
          'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200',
      };
  }
}

export const SUMOIA_STATEMACHINE_PY = `"""statemachine — máquina de estados mínima para CircuitPython
Copiar como /lib/statemachine.py en la IdeaBoard.
"""

class StateMachine:
    def __init__(self, initial_state):
        self.current_state = initial_state
        self.state_actions = {}

    def add_state(self, state, action):
        self.state_actions[state] = action

    def step(self):
        if self.current_state not in self.state_actions:
            return
        next_state = self.state_actions[self.current_state]()
        self.current_state = next_state
`;

export const SUMOIA_FIRMWARES: SumoIaFirmwareOption[] = [
  {
    id: 'ble_basico',
    filename: '01_control_ble_basico.py',
    requiresStateMachine: false,
    titleEs: '01 · Control BLE básico',
    titleEn: '01 · Basic BLE Control',
    summaryEs:
      'Ideal para empezar: mueve los motores del Sumobot según el comando recibido (STOP, AVANZAR, DERECHA, IZQUIERDA).',
    summaryEn:
      'Best starter script: drives the Sumobot motors directly from incoming BLE commands (STOP, AVANZAR, DERECHA, IZQUIERDA).',
    code: `"""SumoIA 01 — control BLE básico para Sumobot
Recibe comandos por BLE (STOP, AVANZAR, DERECHA, IZQUIERDA). Nombre BLE: "Sumobot".
"""
import time
import board
from ideaboard import IdeaBoard
from adafruit_ble import BLERadio
from adafruit_ble.services.nordic import UARTService
from adafruit_ble.advertising.standard import ProvideServicesAdvertisement

ib = IdeaBoard()

ble = BLERadio()
ble.name = "Sumobot"
uart = UARTService()
advertisement = ProvideServicesAdvertisement(uart)
ble.start_advertising(advertisement)

comando = "STOP"

def stop():
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0
    ib.pixel = (0, 0, 0)

def avanzar():
    ib.motor_1.throttle = 0.35
    ib.motor_2.throttle = 0.35
    ib.pixel = (0, 255, 0)

def derecha():
    ib.motor_1.throttle = 0.25
    ib.motor_2.throttle = -0.25
    ib.pixel = (255, 180, 0)

def izquierda():
    ib.motor_1.throttle = -0.25
    ib.motor_2.throttle = 0.25
    ib.pixel = (0, 140, 255)

while True:
    if not ble.connected and not ble.advertising:
        ble.start_advertising(advertisement)

    if ble.connected and uart.in_waiting:
        data = uart.readline()
        if data:
            comando = data.decode().strip()
            print(comando)

    if comando == "STOP":
        stop()
    elif comando == "AVANZAR":
        avanzar()
    elif comando == "DERECHA":
        derecha()
    elif comando == "IZQUIERDA":
        izquierda()

    time.sleep(0.02)
`,
  },
  {
    id: 'pdi_estados',
    filename: '02_control_pdi_maquina_estados.py',
    requiresStateMachine: true,
    titleEs: '02 · Máquina de estados + PDI (recto)',
    titleEn: '02 · State Machine + PID (straight)',
    summaryEs:
      'Usa el giroscopio LSM6DS3TR-C para corregir desviaciones cuando el Sumobot avanza. Requiere /lib/statemachine.py.',
    summaryEn:
      'Uses the LSM6DS3TR-C gyroscope to keep the Sumobot driving straight. Requires /lib/statemachine.py.',
    code: `"""SumoIA 02 — máquina de estados + control PDI para Sumobot
Requiere /lib/statemachine.py en la IdeaBoard. Dejar el robot quieto 4s al iniciar.
"""
import time
import board
from ideaboard import IdeaBoard
from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC
from adafruit_ble import BLERadio
from adafruit_ble.services.nordic import UARTService
from adafruit_ble.advertising.standard import ProvideServicesAdvertisement
from statemachine import StateMachine

ib = IdeaBoard()
i2c = board.I2C()
gyro = LSM6DS3TRC(i2c, 0x6b)

ble = BLERadio()
ble.name = "Sumobot"
uart = UARTService()
advertisement = ProvideServicesAdvertisement(uart)
ble.start_advertising(advertisement)

comando = "STOP"
drift = 0
Kp = 0.15
Ki = 0.8
Kd = 0.05
error_anterior = 0
error_integral = 0

def calibrar_gyro(segundos=4):
    print("Calibrando giroscopio...")
    ib.pixel = (255, 0, 0)
    suma = 0
    muestras = 0
    t0 = time.monotonic()
    while time.monotonic() - t0 < segundos:
        g = gyro.gyro[2]
        if abs(g) < 0.05:
            suma += g
            muestras += 1
        time.sleep(0.005)
    ib.pixel = (0, 0, 0)
    return (suma / muestras) if muestras else 0

def reset_pdi():
    global error_anterior, error_integral
    error_anterior = 0
    error_integral = 0

def stop():
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0
    ib.pixel = (0, 0, 0)

def avanzar_recto(vel=0.4):
    global error_anterior, error_integral
    error = gyro.gyro[2] - drift
    error_integral += error
    deriv = error - error_anterior
    corr = Kp * error + Ki * error_integral + Kd * deriv
    corr = max(-0.3, min(0.3, corr))
    ib.motor_1.throttle = max(-1, min(1, vel + corr))
    ib.motor_2.throttle = max(-1, min(1, vel - corr))
    ib.pixel = (0, 255, 0)
    error_anterior = error

def derecha():
    ib.motor_1.throttle = 0.25
    ib.motor_2.throttle = -0.25
    ib.pixel = (255, 180, 0)

def izquierda():
    ib.motor_1.throttle = -0.25
    ib.motor_2.throttle = 0.25
    ib.pixel = (0, 140, 255)

def estado_calibrando():
    global drift
    drift = calibrar_gyro(4)
    return "DESCONECTADO"

def estado_desconectado():
    stop()
    if ble.connected:
        return "STOP"
    return "DESCONECTADO"

def estado_stop():
    stop()
    if not ble.connected:
        return "DESCONECTADO"
    if comando == "AVANZAR":
        reset_pdi()
        return "AVANZAR"
    if comando in ("DERECHA", "IZQUIERDA"):
        return comando
    return "STOP"

def estado_avanzar():
    avanzar_recto()
    if comando in ("STOP", "DERECHA", "IZQUIERDA"):
        return comando
    return "AVANZAR"

def estado_derecha():
    derecha()
    if comando == "AVANZAR":
        reset_pdi()
        return "AVANZAR"
    if comando in ("STOP", "IZQUIERDA"):
        return comando
    return "DERECHA"

def estado_izquierda():
    izquierda()
    if comando == "AVANZAR":
        reset_pdi()
        return "AVANZAR"
    if comando in ("STOP", "DERECHA"):
        return comando
    return "IZQUIERDA"

sm = StateMachine("CALIBRANDO")
sm.add_state("CALIBRANDO", estado_calibrando)
sm.add_state("DESCONECTADO", estado_desconectado)
sm.add_state("STOP", estado_stop)
sm.add_state("AVANZAR", estado_avanzar)
sm.add_state("DERECHA", estado_derecha)
sm.add_state("IZQUIERDA", estado_izquierda)

while True:
    if not ble.connected and not ble.advertising:
        ble.start_advertising(advertisement)
    if ble.connected and uart.in_waiting:
        data = uart.readline()
        if data:
            try:
                comando = data.decode("utf-8").strip()
            except Exception:
                pass
    sm.step()
    time.sleep(0.01)
`,
  },
  {
    id: 'ideasense_matriz',
    filename: '03_sumobot_ideasense.py',
    requiresStateMachine: true,
    titleEs: '03 · Sumobot + matriz 5×5 (IdeaSense)',
    titleEn: '03 · Sumobot + 5×5 Matrix (IdeaSense)',
    summaryEs:
      'Si tu Sumobot monta IdeaSense, dibuja flechas (↑ → ← ✖) en la matriz 5×5 mientras ejecuta cada orden. Requiere /lib/statemachine.py.',
    summaryEn:
      'If your Sumobot carries an IdeaSense shield, renders directional icons (↑ → ← ✖) on the 5×5 LED matrix. Requires /lib/statemachine.py.',
    code: `"""SumoIA 03 — Sumobot con retroalimentación en matriz 5x5 IdeaSense
Requiere /lib/statemachine.py en la IdeaBoard.
"""
import time
from ideaboard import IdeaBoard
from ideasense import IdeaSense
from adafruit_ble import BLERadio
from adafruit_ble.services.nordic import UARTService
from adafruit_ble.advertising.standard import ProvideServicesAdvertisement
from statemachine import StateMachine

ib = IdeaBoard()
idea = IdeaSense()

ble = BLERadio()
ble.name = "Sumobot"
uart = UARTService()
advertisement = ProvideServicesAdvertisement(uart)
ble.start_advertising(advertisement)

comando = "STOP"

def clear_matrix():
    for r in range(5):
        for c in range(5):
            idea.matrix[c, r] = 0

def pixel(x, y):
    if 0 <= x < 5 and 0 <= y < 5:
        idea.matrix[x, y] = 1

def mostrar_stop():
    clear_matrix()
    for p in ((0,0),(1,1),(2,2),(3,3),(4,4),(4,0),(3,1),(1,3),(0,4)):
        pixel(*p)

def mostrar_avanzar():
    clear_matrix()
    for p in ((2,0),(1,1),(2,1),(3,1),(2,2),(2,3),(2,4)):
        pixel(*p)

def mostrar_derecha():
    clear_matrix()
    for p in ((0,2),(1,2),(2,2),(3,2),(3,1),(4,2),(3,3)):
        pixel(*p)

def mostrar_izquierda():
    clear_matrix()
    for p in ((4,2),(3,2),(2,2),(1,2),(1,1),(0,2),(1,3)):
        pixel(*p)

def stop():
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0
    ib.pixel = (0, 0, 0)
    mostrar_stop()

def avanzar():
    ib.motor_1.throttle = 0.5
    ib.motor_2.throttle = 0.5
    ib.pixel = (0, 255, 0)
    mostrar_avanzar()

def derecha():
    ib.motor_1.throttle = 0.4
    ib.motor_2.throttle = -0.4
    ib.pixel = (255, 255, 0)
    mostrar_derecha()

def izquierda():
    ib.motor_1.throttle = -0.4
    ib.motor_2.throttle = 0.4
    ib.pixel = (0, 0, 255)
    mostrar_izquierda()

def estado_stop():
    stop()
    return comando if comando in ("AVANZAR", "DERECHA", "IZQUIERDA") else "STOP"

def estado_avanza():
    avanzar()
    return comando if comando in ("STOP", "DERECHA", "IZQUIERDA") else "AVANZAR"

def estado_derecha():
    derecha()
    return comando if comando in ("STOP", "AVANZAR", "IZQUIERDA") else "DERECHA"

def estado_izquierda():
    izquierda()
    return comando if comando in ("STOP", "AVANZAR", "DERECHA") else "IZQUIERDA"

sm = StateMachine("STOP")
sm.add_state("STOP", estado_stop)
sm.add_state("AVANZAR", estado_avanza)
sm.add_state("DERECHA", estado_derecha)
sm.add_state("IZQUIERDA", estado_izquierda)

while True:
    if not ble.connected and not ble.advertising:
        ble.start_advertising(advertisement)
    if ble.connected and uart.in_waiting:
        data = uart.readline()
        if data:
            try:
                comando = data.decode("utf-8").strip()
            except Exception:
                pass
    sm.step()
    time.sleep(0.05)
`,
  },
];
