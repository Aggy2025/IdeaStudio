import type { LangCode } from '../blockly/sumobotBlocks';

export const SUMO_WEB_BLE_NAME = 'Sumobot_BLE';
export const SUMO_WEB_UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const SUMO_WEB_UART_TX_CHAR = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';

export const SUMO_WEB_COMMANDS = ['F', 'B', 'L', 'R', 'S'] as const;
export type SumoWebCmd = (typeof SUMO_WEB_COMMANDS)[number];

export interface SumoWebPose {
  x: number;
  y: number;
  headingDeg: number;
}

export function clampSumoSpeed(rawSpeed: number): number {
  if (!Number.isFinite(rawSpeed)) return 0.5;
  return Math.round(Math.max(0.1, Math.min(1.0, rawSpeed)) * 100) / 100;
}

export function formatSumoWebPacket(cmd: SumoWebCmd, speed: number): string {
  return `${cmd},${clampSumoSpeed(speed).toFixed(2)}`;
}

export function mapKeyToSumoWebCmd(key: string): SumoWebCmd | null {
  switch (key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      return 'F';
    case 'ArrowDown':
    case 's':
    case 'S':
      return 'B';
    case 'ArrowLeft':
    case 'a':
    case 'A':
      return 'L';
    case 'ArrowRight':
    case 'd':
    case 'D':
      return 'R';
    case ' ':
    case 'Escape':
      return 'S';
    default:
      return null;
  }
}

export function getSumoWebVisualState(
  cmd: SumoWebCmd | null,
  lang: LangCode,
): {
  ledHex: string;
  ledShadow: string;
  label: string;
  shortAction: string;
} {
  const isEs = lang === 'es';
  switch (cmd) {
    case 'F':
      return {
        ledHex: '#22c55e',
        ledShadow: '0 0 22px rgba(34, 197, 94, 0.75)',
        label: isEs ? 'Verde · Avanzando recto' : 'Green · Driving Forward',
        shortAction: isEs ? 'Avanzar' : 'Forward',
      };
    case 'B':
      return {
        ledHex: '#ef4444',
        ledShadow: '0 0 22px rgba(239, 68, 68, 0.75)',
        label: isEs ? 'Rojo · Retrocediendo recto' : 'Red · Reversing',
        shortAction: isEs ? 'Retroceder' : 'Backward',
      };
    case 'L':
      return {
        ledHex: '#06b6d4',
        ledShadow: '0 0 22px rgba(6, 182, 212, 0.75)',
        label: isEs ? 'Cian · Girando 90° izquierda' : 'Cyan · Turning 90° Left',
        shortAction: isEs ? 'Giro izquierda' : 'Turn left',
      };
    case 'R':
      return {
        ledHex: '#06b6d4',
        ledShadow: '0 0 22px rgba(6, 182, 212, 0.75)',
        label: isEs ? 'Cian · Girando 90° derecha' : 'Cyan · Turning 90° Right',
        shortAction: isEs ? 'Giro derecha' : 'Turn right',
      };
    case 'S':
      return {
        ledHex: '#eab308',
        ledShadow: '0 0 22px rgba(234, 179, 8, 0.75)',
        label: isEs ? 'Amarillo · Detenido (STOP)' : 'Yellow · Stopped (STOP)',
        shortAction: 'STOP',
      };
    default:
      return {
        ledHex: '#1e293b',
        ledShadow: 'none',
        label: isEs ? 'En espera · Pulsa una dirección' : 'Idle · Press a direction',
        shortAction: isEs ? 'Listo' : 'Ready',
      };
  }
}

export function stepSumoWebArenaPreview(
  pose: SumoWebPose,
  cmd: SumoWebCmd | null,
  speed: number,
  dtSec: number,
): SumoWebPose {
  const dt = Math.max(0, Math.min(0.1, dtSec));
  const v = clampSumoSpeed(speed);
  let { x, y, headingDeg } = pose;

  if (cmd === 'F') {
    const rad = (headingDeg * Math.PI) / 180;
    x += Math.cos(rad) * 34 * v * dt;
    y += Math.sin(rad) * 34 * v * dt;
  } else if (cmd === 'B') {
    const rad = (headingDeg * Math.PI) / 180;
    x -= Math.cos(rad) * 34 * v * dt;
    y -= Math.sin(rad) * 34 * v * dt;
  } else if (cmd === 'L') {
    headingDeg = (headingDeg - 135 * Math.max(0.35, v) * dt + 360) % 360;
  } else if (cmd === 'R') {
    headingDeg = (headingDeg + 135 * Math.max(0.35, v) * dt) % 360;
  }

  const dist = Math.hypot(x, y);
  if (dist > 34) {
    const scale = 34 / dist;
    x *= scale;
    y *= scale;
  }

  return { x, y, headingDeg };
}

export const SUMOBOT_BLE_PY = `# =========================================================
# SUMOBOT BLE + PDI RECTO + GIROS 90°
# Firmware oficial de Universidad-Cenfotec/Sumobot (sumo_web)
# =========================================================

import time
import board
import math
from ideaboard import IdeaBoard
from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC
from adafruit_ble import BLERadio
from adafruit_ble.services.nordic import UARTService
from adafruit_ble.advertising.standard import ProvideServicesAdvertisement

# =========================================================
# INICIALIZACIÓN
# =========================================================

ib = IdeaBoard()
i2c = board.I2C()
sensor = LSM6DS3TRC(i2c, 0x6b)

RAD_A_GRADOS = 180 / math.pi

ble = BLERadio()
ble.name = "Sumobot_BLE"
uart = UARTService()
advertisement = ProvideServicesAdvertisement(uart)

stop_flag = False

# =========================================================
# LED
# =========================================================

def led(color):
    ib.pixel = color

# =========================================================
# CALIBRAR GIROSCOPIO (SIN ERROR)
# =========================================================

def calibrar_drift(sensor, segundos=4):
    print("Calibrando giroscopio...")
    led((255, 0, 0))
    suma = 0
    muestras = 0
    t0 = time.monotonic()

    while time.monotonic() - t0 < segundos:
        data = sensor.gyro[2]
        if abs(data) < 0.05:
            suma += data
            muestras += 1
        time.sleep(0.005)

    if muestras == 0:
        drift = 0
    else:
        drift = suma / muestras

    print("Drift:", drift)
    led((0, 0, 0))
    return drift

drift = calibrar_drift(sensor, 4)
led((0, 255, 0))
print("Robot listo")

# =========================================================
# STOP
# =========================================================

def stop():
    global stop_flag
    stop_flag = True
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0
    led((255, 255, 0))
    print("STOP")

# =========================================================
# GIRO POR GRADOS
# =========================================================

def girar_grados(grados, velocidad=0.35):
    global drift, stop_flag
    stop_flag = False

    sentido = 1 if grados > 0 else -1
    grados = abs(grados) - 2
    acumulado = 0
    t_anterior = time.monotonic()

    ib.motor_1.throttle = velocidad * sentido
    ib.motor_2.throttle = -velocidad * sentido

    while acumulado < grados:
        if stop_flag:
            break

        t_actual = time.monotonic()
        dt = t_actual - t_anterior
        t_anterior = t_actual

        vel = sensor.gyro[2] - drift
        delta = vel * dt * RAD_A_GRADOS
        acumulado += abs(delta)

        if grados - acumulado < 45:
            ib.motor_1.throttle = 0.18 * sentido
            ib.motor_2.throttle = -0.18 * sentido

        time.sleep(0.005)

    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

# =========================================================
# AVANZAR RECTO CON PDI ORIGINAL
# =========================================================

def avanzar_recto(velocidad, duracion):
    global drift, stop_flag
    stop_flag = False

    t0 = time.monotonic()
    base = abs(velocidad)
    direccion = 1 if velocidad > 0 else -1

    Kp = 0.15
    Ki = 0.8
    Kd = 0.05

    error_anterior = 0
    error_integral = 0

    if velocidad > 0:
        led((0, 255, 0))
    else:
        led((255, 0, 0))

    while time.monotonic() - t0 < duracion:
        if stop_flag:
            break

        if ble.connected and uart.in_waiting:
            raw = uart.readline()
            if raw:
                try:
                    text = raw.decode("utf-8").strip()
                    cmd, vel_str = text.split(",")
                    if cmd.upper() == "S":
                        stop()
                        break
                except:
                    pass

        error = sensor.gyro[2] - drift
        error_integral += error
        error_deriv = error - error_anterior

        correccion = Kp * error + Ki * error_integral + Kd * error_deriv
        correccion = max(-0.3, min(0.3, correccion))

        v1 = base * direccion + correccion
        v2 = base * direccion - correccion

        v1 = max(-1, min(1, v1))
        v2 = max(-1, min(1, v2))

        ib.motor_1.throttle = v1
        ib.motor_2.throttle = v2

        error_anterior = error
        time.sleep(0.01)

    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

# =========================================================
# MOVIMIENTOS
# =========================================================

def forward(vel=0.5):
    print("FORWARD")
    avanzar_recto(vel, 5)

def backward(vel=0.5):
    print("BACKWARD")
    avanzar_recto(-vel, 5)

def left(vel=0.35):
    print("LEFT")
    led((0, 255, 255))
    girar_grados(-90, vel)

def right(vel=0.35):
    print("RIGHT")
    led((0, 255, 255))
    girar_grados(90, vel)

# =========================================================
# BLE LOOP ESTABLE
# =========================================================

print("Esperando BLE")
ble.start_advertising(advertisement)

while True:
    while not ble.connected:
        led((255, 255, 0))
        time.sleep(0.5)
        led((0, 0, 0))
        time.sleep(0.5)

    print("BLE conectado")
    led((0, 255, 0))
    ble.stop_advertising()

    while ble.connected:
        raw = uart.readline()
        if raw:
            try:
                text = raw.decode("utf-8").strip()
                cmd, vel_str = text.split(",")
                vel = float(vel_str)

                if cmd.upper() == "F":
                    forward(vel)
                elif cmd.upper() == "B":
                    backward(vel)
                elif cmd.upper() == "L":
                    left(vel)
                elif cmd.upper() == "R":
                    right(vel)
                elif cmd.upper() == "S":
                    stop()
            except:
                pass

    print("BLE desconectado")
    led((255, 255, 0))
    ble.start_advertising(advertisement)
`;
