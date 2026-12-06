import type { LangCode } from '../blockly/sumobotBlocks';
import { IDEASCRATCH_PRESETS } from './ideascratchPresets';

export interface WorkspaceFile {
  id: string;
  name: string;
  path: string;
  origin: 'local' | 'device';
  language: 'python' | 'markdown' | 'json';
  content: string;
  dirty?: boolean;
  needsFetch?: boolean;
  isBinary?: boolean;
}

export interface BlocklyPreset {
  id: string;
  titleEs: string;
  titleEn: string;
  summaryEs: string;
  summaryEn: string;
  state: Record<string, unknown>;
}

export interface DocChapter {
  id: string;
  titleEs: string;
  titleEn: string;
  subtitleEs: string;
  subtitleEn: string;
  sections: Array<{
    headingEs: string;
    headingEn: string;
    bodyEs: string;
    bodyEn: string;
    code?: string;
    table?: {
      headersEs: string[];
      headersEn: string[];
      rows: string[][];
    };
  }>;
}

export const INITIAL_DEVICE_FILES: WorkspaceFile[] = [
  {
    id: 'device-code-py',
    name: 'code.py',
    path: 'code.py',
    origin: 'device',
    language: 'python',
    content: `# Archivo principal por defecto en IdeaBoard (CIRCUITPY/code.py)
import time
from ideaboard import IdeaBoard

ib = IdeaBoard()
print("IdeaBoard listo! Ejecutando code.py...")

while True:
    ib.pixel = (0, 120, 255)
    print("LED Azul - IdeaBoard OK")
    time.sleep(0.5)
    ib.pixel = (0, 255, 110)
    print("LED Verde - IdeaBoard OK")
    time.sleep(0.5)
`,
  },
  {
    id: 'device-boot-out',
    name: 'boot_out.txt',
    path: 'boot_out.txt',
    origin: 'device',
    language: 'markdown',
    content: `Adafruit CircuitPython 9.2.1 on 2024-10-28; CRCibernetica IdeaBoard with ESP32-WROOM-32E
Board ID:crcibernetica_ideaboard
UID:7C9EBD48A120
`,
  },
  {
    id: 'device-settings-toml',
    name: 'settings.toml',
    path: 'settings.toml',
    origin: 'device',
    language: 'markdown',
    content: `# Configuración de entorno CircuitPython para IdeaBoard
CIRCUITPY_WIFI_SSID = ""
CIRCUITPY_WIFI_PASSWORD = ""
CIRCUITPY_WEB_API_PASSWORD = ""
`,
  },
  {
    id: 'device-lib-ideaboard',
    name: 'ideaboard.py',
    path: 'lib/ideaboard.py',
    origin: 'device',
    language: 'python',
    content: `# Librería oficial CRCibernética IdeaBoard (CIRCUITPY/lib/ideaboard.py)
import board
import pwmio
import analogio
import digitalio

class _DCMotor:
    def __init__(self, a, b):
        self._a = a
        self._b = b
        self._throttle = 0.0

    @property
    def throttle(self):
        return self._throttle

    @throttle.setter
    def throttle(self, value):
        self._throttle = max(-1.0, min(1.0, float(value)))

class IdeaBoard:
    UP = 1
    DOWN = 0

    def __init__(self):
        self.motor_1 = _DCMotor(board.IO12, board.IO14)
        self.motor_2 = _DCMotor(board.IO13, board.IO15)
        self.pixel = (0, 0, 0)
        self.brightness = 0.3

    def AnalogIn(self, pin):
        return analogio.AnalogIn(pin)

    def DigitalIn(self, pin, pull=None):
        di = digitalio.DigitalInOut(pin)
        di.direction = digitalio.Direction.INPUT
        return di

    def DigitalOut(self, pin):
        do = digitalio.DigitalInOut(pin)
        do.direction = digitalio.Direction.OUTPUT
        return do
`,
  },
  {
    id: 'device-lib-hcsr04',
    name: 'hcsr04.py',
    path: 'lib/hcsr04.py',
    origin: 'device',
    language: 'python',
    content: `# Driver sensor ultrasónico HC-SR04 (CIRCUITPY/lib/hcsr04.py)
class HCSR04:
    def __init__(self, trigger_pin, echo_pin, timeout=0.1):
        self.trigger_pin = trigger_pin
        self.echo_pin = echo_pin
        self.timeout = timeout

    def dist_cm(self):
        # Retorna distancia en cm o -1 si no hay eco
        return -1
`,
  },
  {
    id: 'device-lib-ideasense',
    name: 'ideasense.py',
    path: 'lib/ideasense.py',
    origin: 'device',
    language: 'python',
    content: `# Driver módulo IdeaSense Explorer (CIRCUITPY/lib/ideasense.py)
class IdeaSense:
    def __init__(self):
        self.temp = 25.0
        self.humid = 50.0
        self.light = 50.0
        self.pressed = [False, False, False]
        self.accel = [0.0, 0.0, 9.8]
        self.gyro = [0.0, 0.0, 0.0]
`,
  },
  {
    id: 'device-lib-sumobot',
    name: 'sumobot.py',
    path: 'lib/sumobot.py',
    origin: 'device',
    language: 'python',
    content: `# Driver SumoBot v2 (CIRCUITPY/lib/sumobot.py)
class SumoBotV2:
    def __init__(self):
        self.infrared = [0, 0, 0, 0]
        self.detector = 0
        self.led = (0, 0, 0)

    def color(self):
        return (0.33, 0.33, 0.33)
`,
  },
];

export const INITIAL_LOCAL_FILES: WorkspaceFile[] = [
  // ---- Sumobot (Estrategias y Pruebas Principales) ----
  {
    id: 'local-code-py',
    name: 'code.py',
    path: 'Sumobot/code.py',
    origin: 'local',
    language: 'python',
    content: `# Sumobot CENFOTEC — Estrategia Base con 4 IR + Ultrasónico
import board
from ideaboard import IdeaBoard
from time import sleep
from hcsr04 import HCSR04
import random

ib = IdeaBoard()
sonar = HCSR04(board.IO25, board.IO26)

sen1 = ib.AnalogIn(board.IO36)  # Adelante Izquierdo
sen2 = ib.AnalogIn(board.IO39)  # Adelante Derecho
sen3 = ib.AnalogIn(board.IO34)  # Atrás Izquierdo
sen4 = ib.AnalogIn(board.IO35)  # Atrás Derecho
infrarrojos = [sen1, sen2, sen3, sen4]

def arreglo_a_entero(bits):
    valor = 0
    for bit in bits:
        valor = (valor << 1) | bit
    return valor

def leer_sensores(infrarrojos, valor_critico=10000):
    return [int(sen.value < valor_critico) for sen in infrarrojos]

def line_status(infrarrojos, valor_critico=10000):
    return arreglo_a_entero(leer_sensores(infrarrojos, valor_critico))

def forward(t, speed):
    ib.pixel = (0, 255, 110)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = speed
    sleep(t)

def backward(t, speed):
    ib.pixel = (255, 170, 0)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = -speed
    sleep(t)

def spin_left(t, speed):
    ib.pixel = (60, 140, 255)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = speed
    sleep(t)

def stop():
    ib.pixel = (0, 0, 0)
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

th = 10000
while True:
    status = line_status(infrarrojos, th)
    dist = sonar.dist_cm()
    print(f"[DASH] dist={dist} ir={status} fl={sen1.value} fr={sen2.value}")

    if status > 0:
        if status >= 1 and status <= 3:
            # Línea blanca detectada atrás: acelerar adelante
            forward(0.35, 1.0)
        else:
            # Línea blanca adelante: frenar, retroceder y girar
            stop()
            sleep(0.1)
            backward(0.45, 0.6)
            spin_left(0.35, 0.55)
    elif dist > 0 and dist < 38:
        # Oponente detectado: ataque directo
        ib.pixel = (235, 50, 50)
        ib.motor_1.throttle = 0.95
        ib.motor_2.throttle = 0.95
        sleep(0.08)
    else:
        # Patrulla buscando oponente
        forward(0.08, 0.45)
`,
  },
  {
    id: 'local-codigo-inicio',
    name: 'codigo_inicio_boot.py',
    path: 'Sumobot/codigo_inicio_boot.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck — Universidad CENFOTEC
# Código de inicio oficial con botón BOOT (IO0), 4 IR y HC-SR04
import board
import keypad
from ideaboard import IdeaBoard
from time import sleep
from hcsr04 import HCSR04
import random

sonar = HCSR04(board.IO25, board.IO26)
ib = IdeaBoard()
keys = keypad.Keys((board.IO0,), value_when_pressed=False, pull=True)

sen1 = ib.AnalogIn(board.IO36)  # Adelante Izquierdo
sen2 = ib.AnalogIn(board.IO39)  # Adelante Derecho
sen3 = ib.AnalogIn(board.IO34)  # Atrás Izquierdo
sen4 = ib.AnalogIn(board.IO35)  # Atrás Derecho
infrarrojos = [sen1, sen2, sen3, sen4]

def arreglo_a_entero(bits):
    valor = 0
    for bit in bits:
        valor = (valor << 1) | bit
    return valor

def leer_sensores(infrarrojos, valor_critico=10000):
    return [int(sen.value < valor_critico) for sen in infrarrojos]

def line_status(infrarrojos, valor_critico=10000):
    return arreglo_a_entero(leer_sensores(infrarrojos, valor_critico))

def forward(t, speed):
    ib.pixel = (0, 255, 0)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = speed
    sleep(t)

def backward(t, speed):
    ib.pixel = (150, 255, 0)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = -speed
    sleep(t)

def right(t, speed):
    ib.pixel = (50, 55, 100)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = -speed
    sleep(t)

def stop():
    ib.pixel = (0, 0, 0)
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

def randomTurn(t, speed):
    dir = random.choice([-1, 1])
    ib.pixel = (255, 0, 0)
    ib.motor_1.throttle = dir * -speed
    ib.motor_2.throttle = dir * speed
    sleep(t)

def forwardCheck(t, speed, th):
    d = int(t / 0.05)
    for i in range(d):
        status = line_status(infrarrojos, th)
        print(status)
        if status == 0:
            forward(0.08, speed)
        elif status >= 1 and status <= 3:
            forward(0.3, 1.0)
        else:
            stop()
            sleep(0.2)
            backward(0.5, 0.4)
            randomTurn(0.4, 0.4)

def esperar_boton():
    print("Esperando botón BOOT (IO0)...")
    ib.pixel = (255, 100, 0)
    while True:
        event = keys.events.get()
        if event and event.released:
            print("Botón soltado. Iniciando...")
            ib.pixel = (0, 255, 0)
            sleep(0.2)
            ib.pixel = (0, 0, 0)
            return

th = 10000
stop()
esperar_boton()

while True:
    distancia = sonar.dist_cm()
    if distancia > -1 and distancia < 30:
        right(0.08, 0.25)
        forwardCheck(0.2, 0.95, th)
        stop()
        sleep(0.15)
    else:
        stop()
        sleep(0.15)
        right(0.1, 0.25)
    stop()
`,
  },
  {
    id: 'local-prueba-dojo',
    name: 'Prueba_Dojo.py',
    path: 'Sumobot/Prueba_Dojo.py',
    origin: 'local',
    language: 'python',
    content: `# SUMOBOT — MODO PRUEBA DOJO (4 SENSORES IR)
# Universidad CENFOTEC — Fiorella Pérez (solo pruebas)
import board
import keypad
from time import sleep
from ideaboard import IdeaBoard
from hcsr04 import HCSR04

ib = IdeaBoard()
ir_front_left = ib.AnalogIn(board.IO36)
ir_front_right = ib.AnalogIn(board.IO39)
ir_back_left = ib.AnalogIn(board.IO34)
ir_back_right = ib.AnalogIn(board.IO35)

sonar = HCSR04(board.IO25, board.IO26)
keys = keypad.Keys((board.IO0,), value_when_pressed=False, pull=True)

UMBRAL_IR = 10000
DISTANCIA_MANO = 25
VEL = 0.4

def stop():
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0
    ib.pixel = (0, 0, 0)

def forward(speed):
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = speed
    ib.pixel = (0, 255, 0)

def backward(speed, t=0.4):
    ib.pixel = (255, 100, 0)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = -speed
    sleep(t)
    stop()

def turn_random():
    ib.pixel = (0, 0, 255)
    ib.motor_1.throttle = 0.4
    ib.motor_2.throttle = -0.4
    sleep(0.4)
    stop()

def small_forward():
    ib.motor_1.throttle = 0.3
    ib.motor_2.throttle = 0.3
    sleep(0.25)
    stop()

ib.pixel = (255, 0, 0)
print("Esperando botón 0 (BOOT)...")
while True:
    event = keys.events.get()
    if event and event.released:
        break
    sleep(0.05)

sleep(0.3)
ib.pixel = (0, 255, 255)
print("Modo prueba iniciado")

while True:
    fl = ir_front_left.value < UMBRAL_IR
    fr = ir_front_right.value < UMBRAL_IR
    bl = ir_back_left.value < UMBRAL_IR
    br = ir_back_right.value < UMBRAL_IR

    try:
        dist = sonar.dist_cm()
    except RuntimeError:
        dist = -1

    if fl or fr:
        print("Borde delantero detectado")
        backward(0.5)
        turn_random()
        continue

    if bl or br:
        print("Borde trasero detectado")
        small_forward()
        continue

    if dist != -1 and dist < DISTANCIA_MANO:
        print("Objeto detectado:", dist, "cm")
        stop()
        ib.pixel = (255, 0, 255)
        sleep(0.2)
        continue

    forward(VEL)
    sleep(0.05)
`,
  },
  {
    id: 'local-code-scan',
    name: 'code_scan.py',
    path: 'Sumobot/code_scan.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck — Escaneo y ataque con verificación IR
import board
from ideaboard import IdeaBoard
from time import sleep
from hcsr04 import HCSR04
import random

sonar = HCSR04(board.IO25, board.IO26)
ib = IdeaBoard()
sen1 = ib.AnalogIn(board.IO36)
sen2 = ib.AnalogIn(board.IO39)
sen3 = ib.AnalogIn(board.IO34)
sen4 = ib.AnalogIn(board.IO35)
infrarrojos = [sen1, sen2, sen3, sen4]

def arreglo_a_entero(bits):
    valor = 0
    for bit in bits:
        valor = (valor << 1) | bit
    return valor

def leer_sensores(infrarrojos, valor_critico=10000):
    return [int(sen.value < valor_critico) for sen in infrarrojos]

def line_status(infrarrojos, valor_critico=10000):
    return arreglo_a_entero(leer_sensores(infrarrojos, valor_critico))

def forward(t, speed):
    ib.pixel = (0, 255, 0)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = speed
    sleep(t)

def backward(t, speed):
    ib.pixel = (150, 255, 0)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = -speed
    sleep(t)

def right(t, speed):
    ib.pixel = (50, 55, 100)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = -speed
    sleep(t)

def stop():
    ib.pixel = (0, 0, 0)
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

def randomTurn(t, speed):
    dir = random.choice([-1, 1])
    ib.pixel = (255, 0, 0)
    ib.motor_1.throttle = dir * -speed
    ib.motor_2.throttle = dir * speed
    sleep(t)

def forwardCheck(t, speed, th):
    d = int(t / 0.05)
    for i in range(d):
        status = line_status(infrarrojos, th)
        print(status)
        if status == 0:
            forward(0.08, speed)
        elif status >= 1 and status <= 3:
            forward(0.35, 1.0)
        else:
            stop()
            sleep(0.2)
            backward(0.45, 0.35)
            randomTurn(0.4, 0.35)

th = 10000
while True:
    distancia = sonar.dist_cm()
    print(f"dist={distancia}")
    if distancia > -1 and distancia < 30:
        forwardCheck(0.2, 1.0, th)
        stop()
        sleep(0.1)
    else:
        right(0.12, 0.3)
`,
  },
  {
    id: 'local-readme',
    name: 'README.md',
    path: 'Sumobot/README.md',
    origin: 'local',
    language: 'markdown',
    content: `# Kit Sumobot — Universidad CENFOTEC & CRCibernética

Plataforma educativa abierta basada en la placa **IdeaBoard (ESP32)** con **CircuitPython**.

## Mapa de Pines del Sumobot
- **Motor 1 (Izquierdo)**: Driver integrado \`ib.motor_1.throttle\` (-1.0 a 1.0)
- **Motor 2 (Derecho)**: Driver integrado \`ib.motor_2.throttle\` (-1.0 a 1.0)
- **Sensor Ultrasónico HC-SR04**: Trigger \`board.IO25\`, Echo \`board.IO26\`
- **Sensores Infrarrojos (4x Analógicos)**:
  - \`sen1\` Adelante Izquierdo: \`board.IO36\`
  - \`sen2\` Adelante Derecho: \`board.IO39\`
  - \`sen3\` Atrás Izquierdo: \`board.IO34\`
  - \`sen4\` Atrás Derecho: \`board.IO35\`
- **LED NeoPixel RGB**: \`ib.pixel = (R, G, B)\` o \`ib.arcoiris = 0..255\`
- **Botón BOOT**: \`board.IO0\`

## Dimensiones del Dojo Oficial
- Tablero exterior cuadrado: **100 cm × 100 cm** (negro)
- Círculo de combate: **90 cm** diámetro exterior / **80 cm** interior
- Borde blanco reflectivo: **5 cm** de ancho
`,
  },

  // ---- Sumobot/Sensores ----
  {
    id: 'local-4ir',
    name: 'code_4IR.py',
    path: 'Sumobot/Sensores/code_4IR.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck — Universidad CENFOTEC
# Lectura continua de los 4 sensores infrarrojos del Sumobot
import board
from time import sleep
from ideaboard import IdeaBoard

ib = IdeaBoard()

sen1 = ib.AnalogIn(board.IO36)  # Adelante izquierdo
sen2 = ib.AnalogIn(board.IO39)  # Adelante derecho
sen3 = ib.AnalogIn(board.IO34)  # Atrás izquierdo
sen4 = ib.AnalogIn(board.IO35)  # Atrás derecho
infrarrojos = [sen1, sen2, sen3, sen4]

while True:
    for i, sen in enumerate(infrarrojos, start=1):
        print(f"SENSOR {i}: {sen.value}")
    print(f"[DASH] fl={sen1.value} fr={sen2.value} bl={sen3.value} br={sen4.value}")
    print("_________")
    sleep(0.5)
`,
  },
  {
    id: 'local-ir-4bit',
    name: 'code_lecturaIR_4Bit.py',
    path: 'Sumobot/Sensores/code_lecturaIR_4Bit.py',
    origin: 'local',
    language: 'python',
    content: `# Lectura binaria 4-bit de 4 sensores infrarrojos (IO36, IO39, IO34, IO35)
import board
from ideaboard import IdeaBoard
from time import sleep

ib = IdeaBoard()
sen1 = ib.AnalogIn(board.IO36)
sen2 = ib.AnalogIn(board.IO39)
sen3 = ib.AnalogIn(board.IO34)
sen4 = ib.AnalogIn(board.IO35)
infrarrojos = [sen1, sen2, sen3, sen4]

def leer_sensores(lista, umbral=10000):
    return [int(s.value < umbral) for s in lista]

def arreglo_a_entero(bits):
    valor = 0
    for b in bits:
        valor = (valor << 1) | b
    return valor

while True:
    bits = leer_sensores(infrarrojos, 10000)
    estado = arreglo_a_entero(bits)
    print(f"ir_mask={estado} fl={sen1.value} fr={sen2.value} bl={sen3.value} br={sen4.value}")
    if estado == 0:
        ib.pixel = (0, 200, 120)
        ib.motor_1.throttle = 0.4
        ib.motor_2.throttle = 0.4
    else:
        ib.pixel = (255, 60, 60)
        ib.motor_1.throttle = -0.5
        ib.motor_2.throttle = -0.5
        sleep(0.3)
        ib.motor_1.throttle = -0.5
        ib.motor_2.throttle = 0.5
        sleep(0.25)
    sleep(0.06)
`,
  },
  {
    id: 'local-ultrasonic',
    name: 'code_ultrasonic.py',
    path: 'Sumobot/Sensores/code_ultrasonic.py',
    origin: 'local',
    language: 'python',
    content: `# Escaneo con sensor ultrasónico HC-SR04 (Trig=IO25, Echo=IO26)
import board
from ideaboard import IdeaBoard
from hcsr04 import HCSR04
from time import sleep

ib = IdeaBoard()
sonar = HCSR04(board.IO25, board.IO26)

while True:
    dist = sonar.dist_cm()
    print(f"dist={dist}")
    if dist > 0 and dist < 35:
        ib.pixel = (255, 40, 40)
        ib.motor_1.throttle = 0.9
        ib.motor_2.throttle = 0.9
    else:
        ib.pixel = (40, 140, 255)
        ib.motor_1.throttle = -0.35
        ib.motor_2.throttle = 0.35
    sleep(0.08)
`,
  },
  {
    id: 'local-boton0',
    name: 'code_boton0.py',
    path: 'Sumobot/Sensores/code_boton0.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck — Universidad CENFOTEC
# Lectura del botón BOOT conectado en board.IO0 con keypad
import board
import keypad
from time import sleep

keys = keypad.Keys((board.IO0,), value_when_pressed=False, pull=True)

print("Presiona y suelta el botón BOOT...")
while True:
    event = keys.events.get()
    if event:
        if event.released:
            print("Botón BOOT soltado")
    sleep(0.05)
`,
  },

  // ---- Sumobot/Motores_y_LED ----
  {
    id: 'local-test-motores',
    name: 'test_motores.py',
    path: 'Sumobot/Motores_y_LED/test_motores.py',
    origin: 'local',
    language: 'python',
    content: `# Gabriela Urbina Hernández — Universidad CENFOTEC
# Prueba completa de dirección de motores y rutina wiggle
import board
from ideaboard import IdeaBoard
from time import sleep

ib = IdeaBoard()

def stop():
    ib.pixel = (0, 0, 0)
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0
    sleep(0.4)

def forward(t=1, speed=0.5):
    ib.pixel = (0, 255, 0)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = speed
    sleep(t)
    stop()

def backward(t=1, speed=0.5):
    ib.pixel = (255, 255, 0)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = -speed
    sleep(t)
    stop()

def left(t=1, speed=0.5):
    ib.pixel = (0, 0, 255)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = speed
    sleep(t)
    stop()

def right(t=1, speed=0.5):
    ib.pixel = (255, 0, 255)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = -speed
    sleep(t)
    stop()

def wiggle(n=2, t=0.4, speed=0.5):
    for i in range(n):
        left(t, speed)
        right(t, speed)
    stop()

sleep(0.5)
print("Iniciando test de motores...")
forward(0.8, 0.6)
backward(0.8, 0.6)
left(0.6, 0.6)
right(0.6, 0.6)
wiggle(2, 0.35, 0.5)
print("Test finalizado.")
`,
  },
  {
    id: 'local-retroceso',
    name: 'retroceso.py',
    path: 'Sumobot/Motores_y_LED/retroceso.py',
    origin: 'local',
    language: 'python',
    content: `# Movimiento básico de retroceso con indicador NeoPixel azul
from ideaboard import IdeaBoard
from time import sleep

ib = IdeaBoard()

def stop():
    ib.pixel = (0, 0, 0)
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

def backward(t, speed):
    ib.pixel = (0, 0, 255)
    ib.motor_1.throttle = -speed
    ib.motor_2.throttle = -speed
    sleep(t)
    stop()

while True:
    backward(1, 0.8)
    sleep(2)
`,
  },
  {
    id: 'local-pixel',
    name: 'code_pixel.py',
    path: 'Sumobot/Motores_y_LED/code_pixel.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck — Universidad CENFOTEC
# Ejemplo básico del LED RGB NeoPixel integrado
import board
from ideaboard import IdeaBoard
from time import sleep

ib = IdeaBoard()

while True:
    ib.pixel = (0, 100, 255)
    sleep(0.4)
    ib.pixel = (255, 80, 0)
    sleep(0.4)
`,
  },
  {
    id: 'local-set-pixel-to',
    name: 'code_set_pixel_to.py',
    path: 'Sumobot/Motores_y_LED/code_set_pixel_to.py',
    origin: 'local',
    language: 'python',
    content: `# Juan P. Zepeda — C.C.B Reina de Los Ángeles
# Función auxiliar para cambiar el NeoPixel por nombre de color
from ideaboard import IdeaBoard
from time import sleep

ib = IdeaBoard()

def set_pixel_to(color):
    if color == 'ROJO':
        ib.pixel = (255, 0, 0)
    elif color == 'VERDE':
        ib.pixel = (0, 255, 0)
    elif color == 'AZUL':
        ib.pixel = (0, 0, 255)
    elif color == 'NARANJA':
        ib.pixel = (255, 165, 0)
    elif color == 'MORADO':
        ib.pixel = (160, 32, 240)
    elif color == 'CYAN':
        ib.pixel = (0, 255, 255)
    elif color == 'AMARILLO':
        ib.pixel = (255, 255, 0)
    elif color == 'BLANCO':
        ib.pixel = (255, 255, 255)
    else:
        ib.pixel = (0, 0, 0)

while True:
    set_pixel_to('ROJO')
    sleep(0.6)
    set_pixel_to('VERDE')
    sleep(0.6)
    set_pixel_to('AZUL')
    sleep(0.6)
    set_pixel_to('APAGAR')
    sleep(0.4)
`,
  },
  {
    id: 'local-pixel-colores',
    name: 'Pixel_colores.py',
    path: 'Sumobot/Motores_y_LED/Pixel_colores.py',
    origin: 'local',
    language: 'python',
    content: `# Fiorella Pérez López — Universidad CENFOTEC
# Prueba de combinaciones de color y brillo del NeoPixel
from ideaboard import IdeaBoard
import time

ib = IdeaBoard()
ib.brightness = 0.25

colores = [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0), (0, 255, 255), (255, 0, 255)]
nombres = ["rojo", "verde", "azul", "amarillo", "celeste", "lila"]

while True:
    for i, c in enumerate(colores):
        ib.pixel = c
        print(f"Color activo: {nombres[i]}")
        time.sleep(0.5)
`,
  },

  // ---- Sumobot/Control_Avanzado ----
  {
    id: 'local-line-follow',
    name: 'code_line_follow.py',
    path: 'Sumobot/Control_Avanzado/code_line_follow.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck — Seguidor de línea con 2 sensores IR frontales
import board
from ideaboard import IdeaBoard
from time import sleep

ib = IdeaBoard()
sen1 = ib.AnalogIn(board.IO36)  # Frontal izquierdo
sen2 = ib.AnalogIn(board.IO39)  # Frontal derecho

def leer_sensores(lista, valor_critico=10000):
    return [int(sen.value < valor_critico) for sen in lista]

def forward(t, speed):
    ib.pixel = (0, 255, 0)
    ib.motor_1.throttle = speed
    ib.motor_2.throttle = speed
    sleep(t)

def stop():
    ib.pixel = (0, 0, 0)
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

th = 10000
speed = 0.45
corr = 0.15

while True:
    sensores = leer_sensores([sen1, sen2], th)
    izq = sensores[0]
    der = sensores[1]
    print(f"[DASH] ir_l={izq} ir_r={der}")
    if izq == 1 and der == 1:
        forward(0.05, speed)
    elif izq == 1 and der == 0:
        ib.pixel = (0, 140, 255)
        ib.motor_1.throttle = speed + corr
        ib.motor_2.throttle = 0.1
        sleep(0.05)
    elif izq == 0 and der == 1:
        ib.pixel = (255, 140, 0)
        ib.motor_1.throttle = 0.1
        ib.motor_2.throttle = speed + corr
        sleep(0.05)
    else:
        ib.pixel = (180, 0, 255)
        ib.motor_1.throttle = -0.25
        ib.motor_2.throttle = 0.25
        sleep(0.08)
`,
  },
  {
    id: 'local-diagnostic',
    name: 'code_diagnostic.py',
    path: 'Sumobot/Control_Avanzado/code_diagnostic.py',
    origin: 'local',
    language: 'python',
    content: `# Diagnóstico completo de IdeaBoard + Sumobot
import board
from ideaboard import IdeaBoard
from hcsr04 import HCSR04
from time import sleep

ib = IdeaBoard()
sonar = HCSR04(board.IO25, board.IO26)
sen1 = ib.AnalogIn(board.IO36)
sen2 = ib.AnalogIn(board.IO39)
sen3 = ib.AnalogIn(board.IO34)
sen4 = ib.AnalogIn(board.IO35)

for hue in range(0, 256, 32):
    ib.arcoiris = hue
    dist = sonar.dist_cm()
    print(f"dist={dist} fl={sen1.value} fr={sen2.value} bl={sen3.value} br={sen4.value}")
    sleep(0.12)

ib.motor_1.throttle = 0.5
ib.motor_2.throttle = 0.5
sleep(0.5)
ib.motor_1.throttle = 0
ib.motor_2.throttle = 0
ib.pixel = (0, 255, 100)
print("Diagnostico completado")
`,
  },
  {
    id: 'local-gradiente',
    name: 'code_gradiente.py',
    path: 'Sumobot/Control_Avanzado/code_gradiente.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck, Ph.D — Universidad CENFOTEC
# Cálculo de gradiente espacial (Wombling) en matriz 2x2 de sensores IR
import math
import board
from ideaboard import IdeaBoard
from time import sleep

ib = IdeaBoard()
s1 = ib.AnalogIn(board.IO36)
s2 = ib.AnalogIn(board.IO39)
s3 = ib.AnalogIn(board.IO34)
s4 = ib.AnalogIn(board.IO35)

def calc_gradient(v1, v2, v3, v4):
    dx = v4 - v3 + 0.5 * (v3 - v4 + v2 - v1)
    dy = v1 - v3 + 0.5 * (v3 - v4 + v2 - v1)
    mag = math.sqrt(dx * dx + dy * dy)
    ang = math.atan2(dx, dy)
    return [mag, ang]

while True:
    res = calc_gradient(s1.value, s2.value, s3.value, s4.value)
    print(f"[DASH] grad_mag={round(res[0])} grad_ang={res[1]}")
    sleep(0.15)
`,
  },
  {
    id: 'local-pdi',
    name: 'code_PDI.py',
    path: 'Sumobot/Control_Avanzado/code_PDI.py',
    origin: 'local',
    language: 'python',
    content: `# Control PDI con giroscopio LSM6DS3TRC (referencia para placa física)
import time
import board
import math
from ideaboard import IdeaBoard
from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC

ib = IdeaBoard()
i2c = board.I2C()
sensor = LSM6DS3TRC(i2c, 0x6b)
RAD_A_GRADOS = 180 / math.pi

def calibrar_drift(sensor, segundos=2):
    print("Calibrando giroscopio...")
    suma = 0
    muestras = 0
    t0 = time.monotonic()
    while time.monotonic() - t0 < segundos:
        data = sensor.gyro[2]
        if abs(data) < 0.008:
            suma += data
            muestras += 1
        time.sleep(0.005)
    drift = suma / muestras if muestras > 0 else 0
    print(f"Drift promedio: {drift:.4f} rad/s")
    return drift

def straight_move(velocidad, duracion, drift, Kp=0.15, Ki=0.8, Kd=0.05):
    error_acum = 0.0
    error_prev = 0.0
    t0 = time.monotonic()
    t_prev = t0
    while time.monotonic() - t0 < duracion:
        t_now = time.monotonic()
        dt = max(0.001, t_now - t_prev)
        t_prev = t_now
        error = -(sensor.gyro[2] - drift)
        error_acum += error * dt
        deriv = (error - error_prev) / dt
        error_prev = error
        corr = Kp * error + Ki * error_acum + Kd * deriv
        ib.motor_1.throttle = max(-1.0, min(1.0, velocidad - corr))
        ib.motor_2.throttle = max(-1.0, min(1.0, velocidad + corr))
        time.sleep(0.01)
    ib.motor_1.throttle = 0
    ib.motor_2.throttle = 0

drift = calibrar_drift(sensor)
straight_move(0.5, 2.0, drift)
`,
  },
  {
    id: 'local-storage-ir',
    name: 'code_storage_IR.py',
    path: 'Sumobot/Control_Avanzado/code_storage_IR.py',
    origin: 'local',
    language: 'python',
    content: `# Tomás de Camino Beck — Registro continuo de sensores IR a CSV (placa física)
import storage
from ideaboard import IdeaBoard
from time import sleep
import board

ib = IdeaBoard()
sen1 = ib.AnalogIn(board.IO36)
sen2 = ib.AnalogIn(board.IO39)
sen3 = ib.AnalogIn(board.IO34)
sen4 = ib.AnalogIn(board.IO35)
infrarrojos = [sen1, sen2, sen3, sen4]

def guardar_datos(archivo, datos):
    with open(archivo, "a") as f:
        f.write(",".join(str(d) for d in datos) + "\\n")

while True:
    try:
        estado = [sen.value for sen in infrarrojos]
        guardar_datos("datos.csv", estado)
    except RuntimeError as e:
        print("Error al leer el sensor:", e)
    sleep(0.1)
`,
  },

  // ---- IdeaSense_Explorer ----
  {
    id: 'local-explorer-simple',
    name: 'simple_matriz.py',
    path: 'IdeaSense_Explorer/simple_matriz.py',
    origin: 'local',
    language: 'python',
    content: `# IdeaSense Explorer — Matriz LED 5x5 + Sensores y Botones A/B/C
from time import sleep
from ideasense import IdeaSense

idea = IdeaSense()
idea.matrix.fill(0)
idea.matrix.brightness(0.3)
idea.matrix[0, 0] = 1
idea.matrix[4, 4] = 1
idea.matrix[2, 2] = 1

while True:
    print("Temp:", idea.temp, "Humid:", idea.humid, "Light:", idea.light)
    if idea.pressed[0]:
        idea.matrix.fill(1)
    elif idea.pressed[1]:
        idea.matrix.fill(0)
    elif idea.pressed[2]:
        idea.matrix[2, 2] = 1
    sleep(0.1)
`,
  },
  {
    id: 'local-explorer-texto',
    name: 'texto_matriz.py',
    path: 'IdeaSense_Explorer/texto_matriz.py',
    origin: 'local',
    language: 'python',
    content: `# IdeaSense Explorer — Caracteres y texto desplazado 5x5
from time import sleep
from ideasense import IdeaSense

idea = IdeaSense()

_FONT5X5 = {
    ' ': ['00000', '00000', '00000', '00000', '00000'],
    'A': ['01110', '10001', '11111', '10001', '10001'],
    'C': ['01111', '10000', '10000', '10000', '01111'],
    'E': ['11111', '10000', '11110', '10000', '11111'],
    'H': ['10001', '10001', '11111', '10001', '10001'],
    'I': ['11111', '00100', '00100', '00100', '11111'],
    'L': ['10000', '10000', '10000', '10000', '11111'],
    'O': ['01110', '10001', '10001', '10001', '01110'],
}

def _show_char(matrix, ch):
    bm = _FONT5X5.get(str(ch).upper(), _FONT5X5[' '])
    for y in range(5):
        for x in range(5):
            matrix[x, y] = 1 if bm[y][x] == '1' else 0

def _scroll_text(matrix, text, speed):
    text = str(text).upper()
    cols = []
    for ch in text:
        bm = _FONT5X5.get(ch, _FONT5X5[' '])
        for c in range(5):
            cols.append([1 if bm[r][c] == '1' else 0 for r in range(5)])
        cols.append([0, 0, 0, 0, 0])
    pad = [[0, 0, 0, 0, 0]] * 5
    stream = pad + cols + pad
    for offset in range(len(stream) - 4):
        for x in range(5):
            for y in range(5):
                matrix[x, y] = stream[offset + x][y]
        sleep(speed)

_show_char(idea.matrix, 'A')
sleep(1)
_scroll_text(idea.matrix, 'HOLA', 0.08)
idea.matrix.fill(0)
`,
  },
  {
    id: 'local-explorer-clima',
    name: 'clima_botones.py',
    path: 'IdeaSense_Explorer/clima_botones.py',
    origin: 'local',
    language: 'python',
    content: `# IdeaSense Explorer — Estación meteorológica con botones A/B
from time import sleep
from ideasense import IdeaSense

idea = IdeaSense()
idea.matrix.fill(0)

while True:
    if idea.pressed[0]:
        print("Temp:", idea.temp, "C")
        idea.matrix.fill(1)
    if idea.pressed[1]:
        print("Humid:", idea.humid, "%")
        idea.matrix.fill(0)
    sleep(0.1)
`,
  },
  {
    id: 'local-explorer-acel',
    name: 'puntero_acelerometro.py',
    path: 'IdeaSense_Explorer/puntero_acelerometro.py',
    origin: 'local',
    language: 'python',
    content: `# IdeaSense Explorer — Puntero de inclinación con acelerómetro
from time import sleep
from ideasense import IdeaSense

idea = IdeaSense()

while True:
    x = idea.accel[0]
    y = idea.accel[1]
    if x > 7:
        _pat = [[0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [1, 1, 1, 1, 1], [0, 0, 0, 1, 0], [0, 0, 1, 0, 0]]
        for _r in range(5):
            for _c in range(5):
                idea.matrix[_c, _r] = _pat[_r][_c]
    elif x < -7:
        _pat = [[0, 0, 1, 0, 0], [0, 1, 0, 0, 0], [1, 1, 1, 1, 1], [0, 1, 0, 0, 0], [0, 0, 1, 0, 0]]
        for _r in range(5):
            for _c in range(5):
                idea.matrix[_c, _r] = _pat[_r][_c]
    elif y > 7:
        _pat = [[0, 0, 1, 0, 0], [0, 1, 1, 1, 0], [1, 0, 1, 0, 1], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0]]
        for _r in range(5):
            for _c in range(5):
                idea.matrix[_c, _r] = _pat[_r][_c]
    else:
        _pat = [[1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 0, 0, 0, 1], [1, 1, 1, 1, 1]]
        for _r in range(5):
            for _c in range(5):
                idea.matrix[_c, _r] = _pat[_r][_c]
    sleep(0.1)
`,
  },

  // ---- Sumobot_v2 ----
  {
    id: 'local-sumov2-ir-led',
    name: 'sumov2_ir_led.py',
    path: 'Sumobot_v2/sumov2_ir_led.py',
    origin: 'local',
    language: 'python',
    content: `# SumoBot v2 (CH32V003) — Lectura de sensores IR y LED RGB frontal
from time import sleep
from sumobot import SumoBotV2

sumo = SumoBotV2()

while True:
    print("IR:", sumo.infrared[0], sumo.infrared[1], sumo.infrared[2], sumo.infrared[3])
    print("Detector luz:", sumo.detector)
    sumo.led = (0, 200, 255)
    sleep(0.4)
    sumo.led = (255, 60, 0)
    sleep(0.4)
`,
  },
  {
    id: 'local-sumov2-color',
    name: 'sumov2_color.py',
    path: 'Sumobot_v2/sumov2_color.py',
    origin: 'local',
    language: 'python',
    content: `# SumoBot v2 — Lectura de color RGB normalizado
from time import sleep
from sumobot import SumoBotV2

sumo = SumoBotV2()

while True:
    color = list(sumo.color())
    print("Color RGB:", color)
    sleep(0.25)
`,
  },
];

export const BLOCKLY_PRESETS: BlocklyPreset[] = [
  {
    id: 'sumo_patrol_attack',
    titleEs: 'Sumobot: Patrulla, Borde Blanco y Ataque (code.py)',
    titleEn: 'Sumobot: Patrol, White Line & Attack (code.py)',
    summaryEs: 'Evita la línea blanca del dojo con los 4 IR y embiste cuando el ultrasónico detecta oponente.',
    summaryEn: 'Stays inside the dojo ring using 4 IR sensors and charges when ultrasonic detects an opponent.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'root_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'dashboard_send_metric',
                  id: 'tel_dist',
                  inputs: {
                    LABEL: { shadow: { type: 'text', fields: { TEXT: 'dist' } } },
                    VALUE: { block: { type: 'sumo_ultrasonic_cm', id: 'u1' } },
                  },
                  next: {
                    block: {
                      type: 'controls_if',
                      id: 'main_if',
                      extraState: { elseIfCount: 1, hasElse: true },
                      inputs: {
                        IF0: {
                          block: {
                            type: 'sumo_ir_on_white',
                            id: 'ir_chk',
                            inputs: {
                              THRESHOLD: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                            },
                          },
                        },
                        DO0: {
                          block: {
                            type: 'ib_pixel_rgb',
                            id: 'pix_warn',
                            inputs: {
                              R: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                              G: { shadow: { type: 'math_number', fields: { NUM: 160 } } },
                              B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                            },
                            next: {
                              block: {
                                type: 'sumo_move',
                                id: 'mv_back',
                                fields: { DIR: 'backward' },
                                inputs: {
                                  SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.65 } } },
                                },
                                next: {
                                  block: {
                                    type: 'ib_sleep',
                                    id: 'sl_back',
                                    inputs: {
                                      SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.4 } } },
                                    },
                                    next: {
                                      block: {
                                        type: 'sumo_move',
                                        id: 'mv_turn',
                                        fields: { DIR: 'left' },
                                        inputs: {
                                          SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.55 } } },
                                        },
                                        next: {
                                          block: {
                                            type: 'ib_sleep',
                                            id: 'sl_turn',
                                            inputs: {
                                              SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.35 } } },
                                            },
                                          },
                                        },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                        IF1: {
                          block: {
                            type: 'logic_operation',
                            id: 'cmp_and',
                            fields: { OP: 'AND' },
                            inputs: {
                              A: {
                                block: {
                                  type: 'logic_compare',
                                  id: 'cmp_gt0',
                                  fields: { OP: 'GT' },
                                  inputs: {
                                    A: { block: { type: 'sumo_ultrasonic_cm', id: 'u2' } },
                                    B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                                  },
                                },
                              },
                              B: {
                                block: {
                                  type: 'logic_compare',
                                  id: 'cmp_lt38',
                                  fields: { OP: 'LT' },
                                  inputs: {
                                    A: { block: { type: 'sumo_ultrasonic_cm', id: 'u3' } },
                                    B: { shadow: { type: 'math_number', fields: { NUM: 38 } } },
                                  },
                                },
                              },
                            },
                          },
                        },
                        DO1: {
                          block: {
                            type: 'ib_pixel_rgb',
                            id: 'pix_atk',
                            inputs: {
                              R: { shadow: { type: 'math_number', fields: { NUM: 235 } } },
                              G: { shadow: { type: 'math_number', fields: { NUM: 45 } } },
                              B: { shadow: { type: 'math_number', fields: { NUM: 45 } } },
                            },
                            next: {
                              block: {
                                type: 'sumo_move',
                                id: 'mv_atk',
                                fields: { DIR: 'forward' },
                                inputs: {
                                  SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.95 } } },
                                },
                                next: {
                                  block: {
                                    type: 'ib_sleep',
                                    id: 'sl_atk',
                                    inputs: {
                                      SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.08 } } },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                        ELSE: {
                          block: {
                            type: 'ib_pixel_rgb',
                            id: 'pix_patrol',
                            inputs: {
                              R: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                              G: { shadow: { type: 'math_number', fields: { NUM: 210 } } },
                              B: { shadow: { type: 'math_number', fields: { NUM: 130 } } },
                            },
                            next: {
                              block: {
                                type: 'sumo_move',
                                id: 'mv_patrol',
                                fields: { DIR: 'forward' },
                                inputs: {
                                  SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.45 } } },
                                },
                                next: {
                                  block: {
                                    type: 'ib_sleep',
                                    id: 'sl_patrol',
                                    inputs: {
                                      SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.08 } } },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'sumo_prueba_dojo',
    titleEs: 'Prueba Segura de Dojo (Prueba_Dojo.py)',
    titleEn: 'Safe Dojo Test Mode (Prueba_Dojo.py)',
    summaryEs: 'Retrocede en borde frontal, avanza en borde trasero y se detiene frente a la mano (< 25 cm).',
    summaryEn: 'Backs away from front ring, nudges forward on rear ring, and pauses when detecting an object.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'pd_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'controls_if',
                  id: 'pd_if',
                  extraState: { elseIfCount: 2, hasElse: true },
                  inputs: {
                    IF0: {
                      block: {
                        type: 'logic_operation',
                        id: 'pd_front_or',
                        fields: { OP: 'OR' },
                        inputs: {
                          A: {
                            block: {
                              type: 'logic_compare',
                              id: 'pd_fl',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ir_value', id: 'pd_s1', fields: { SENSOR: 'sen1' } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                              },
                            },
                          },
                          B: {
                            block: {
                              type: 'logic_compare',
                              id: 'pd_fr',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ir_value', id: 'pd_s2', fields: { SENSOR: 'sen2' } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                              },
                            },
                          },
                        },
                      },
                    },
                    DO0: {
                      block: {
                        type: 'ib_pixel_rgb',
                        id: 'pd_pix_f',
                        inputs: {
                          R: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                          G: { shadow: { type: 'math_number', fields: { NUM: 100 } } },
                          B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                        },
                        next: {
                          block: {
                            type: 'sumo_move',
                            id: 'pd_back',
                            fields: { DIR: 'backward' },
                            inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.5 } } } },
                            next: {
                              block: {
                                type: 'ib_sleep',
                                id: 'pd_sl1',
                                inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.4 } } } },
                                next: {
                                  block: {
                                    type: 'sumo_move',
                                    id: 'pd_turn',
                                    fields: { DIR: 'right' },
                                    inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.45 } } } },
                                    next: {
                                      block: {
                                        type: 'ib_sleep',
                                        id: 'pd_sl2',
                                        inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.35 } } } },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                    IF1: {
                      block: {
                        type: 'logic_operation',
                        id: 'pd_back_or',
                        fields: { OP: 'OR' },
                        inputs: {
                          A: {
                            block: {
                              type: 'logic_compare',
                              id: 'pd_bl',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ir_value', id: 'pd_s3', fields: { SENSOR: 'sen3' } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                              },
                            },
                          },
                          B: {
                            block: {
                              type: 'logic_compare',
                              id: 'pd_br',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ir_value', id: 'pd_s4', fields: { SENSOR: 'sen4' } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                              },
                            },
                          },
                        },
                      },
                    },
                    DO1: {
                      block: {
                        type: 'sumo_move',
                        id: 'pd_fwd_esc',
                        fields: { DIR: 'forward' },
                        inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.4 } } } },
                        next: {
                          block: {
                            type: 'ib_sleep',
                            id: 'pd_sl3',
                            inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.25 } } } },
                          },
                        },
                      },
                    },
                    IF2: {
                      block: {
                        type: 'logic_operation',
                        id: 'pd_hand',
                        fields: { OP: 'AND' },
                        inputs: {
                          A: {
                            block: {
                              type: 'logic_compare',
                              id: 'pd_u1',
                              fields: { OP: 'GT' },
                              inputs: {
                                A: { block: { type: 'sumo_ultrasonic_cm', id: 'pd_us1' } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                              },
                            },
                          },
                          B: {
                            block: {
                              type: 'logic_compare',
                              id: 'pd_u2',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ultrasonic_cm', id: 'pd_us2' } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 25 } } },
                              },
                            },
                          },
                        },
                      },
                    },
                    DO2: {
                      block: {
                        type: 'sumo_stop',
                        id: 'pd_stp',
                        next: {
                          block: {
                            type: 'ib_pixel_rgb',
                            id: 'pd_mag',
                            inputs: {
                              R: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                              G: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                              B: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                            },
                          },
                        },
                      },
                    },
                    ELSE: {
                      block: {
                        type: 'ib_pixel_rgb',
                        id: 'pd_ok',
                        inputs: {
                          R: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                          G: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                          B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                        },
                        next: {
                          block: {
                            type: 'sumo_move',
                            id: 'pd_cruise',
                            fields: { DIR: 'forward' },
                            inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.4 } } } },
                          },
                        },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'ib_sleep',
                      id: 'pd_tick',
                      inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.05 } } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'sumo_radar_spin',
    titleEs: 'Escaneo Circular 360° (code_scan.py)',
    titleEn: '360° Radar Scan & Charge (code_scan.py)',
    summaryEs: 'Gira sobre su eje escaneando con el sensor HC-SR04 y ataca al encontrar objetivo.',
    summaryEn: 'Spins in place scanning with HC-SR04 and charges upon target lock.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'radar_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'controls_if',
                  id: 'radar_if',
                  extraState: { hasElse: true },
                  inputs: {
                    IF0: {
                      block: {
                        type: 'logic_operation',
                        id: 'radar_and',
                        fields: { OP: 'AND' },
                        inputs: {
                          A: {
                            block: {
                              type: 'logic_compare',
                              id: 'r_gt',
                              fields: { OP: 'GT' },
                              inputs: {
                                A: { block: { type: 'sumo_ultrasonic_cm', id: 'ru1' } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                              },
                            },
                          },
                          B: {
                            block: {
                              type: 'logic_compare',
                              id: 'r_lt',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ultrasonic_cm', id: 'ru2' } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 42 } } },
                              },
                            },
                          },
                        },
                      },
                    },
                    DO0: {
                      block: {
                        type: 'ib_pixel_rgb',
                        id: 'r_pix_atk',
                        inputs: {
                          R: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                          G: { shadow: { type: 'math_number', fields: { NUM: 40 } } },
                          B: { shadow: { type: 'math_number', fields: { NUM: 40 } } },
                        },
                        next: {
                          block: {
                            type: 'sumo_move',
                            id: 'r_fwd',
                            fields: { DIR: 'forward' },
                            inputs: {
                              SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.9 } } },
                            },
                          },
                        },
                      },
                    },
                    ELSE: {
                      block: {
                        type: 'ib_pixel_rgb',
                        id: 'r_pix_scan',
                        inputs: {
                          R: { shadow: { type: 'math_number', fields: { NUM: 40 } } },
                          G: { shadow: { type: 'math_number', fields: { NUM: 150 } } },
                          B: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                        },
                        next: {
                          block: {
                            type: 'sumo_move',
                            id: 'r_spin',
                            fields: { DIR: 'right' },
                            inputs: {
                              SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.35 } } },
                            },
                          },
                        },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'dashboard_send_metric',
                      id: 'r_tel',
                      inputs: {
                        LABEL: { shadow: { type: 'text', fields: { TEXT: 'dist' } } },
                        VALUE: { block: { type: 'sumo_ultrasonic_cm', id: 'ru3' } },
                      },
                      next: {
                        block: {
                          type: 'ib_sleep',
                          id: 'r_sl',
                          inputs: {
                            SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.08 } } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'sumo_test_motores',
    titleEs: 'Test de Motores y Zigzag (test_motores.py)',
    titleEn: 'Motors & Wiggle Calibration (test_motores.py)',
    summaryEs: 'Secuencia de calibración: adelante, atrás, giro izquierda/derecha y pausa con NeoPixel.',
    summaryEn: 'Calibration sequence: forward, backward, left/right turns and stop with NeoPixel.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'tm_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'ib_pixel_rgb',
                  id: 'tm_p1',
                  inputs: {
                    R: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                    G: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                    B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  },
                  next: {
                    block: {
                      type: 'sumo_move',
                      id: 'tm_f',
                      fields: { DIR: 'forward' },
                      inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.6 } } } },
                      next: {
                        block: {
                          type: 'ib_sleep',
                          id: 'tm_s1',
                          inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.8 } } } },
                          next: {
                            block: {
                              type: 'ib_pixel_rgb',
                              id: 'tm_p2',
                              inputs: {
                                R: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                                G: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                              },
                              next: {
                                block: {
                                  type: 'sumo_move',
                                  id: 'tm_b',
                                  fields: { DIR: 'backward' },
                                  inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.6 } } } },
                                  next: {
                                    block: {
                                      type: 'ib_sleep',
                                      id: 'tm_s2',
                                      inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.8 } } } },
                                      next: {
                                        block: {
                                          type: 'sumo_move',
                                          id: 'tm_l',
                                          fields: { DIR: 'left' },
                                          inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.55 } } } },
                                          next: {
                                            block: {
                                              type: 'ib_sleep',
                                              id: 'tm_s3',
                                              inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.5 } } } },
                                              next: {
                                                block: {
                                                  type: 'sumo_move',
                                                  id: 'tm_r',
                                                  fields: { DIR: 'right' },
                                                  inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.55 } } } },
                                                  next: {
                                                    block: {
                                                      type: 'ib_sleep',
                                                      id: 'tm_s4',
                                                      inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.5 } } } },
                                                      next: {
                                                        block: {
                                                          type: 'sumo_stop',
                                                          id: 'tm_stp',
                                                          next: {
                                                            block: {
                                                              type: 'ib_sleep',
                                                              id: 'tm_s5',
                                                              inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.8 } } } },
                                                            },
                                                          },
                                                        },
                                                      },
                                                    },
                                                  },
                                                },
                                              },
                                            },
                                          },
                                        },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'sumo_line_follow',
    titleEs: 'Seguidor de Línea Frontal (code_line_follow.py)',
    titleEn: 'Front IR Line Follower (code_line_follow.py)',
    summaryEs: 'Usa los sensores IR frontales (IO36 y IO39) para seguir o corregir trayectoria sobre línea.',
    summaryEn: 'Uses front IR sensors (IO36 & IO39) to steer along a ring or track line.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'lf_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'controls_if',
                  id: 'lf_if',
                  extraState: { elseIfCount: 2, hasElse: true },
                  inputs: {
                    IF0: {
                      block: {
                        type: 'logic_operation',
                        id: 'lf_both',
                        fields: { OP: 'AND' },
                        inputs: {
                          A: {
                            block: {
                              type: 'logic_compare',
                              id: 'lf_a1',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ir_value', id: 'lf_s1', fields: { SENSOR: 'sen1' } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                              },
                            },
                          },
                          B: {
                            block: {
                              type: 'logic_compare',
                              id: 'lf_a2',
                              fields: { OP: 'LT' },
                              inputs: {
                                A: { block: { type: 'sumo_ir_value', id: 'lf_s2', fields: { SENSOR: 'sen2' } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                              },
                            },
                          },
                        },
                      },
                    },
                    DO0: {
                      block: {
                        type: 'sumo_move',
                        id: 'lf_fwd',
                        fields: { DIR: 'forward' },
                        inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.45 } } } },
                      },
                    },
                    IF1: {
                      block: {
                        type: 'logic_compare',
                        id: 'lf_l_only',
                        fields: { OP: 'LT' },
                        inputs: {
                          A: { block: { type: 'sumo_ir_value', id: 'lf_s3', fields: { SENSOR: 'sen1' } } },
                          B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                        },
                      },
                    },
                    DO1: {
                      block: {
                        type: 'sumo_move',
                        id: 'lf_corr_r',
                        fields: { DIR: 'right' },
                        inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.35 } } } },
                      },
                    },
                    IF2: {
                      block: {
                        type: 'logic_compare',
                        id: 'lf_r_only',
                        fields: { OP: 'LT' },
                        inputs: {
                          A: { block: { type: 'sumo_ir_value', id: 'lf_s4', fields: { SENSOR: 'sen2' } } },
                          B: { shadow: { type: 'math_number', fields: { NUM: 10000 } } },
                        },
                      },
                    },
                    DO2: {
                      block: {
                        type: 'sumo_move',
                        id: 'lf_corr_l',
                        fields: { DIR: 'left' },
                        inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.35 } } } },
                      },
                    },
                    ELSE: {
                      block: {
                        type: 'sumo_move',
                        id: 'lf_seek',
                        fields: { DIR: 'forward' },
                        inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.3 } } } },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'ib_sleep',
                      id: 'lf_sl',
                      inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.06 } } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'sumo_monitor_4ir',
    titleEs: 'Monitor 4 Sensores IR + Graficador (code_4IR.py)',
    titleEn: '4 IR Sensor Telemetry & Plotter (code_4IR.py)',
    summaryEs: 'Envía las lecturas analógicas FL, FR, BL y BR en tiempo real al Tablero y Graficador.',
    summaryEn: 'Streams FL, FR, BL and BR analog IR readings live to Dashboard and Serial Plotter.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'm4_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'dashboard_send_metric',
                  id: 'm4_fl',
                  inputs: {
                    LABEL: { shadow: { type: 'text', fields: { TEXT: 'fl' } } },
                    VALUE: { block: { type: 'sumo_ir_value', id: 'm4_s1', fields: { SENSOR: 'sen1' } } },
                  },
                  next: {
                    block: {
                      type: 'dashboard_send_metric',
                      id: 'm4_fr',
                      inputs: {
                        LABEL: { shadow: { type: 'text', fields: { TEXT: 'fr' } } },
                        VALUE: { block: { type: 'sumo_ir_value', id: 'm4_s2', fields: { SENSOR: 'sen2' } } },
                      },
                      next: {
                        block: {
                          type: 'dashboard_send_metric',
                          id: 'm4_bl',
                          inputs: {
                            LABEL: { shadow: { type: 'text', fields: { TEXT: 'bl' } } },
                            VALUE: { block: { type: 'sumo_ir_value', id: 'm4_s3', fields: { SENSOR: 'sen3' } } },
                          },
                          next: {
                            block: {
                              type: 'dashboard_send_metric',
                              id: 'm4_br',
                              inputs: {
                                LABEL: { shadow: { type: 'text', fields: { TEXT: 'br' } } },
                                VALUE: { block: { type: 'sumo_ir_value', id: 'm4_s4', fields: { SENSOR: 'sen4' } } },
                              },
                              next: {
                                block: {
                                  type: 'ib_sleep',
                                  id: 'm4_sl',
                                  inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.2 } } } },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'ideaboard_rainbow_button',
    titleEs: 'IdeaBoard: Arcoíris NeoPixel + Botón BOOT (code_boton0.py)',
    titleEn: 'IdeaBoard: NeoPixel Rainbow + BOOT Button',
    summaryEs: 'Cambia el color del LED integrado y activa los motores al presionar BOOT.',
    summaryEn: 'Cycles the onboard RGB LED and engages motors when BOOT is pressed.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'rb_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'controls_if',
                  id: 'rb_if',
                  extraState: { hasElse: true },
                  inputs: {
                    IF0: { block: { type: 'ib_boot_pressed', id: 'rb_btn' } },
                    DO0: {
                      block: {
                        type: 'ib_pixel_rainbow',
                        id: 'rb_hue',
                        inputs: {
                          HUE: {
                            block: {
                              type: 'math_random_int',
                              id: 'rb_rnd',
                              inputs: {
                                FROM: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                                TO: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                              },
                            },
                          },
                        },
                        next: {
                          block: {
                            type: 'sumo_move',
                            id: 'rb_go',
                            fields: { DIR: 'forward' },
                            inputs: {
                              SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.5 } } },
                            },
                          },
                        },
                      },
                    },
                    ELSE: {
                      block: {
                        type: 'sumo_stop',
                        id: 'rb_stop',
                        next: {
                          block: {
                            type: 'ib_pixel_rgb',
                            id: 'rb_idle',
                            inputs: {
                              R: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                              G: { shadow: { type: 'math_number', fields: { NUM: 160 } } },
                              B: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                            },
                          },
                        },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'ib_sleep',
                      id: 'rb_sleep',
                      inputs: {
                        SECONDS: { shadow: { type: 'math_number', fields: { NUM: 0.1 } } },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'ideaboard_retroceso_seguro',
    titleEs: 'Retroceso Básico y Parada Segura (retroceso.py)',
    titleEn: 'Basic Reverse & Safe Stop (retroceso.py)',
    summaryEs: 'Enciende el NeoPixel en azul, retrocede 1 segundo y detiene ambos motores.',
    summaryEn: 'Lights NeoPixel blue, reverses for 1 second and stops both motors.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'ib_forever',
            id: 'ret_forever',
            x: 36,
            y: 36,
            inputs: {
              DO: {
                block: {
                  type: 'ib_pixel_rgb',
                  id: 'ret_pix',
                  inputs: {
                    R: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                    G: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                    B: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                  },
                  next: {
                    block: {
                      type: 'sumo_move',
                      id: 'ret_mv',
                      fields: { DIR: 'backward' },
                      inputs: { SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.8 } } } },
                      next: {
                        block: {
                          type: 'ib_sleep',
                          id: 'ret_s1',
                          inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
                          next: {
                            block: {
                              type: 'sumo_stop',
                              id: 'ret_stp',
                              next: {
                                block: {
                                  type: 'ib_sleep',
                                  id: 'ret_s2',
                                  inputs: { SECONDS: { shadow: { type: 'math_number', fields: { NUM: 2 } } } },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  ...IDEASCRATCH_PRESETS,
];

export const SUMOBOT_DOCS: DocChapter[] = [
  {
    id: 'conexiones',
    titleEs: '01. Conexiones y Pines del Sumobot',
    titleEn: '01. Sumobot Wiring & Pinout',
    subtitleEs: 'Mapa eléctrico oficial para la placa IdeaBoard ESP32, motores Microgear y sensores.',
    subtitleEn: 'Official electrical pinout for the IdeaBoard ESP32, Microgear motors, and sensors.',
    sections: [
      {
        headingEs: 'Tabla de Pines y Periféricos (ESP32 IdeaBoard)',
        headingEn: 'Pinout Reference & Peripherals (ESP32 IdeaBoard)',
        bodyEs:
          'La placa IdeaBoard integra el microcontrolador ESP32-WROOM-32 junto con un puente H dual de alta eficiencia, conector de batería y puerto USB-C nativo. Verifica siempre las conexiones antes de alimentar el sistema.',
        bodyEn:
          'The IdeaBoard integrates the ESP32-WROOM-32 microcontroller with a dual high-efficiency H-bridge, battery terminal, and native USB-C port. Always verify connections before powering the system.',
        table: {
          headersEs: ['Componente / Sensor', 'Pin IdeaBoard', 'Tipo de Señal', 'Función en Combate'],
          headersEn: ['Component / Sensor', 'IdeaBoard Pin', 'Signal Type', 'Combat Function'],
          rows: [
            ['IR 1 (Frontal Izquierdo)', 'board.IO36 (ADC1_0)', 'Analógico In (0-65535)', 'Detección inmediata borde blanco FL'],
            ['IR 2 (Frontal Derecho)', 'board.IO39 (ADC1_3)', 'Analógico In (0-65535)', 'Detección inmediata borde blanco FR'],
            ['IR 3 (Trasero Izquierdo)', 'board.IO34 (ADC1_6)', 'Analógico In (0-65535)', 'Detección trasera BL para evitar caída'],
            ['IR 4 (Trasero Derecho)', 'board.IO35 (ADC1_7)', 'Analógico In (0-65535)', 'Detección trasera BR para evitar caída'],
            ['HC-SR04 Trigger', 'board.IO25', 'Digital Out', 'Pulso ultrasónico de inicio (10 µs)'],
            ['HC-SR04 Echo', 'board.IO26', 'Digital In', 'Tiempo de eco para medir distancia (cm)'],
            ['Bus I2C SDA (V2 / IMU)', 'board.IO21', 'I2C Data', 'Comunicación sensor 0x34 e IMU LSM6DS'],
            ['Bus I2C SCL (V2 / IMU)', 'board.IO22', 'I2C Clock', 'Reloj de bus I2C sincronizado a 100 kHz'],
            ['Motor 1 (Izquierdo)', 'Driver H Integrado', 'PWM (-1.0 a 1.0)', 'Tracción diferencial de rueda izquierda'],
            ['Motor 2 (Derecho)', 'Driver H Integrado', 'PWM (-1.0 a 1.0)', 'Tracción diferencial de rueda derecha'],
            ['LED NeoPixel WS2812B', 'board.IO2 (Interno)', 'Digital / RGB', 'Indicador de estado, 5s y telemetría'],
            ['Pulsador BOOT', 'board.IO0', 'Digital In (Pull-up)', 'Arranque reglamentario de combate'],
          ],
        },
      },
      {
        headingEs: 'Alimentación Eléctrica y Jumper SELECT (Vin vs VUSB)',
        headingEn: 'Power Supply & SELECT Jumper (Vin vs VUSB)',
        bodyEs:
          'CRÍTICO: El jumper SELECT de la IdeaBoard selecciona la fuente del bus de potencia. Al competir con batería (LiPo 2S 7.4V o pack de 4xAAA), el jumper DEBE colocarse en la posición "Vin". Esto energiza el puente H de los motores Microgear N20 y provee los 5V necesarios al sensor ultrasónico HC-SR04. Cuando se programa conectado al computador sin batería, colocarlo en "VUSB" permite probar lógica y sensores sin mover los motores.',
        bodyEn:
          'CRITICAL: The IdeaBoard SELECT jumper routes the power rail. In battery operation (2S 7.4V LiPo or 4xAAA pack), the jumper MUST be on "Vin" to supply current to the N20 Microgear H-bridge and 5V to the HC-SR04 ultrasonic sensor. When programming via USB without battery, setting it to "VUSB" powers logic and sensors safely without turning motors.',
      },
      {
        headingEs: 'Medidas de Seguridad y Tierra Común (GND)',
        headingEn: 'Electrical Safety & Common Ground (GND)',
        bodyEs:
          'Todos los sensores periféricos deben compartir la misma línea de referencia GND con la IdeaBoard. Se recomienda un interruptor general bipolar de alta corriente (mínimo 3A) en el cable positivo de la batería para cortar la energía instantáneamente en el ring.',
        bodyEn:
          'All peripheral sensors must share a common GND reference with the IdeaBoard. A dedicated high-current toggle switch (minimum 3A) is recommended on the battery positive lead to instantly cut power in the ring.',
      },
    ],
  },
  {
    id: 'libreria',
    titleEs: '02. Librería IdeaBoard (CircuitPython)',
    titleEn: '02. IdeaBoard Library (CircuitPython)',
    subtitleEs: 'Referencia de la clase IdeaBoard para tracción, NeoPixel RGB, servos y lectura analógica.',
    subtitleEn: 'IdeaBoard class API reference for differential drive, NeoPixel RGB, servos, and analog ADC.',
    sections: [
      {
        headingEs: 'Control de Motores y Tracción Diferencial',
        headingEn: 'Motor Control & Differential Drive',
        bodyEs:
          'La propiedad `throttle` de cada motor acepta valores flotantes continuos entre -1.0 (reversa máxima) y 1.0 (adelante a fondo). Al asignar 0 se frena dinámicamente el motor por cortocircuito del puente H.',
        bodyEn:
          'The `throttle` property on each motor accepts floating-point values from -1.0 (full reverse) to 1.0 (full forward). Setting 0 activates regenerative dynamic braking.',
        code: `from ideaboard import IdeaBoard
import time

ib = IdeaBoard()

# Adelante a media potencia
ib.motor_1.throttle = 0.6
ib.motor_2.throttle = 0.6
time.sleep(1.0)

# Giro sobre su propio eje (spin turn)
ib.motor_1.throttle = 0.7
ib.motor_2.throttle = -0.7
time.sleep(0.35)

# Frenado activo de ambos motores
ib.motor_1.throttle = 0
ib.motor_2.throttle = 0`,
      },
      {
        headingEs: 'NeoPixel WS2812B Integrado',
        headingEn: 'Integrated WS2812B NeoPixel',
        bodyEs:
          'El NeoPixel en el pin IO2 permite señalizar los 5 segundos reglamentarios de espera, estados de búsqueda o alertas de línea blanca. La propiedad `brightness` controla la intensidad luminosa de 0.0 a 1.0.',
        bodyEn:
          'The onboard NeoPixel on IO2 signals the mandatory 5-second countdown, search states, and white edge warnings. The `brightness` attribute adjusts luminance from 0.0 to 1.0.',
        code: `from ideaboard import IdeaBoard
import time

ib = IdeaBoard()
ib.brightness = 0.25

# Verde: Listo para combate
ib.pixel = (0, 255, 0)
time.sleep(0.5)

# Rojo: Alerta de borde detectado
ib.pixel = (255, 0, 0)
time.sleep(0.5)

# Apagar LED
ib.pixel = (0, 0, 0)`,
      },
      {
        headingEs: 'Lecturas Analógicas de Alta Precisión y map_range',
        headingEn: 'High-Resolution Analog In & map_range Helper',
        bodyEs:
          'Los pines analógicos devuelven números de 0 a 65535. La función `ib.map_range()` convierte ese rango fácilmente a cualquier escala que necesites (por ejemplo, de 0 a 100%).',
        bodyEn:
          'Analog pins return numbers from 0 to 65535. The built-in helper `ib.map_range()` rescales them to any target range you need (such as 0 to 100%).',
        code: `import board
from ideaboard import IdeaBoard

ib = IdeaBoard()
sensor_fl = ib.AnalogIn(board.IO36)

raw_val = sensor_fl.value
porcentaje = ib.map_range(raw_val, 0, 65535, 0, 100)
print(f"Crudo: {raw_val} -> Porcentaje: {porcentaje:.1f}%")`,
      },
    ],
  },
  {
    id: 'dojo',
    titleEs: '03. Especificaciones del Dojo Oficial y Reglamento',
    titleEn: '03. Official Dojo Specifications & Rules',
    subtitleEs: 'Geometría reglamentaria de la arena, zonas de salida y reglas de combate CENFOTEC.',
    subtitleEn: 'Regulation arena geometry, starting lines, and CENFOTEC tournament rules.',
    sections: [
      {
        headingEs: 'Dimensiones y Geometría de la Arena',
        headingEn: 'Arena Geometry & Official Dimensions',
        bodyEs:
          'El Dojo oficial consiste en una superficie circular de combate fabricada en tablero acrílico negro antireflectivo de 90 cm de diámetro total, rodeada por un borde perimetral blanco de 5 cm de ancho.',
        bodyEn:
          'The official Dojo features a circular combat surface made of non-reflective black acrylic measuring 90 cm in outer diameter, encircled by a 5 cm reflective white border ring.',
        table: {
          headersEs: ['Zona de la Arena', 'Medida / Diámetro', 'Color / Material', 'Propósito en Combate'],
          headersEn: ['Arena Zone', 'Measurement / Diameter', 'Color / Material', 'Combat Purpose'],
          rows: [
            ['Tablero Base Cuadrado', '100 cm × 100 cm', 'Negro mate con soporte', 'Estructura rígida de contención'],
            ['Diámetro Exterior del Ring', '90.0 cm', 'Borde exterior blanco', 'Límite máximo permitido de permanencia'],
            ['Diámetro Interior (Zona Negra)', '80.0 cm', 'Negro antireflectivo', 'Zona de combate seguro sin riesgo de salida'],
            ['Anillo Perimetral Blanco', '5.0 cm de ancho (40-45 cm r)', 'Blanco reflectivo brillante', 'Zona de disparo para sensores IR de borde'],
            ['Líneas de Salida', '20 cm largo × 2 cm ancho', 'Marrón / blanco tenue', 'Posición de partida de ambos robots'],
            ['Distancia entre líneas de salida', '10.0 cm de separación', 'Centro del ring', 'Espacio de separación inicial reglamentario'],
          ],
        },
      },
      {
        headingEs: 'La Regla de Oro: Los 5 Segundos de Cortesía',
        headingEn: 'The Golden Rule: 5-Second Start Courtesy',
        bodyEs:
          'Por reglamento internacional y de CENFOTEC, al presionar el pulsador de inicio el robot DEBE permanecer completamente estático durante 5.0 segundos antes de accionar sus motores. Moverse antes de los 5 segundos conlleva penalización o descalificación inmediata.',
        bodyEn:
          'Under CENFOTEC and international mini-sumo regulations, once the start button is pressed the robot MUST remain fully stationary for 5.0 seconds before moving. Early movement results in immediate disqualification.',
        code: `import board
from ideaboard import IdeaBoard
from digitalio import DigitalInOut, Direction, Pull
import time

ib = IdeaBoard()
boot = DigitalInOut(board.IO0)
boot.direction = Direction.INPUT
boot.pull = Pull.UP

print("Esperando pulsación de botón BOOT...")
while boot.value:
    time.sleep(0.05)

print("¡Botón presionado! Conteo reglamentario de 5 segundos...")
for s in range(5, 0, -1):
    ib.pixel = (255, 100, 0)
    print(f"Combate en {s}...")
    time.sleep(0.8)
    ib.pixel = (0, 0, 0)
    time.sleep(0.2)

ib.pixel = (0, 255, 0)
print("¡¡¡COMBATE INICIADO!!!")
# Motores a toda marcha
ib.motor_1.throttle = 0.8
ib.motor_2.throttle = 0.8`,
      },
      {
        headingEs: 'Límites de Peso y Dimensiones (Categoría Mini-Sumo)',
        headingEn: 'Weight & Size Restrictions (Mini-Sumo Class)',
        bodyEs:
          'El robot no debe superar los 500 gramos de peso total incluyendo baterías. Sus dimensiones al iniciar deben encajar en un cubo de 10×10 cm (sin límite de altura). No se permite el uso de adhesivos, imanes dirigidos al suelo ni mecanismos lanzadores de proyectiles.',
        bodyEn:
          'Maximum robot weight is 500 grams including battery pack. Starting dimensions must fit inside a 10×10 cm footprint (unlimited height). Adhesives, magnetic floor clamps, and projectile mechanisms are strictly prohibited.',
      },
    ],
  },
  {
    id: 'estrategias',
    titleEs: '04. Estrategias de Combate y Sensores de Borde',
    titleEn: '04. Combat Strategies & Edge Sensors',
    subtitleEs: 'Cómo usar los 4 sensores de piso (adelante y atrás) para no salirse del Dojo y reaccionar rápido.',
    subtitleEn: 'How to use the 4 floor sensors (front and back) to stay inside the Dojo and react quickly.',
    sections: [
      {
        headingEs: 'Lectura de las 4 Esquinas y Reacción',
        headingEn: 'Reading the 4 Corners & Robot Reaction',
        bodyEs:
          'Los 4 sensores infrarrojos apuntan hacia el piso en las esquinas del robot: Adelante Izquierda (FL), Adelante Derecha (FR), Atrás Izquierda (BL) y Atrás Derecha (BR). Cuando un sensor pasa sobre el borde blanco del ring, su valor baja del límite o umbral (ej. 12000) y el robot sabe exactamente qué esquina está en peligro.',
        bodyEn:
          'The 4 reflective infrared sensors point at the floor on the corners of the robot: Front-Left (FL), Front-Right (FR), Back-Left (BL), and Back-Right (BR). When any sensor moves onto the white ring border, its reading drops below the threshold (e.g. 12000) so the robot knows which corner is at risk.',
        table: {
          headersEs: ['Sensores en blanco', 'Qué está pasando', 'Acción recomendada'],
          headersEn: ['Sensors on white', 'What is happening', 'Recommended action'],
          rows: [
            ['Ninguno', 'Todas las esquinas sobre piso negro', 'Buscar al rival o avanzar hacia él'],
            ['FL y FR', 'Todo el frente tocó el borde blanco', 'Retroceder rápido (-1.0) y girar para volver al centro'],
            ['Solo FL', 'Esquina delantera izquierda en el borde', 'Retroceder girando hacia la derecha (M1=-0.8, M2=-0.3)'],
            ['Solo FR', 'Esquina delantera derecha en el borde', 'Retroceder girando hacia la izquierda (M1=-0.3, M2=-0.8)'],
            ['BL y BR', 'Parte trasera tocando el borde blanco', 'Acelerar hacia adelante (+1.0) para no caer'],
            ['Solo BL', 'Esquina trasera izquierda en el borde', 'Avanzar girando a la derecha (M1=+0.9, M2=+0.5)'],
            ['Solo BR', 'Esquina trasera derecha en el borde', 'Avanzar girando a la izquierda (M1=+0.5, M2=+0.9)'],
            ['FL y BL', 'Todo el lado izquierdo tocando el borde', 'Girar hacia la derecha rumbo al centro del dojo'],
            ['FR y BR', 'Todo el lado derecho tocando el borde', 'Girar hacia la izquierda rumbo al centro del dojo'],
            ['Todos (FL, FR, BL, BR)', 'El robot está fuera del área negra', 'Detener motores para evitar daños'],
          ],
        },
      },
      {
        headingEs: 'Ejemplo Simple de Evasión de Borde',
        headingEn: 'Simple Edge Avoidance Script',
        bodyEs:
          'Este código revisa directamente las esquinas del frente y de atrás antes de buscar al oponente, garantizando que el robot nunca se salga del Dojo por accidente.',
        bodyEn:
          'This script directly checks the front and back corners before searching for the opponent, ensuring the robot never drives out of the Dojo by accident.',
        code: `import board
from ideaboard import IdeaBoard
import time

ib = IdeaBoard()
ib.pixel = (0, 0, 255)

# Sensores en las 4 esquinas: FL, FR, BL, BR
sen_fl = ib.AnalogIn(board.IO36)
sen_fr = ib.AnalogIn(board.IO39)
sen_bl = ib.AnalogIn(board.IO34)
sen_br = ib.AnalogIn(board.IO35)

UMBRAL_BLANCO = 12000

while True:
    fl = sen_fl.value < UMBRAL_BLANCO
    fr = sen_fr.value < UMBRAL_BLANCO
    bl = sen_bl.value < UMBRAL_BLANCO
    br = sen_br.value < UMBRAL_BLANCO

    if fl or fr:
        # Borde adelante: retroceder y girar para volver al centro
        ib.pixel = (255, 0, 0)
        ib.motor_1.throttle = -0.9
        ib.motor_2.throttle = -0.9
        time.sleep(0.25)
        ib.motor_1.throttle = 0.8
        ib.motor_2.throttle = -0.8
        time.sleep(0.2)
        ib.pixel = (0, 0, 255)
    elif bl or br:
        # Borde atrás: avanzar rápido para alejarse de la línea
        ib.pixel = (255, 120, 0)
        ib.motor_1.throttle = 1.0
        ib.motor_2.throttle = 1.0
        time.sleep(0.3)
        ib.pixel = (0, 0, 255)
    else:
        # Piso negro seguro: patrullar avanzando
        ib.motor_1.throttle = 0.5
        ib.motor_2.throttle = 0.35
    time.sleep(0.01)`,
      },
    ],
  },
  {
    id: 'sumobot_v2',
    titleEs: '05. Cabezal de Sensores I2C SumoBot V2 (0x34)',
    titleEn: '05. SumoBot V2 I2C Sensor Board (0x34)',
    subtitleEs: 'Protocolo de comunicación del cabezal I2C inteligente, sensor de color y LED RGB direccionable.',
    subtitleEn: 'Smart I2C sensor head protocol, reflective color sensing, and addressable RGB command set.',
    sections: [
      {
        headingEs: 'Arquitectura del Bus I2C y Registro WHO_AM_I',
        headingEn: 'I2C Bus Architecture & WHO_AM_I Register',
        bodyEs:
          'La placa SumoBot V2 incorpora un microcontrolador esclavo dedicado en la dirección I2C 0x34 (52 decimal). La comunicación opera en board.IO21 (SDA) y board.IO22 (SCL). El registro 0x00 debe responder con 0x53 ("S") confirmando autenticidad del módulo, y el registro 0x01 reporta la versión del firmware (debe ser 0x10 o superior).',
        bodyEn:
          'The SumoBot V2 head embeds a dedicated slave MCU at I2C address 0x34 (52 decimal) on board.IO21 (SDA) and board.IO22 (SCL). Register 0x00 answers with 0x53 ("S") confirming module presence, and register 0x01 reports firmware version (0x10 or higher required).',
        table: {
          headersEs: ['Comando / Registro', 'Formato de Datos', 'Respuesta / Efecto', 'Descripción Técnica'],
          headersEn: ['Command / Register', 'Data Format', 'Response / Effect', 'Technical Description'],
          rows: [
            ['WHO_AM_I (0x00)', 'Lectura 1 byte', '0x53 (ASCII "S")', 'Verificación de presencia de hardware V2'],
            ['FIRMWARE_VER (0x01)', 'Lectura 1 byte', '0x10 a 0xFF', 'Revisión de firmware del microcontrolador sensor'],
            ['Comando "C"', 'Escritura ASCII', 'Buffer R, G, B, Clear', 'Dispara lectura del sensor de color reflectivo'],
            ['Comando "L,r,g,b"', 'Escritura ASCII', 'Actualiza LED RGB', 'Fija color del LED de iluminación frontal (0-255)'],
            ['Telemetría V2', 'Stream serie USB', '#V2,fl,fr,bl,br,d,r,g,b,c', 'Paquete unificado de 9 canales a 20 Hz'],
          ],
        },
      },
      {
        headingEs: 'Compensación de Luz Ambiente y Calibración K1 / K0',
        headingEn: 'Ambient Light Rejection & K1/K0 Calibration',
        bodyEs:
          'Para clasificar colores de forma robusta frente a focos de auditorio, se toman dos lecturas: con el LED blanco encendido (K1) y con el LED apagado (K0). Restando K0 de K1 se elimina la iluminación ambiente, dejando únicamente la reflectancia pura del piso.',
        bodyEn:
          'To classify floor colors reliably under variable venue lighting, two samples are captured: active LED (K1) and ambient LED-off (K0). Subtracting K0 from K1 isolates pure surface reflectance.',
        code: `import board
import busio
import time

i2c = busio.I2C(board.IO22, board.IO21)
ADDR = 0x34

while not i2c.try_lock():
    pass

def escribir_cmd(cmd):
    i2c.writeto(ADDR, cmd.encode())

def leer_bytes(n):
    buf = bytearray(n)
    i2c.readfrom_into(ADDR, buf)
    return buf

# Verificar placa
escribir_cmd("\\x00")
who = leer_bytes(1)[0]
print(f"WHO_AM_I: 0x{who:02X} (Esperado 0x53)")

# Encender LED frontal en blanco suave
escribir_cmd("L,60,60,60")
time.sleep(0.05)

# Solicitar lectura de color
escribir_cmd("C")
time.sleep(0.02)
datos = leer_bytes(8)
r = (datos[0] << 8) | datos[1]
g = (datos[2] << 8) | datos[3]
b = (datos[4] << 8) | datos[5]
clear = (datos[6] << 8) | datos[7]
print(f"Color: R={r} G={g} B={b} Clear={clear}")
i2c.unlock()`,
      },
    ],
  },
  {
    id: 'hcsr04_sonar',
    titleEs: '06. Sensor Ultrasónico HC-SR04 y Búsqueda de Oponentes',
    titleEn: '06. HC-SR04 Ultrasonic Sensor & Opponent Tracking',
    subtitleEs: 'Principio de ecolocalización a 343 m/s, timing no bloqueante, filtrado de ruido y carga frontal.',
    subtitleEn: 'Echolocation at 343 m/s, non-blocking timing, noise rejection, and bull-rush charge.',
    sections: [
      {
        headingEs: 'Principio de Ecolocalización y Temporización',
        headingEn: 'Echolocation Principle & Pulse Timing',
        bodyEs:
          'El sensor emite una ráfaga de 8 pulsos ultrasónicos a 40 kHz al recibir un pulso Trigger de al menos 10 µs en board.IO25. El pin Echo en board.IO26 se mantiene en alto durante el viaje de ida y vuelta de la onda. A 20°C la velocidad del sonido en el aire es 343 m/s, lo que equivale a 29.1 µs por centímetro de recorrido (58.2 µs ida y vuelta).',
        bodyEn:
          'Triggering board.IO25 with a 10 µs high pulse fires an 8-cycle 40 kHz burst. Pin board.IO26 stays high for the duration of the sound wave round trip. At 20°C (343 m/s), sound travels 1 cm in 29.1 µs (58.2 µs round-trip).',
      },
      {
        headingEs: 'Filtrado de Mediana de 3 Muestras y Ataque "Bull Rush"',
        headingEn: '3-Sample Median Filter & "Bull Rush" Attack',
        bodyEs:
          'En el ring los ultrasonidos pueden rebotar en ángulos agudos y producir lecturas espurias de 0 o 400 cm. Un filtro de mediana de 3 lecturas descarta picos y asegura que la embestida a fondo ("Bull Rush") solo se active con confirmación real del oponente a menos de 45 cm.',
        bodyEn:
          'In an arena, ultrasonic pulses can scatter on acute chassis slopes, giving false 0 or 400 cm readings. A 3-sample running median filter rejects glitches, guaranteeing that full-throttle charges trigger only on confirmed targets under 45 cm.',
        code: `import board
from ideaboard import IdeaBoard
import time

ib = IdeaBoard()
# Usando driver hcsr04 estándar
try:
    from hcsr04 import HCSR04
    sonar = HCSR04(trigger_pin=board.IO25, echo_pin=board.IO26)
except ImportError:
    sonar = None

def distancia_filtrada():
    if not sonar:
        return 999
    muestras = []
    for _ in range(3):
        try:
            d = sonar.distance
            if 2 <= d <= 120:
                muestras.append(d)
        except Exception:
            pass
        time.sleep(0.015)
    if not muestras:
        return 999
    muestras.sort()
    return muestras[len(muestras) // 2]

print("Rastreo ultrasónico listo...")
while True:
    d = distancia_filtrada()
    if d < 40:
        # ¡Oponente localizado! Carga a máxima velocidad
        ib.pixel = (255, 0, 0)
        ib.motor_1.throttle = 1.0
        ib.motor_2.throttle = 1.0
    else:
        # Búsqueda angular lenta en espiral
        ib.pixel = (0, 100, 255)
        ib.motor_1.throttle = 0.5
        ib.motor_2.throttle = -0.3
    time.sleep(0.03)`,
      },
    ],
  },
  {
    id: 'imu_lsm6ds',
    titleEs: '07. Sensor Inercial IMU LSM6DS3TR-C (Giroscopio y Acelerómetro)',
    titleEn: '07. LSM6DS3TR-C IMU (Gyro & Accelerometer)',
    subtitleEs: 'Detección de impactos mecánicos, anti-levantamiento por rampa enemiga y giros angulares exactos.',
    subtitleEn: 'Impact detection, anti-wedge tilt protection, and precision rate-gyro turn tracking.',
    sections: [
      {
        headingEs: 'Bus I2C y Registros Inerciales (0x6A / 0x6B)',
        headingEn: 'I2C Interface & Inertial Registers (0x6A / 0x6B)',
        bodyEs:
          'La unidad inercial de 6 grados de libertad LSM6DS3TR-C reside en la dirección I2C 0x6A (o 0x6B según jumper SDO). Provee acelerometría de ±2g a ±16g y giroscopía de ±125 dps a ±2000 dps. Permite detectar tres eventos decisivos en combate: choque frontal, pérdida de tracción y levantamiento por rampa.',
        bodyEn:
          'The LSM6DS3TR-C 6-DOF IMU resides at I2C address 0x6A (or 0x6B via SDO jumper). It provides ±2g to ±16g acceleration and ±125 dps to ±2000 dps angular velocity. It detects 3 key events: frontal collision, wheel slip, and wedge lift.',
      },
      {
        headingEs: 'Protección Anti-Levantamiento e Impacto Frontal',
        headingEn: 'Anti-Wedge Protection & Frontal Impact Handling',
        bodyEs:
          'Cuando una pala enemiga levanta el frente de nuestro robot, la aceleración normal en el eje Z cae abruptamente (de 1.0g hacia 0.3g) y el eje X se inclina hacia arriba. Al detectar esta condición, el robot puede activar una maniobra de escape inmediato marcha atrás antes de perder tracción en las ruedas.',
        bodyEn:
          'When an opponent wedge lifts our robot front, normal Z acceleration plummets (1.0g down to <0.3g) and X tilts upward. Detecting this condition triggers an immediate reverse breakaway before the drive wheels lose ground traction.',
        code: `import board
import busio
import time

i2c = busio.I2C(board.IO22, board.IO21)
while not i2c.try_lock():
    pass

# Inicializar acelerómetro a 104Hz, +/- 4g (CTRL1_XL = 0x10, valor = 0x48)
i2c.writeto_then_readfrom(0x6A, bytes([0x10, 0x48]), bytearray(0))

def leer_aceleracion_z():
    buf = bytearray(2)
    # OUTZ_L_XL = 0x2C
    i2c.writeto_then_readfrom(0x6A, bytes([0x2C]), buf)
    raw = (buf[1] << 8) | buf[0]
    if raw >= 32768:
        raw -= 65536
    # Sensibilidad a +/-4g = 0.122 mg/LSB
    return (raw * 0.122) / 1000.0

print("Monitoreando inclinación Z del chasis...")
while True:
    gz = leer_aceleracion_z()
    if gz < 0.45:
        print(f"¡ALERTA DE RAMPA ENEMIGA! Gz={gz:.2f}g -> ESCAPE INMEDIATO")
    time.sleep(0.05)`,
      },
    ],
  },
  {
    id: 'pdi_calibracion',
    titleEs: '08. Control PDI y Calibración CenfoBot',
    titleEn: '08. PDI Control & CenfoBot Calibration',
    subtitleEs: 'Ajuste de las ganancias KP, KI, KD, compensación de drift giroscópico y comandos remotos BLE.',
    subtitleEn: 'KP, KI, KD tuning, gyro drift bias calibration, and CenfoBot BLE remote protocol.',
    sections: [
      {
        headingEs: 'Lazo PDI para Mantenimiento de Rumbo (Heading Lock)',
        headingEn: 'PDI Loop for Straight-Line Heading Lock',
        bodyEs:
          'Debido a diferencias mecánicas entre los micromotores N20, un robot sin compensación tiende a desviarse en curva. El controlador PDI calcula el error angular en grados respecto al rumbo objetivo: Proporcional (KP) corrige la desviación actual, Derivativo (KD) amortigua oscilaciones, e Integral (KI) anula el desvío constante acumulado.',
        bodyEn:
          'Due to micro-motor tolerance variances, differential robots naturally drift into curves. The PDI loop computes heading error relative to target angle: Proportional (KP) counters current error, Derivative (KD) damps oscillation, and Integral (KI) cancels accumulated drift bias.',
      },
      {
        headingEs: 'Parámetros Oficiales del Control PDI',
        headingEn: 'Official PDI Controller Parameters',
        bodyEs:
          'La pestaña "Calibración de PDI" permite sintonizar en caliente los 20 parámetros del controlador PDI integrado mediante comandos `SET,<param>,<valor>`.',
        bodyEn:
          'The "PDI Calibration" tab live-tunes the 20 parameters of the built-in PDI controller via `SET,<param>,<val>` commands.',
        table: {
          headersEs: ['Parámetro', 'Valor Típico', 'Rango Seguro', 'Efecto en el Comportamiento'],
          headersEn: ['Parameter', 'Typical Value', 'Safe Range', 'Behavioral Impact'],
          rows: [
            ['KP', '1.20', '0.10 a 5.00', 'Fuerza de retorno al eje de rumbo central'],
            ['KD', '0.08', '0.00 a 1.00', 'Amortigua el sobretiro y bamboleo lateral'],
            ['KI', '0.01', '0.00 a 0.20', 'Corrige desvío persistente hacia un lado'],
            ['V_BASE', '0.65', '0.20 a 1.00', 'Velocidad crucero de avance en recta'],
            ['EMAX', '45.0°', '10.0° a 90.0°', 'Límite de saturación del término de error'],
            ['RG', '1.00', '0.50 a 2.00', 'Multiplicador de ganancia de timón (Rudder)'],
            ['TRIM_IZQ', '0.00', '-0.30 a +0.30', 'Compensación mecánica de rueda izquierda'],
            ['TRIM_DER', '0.00', '-0.30 a +0.30', 'Compensación mecánica de rueda derecha'],
          ],
        },
      },
      {
        headingEs: 'Calibración de Drift Estático en CircuitPython',
        headingEn: 'Static Gyro Drift Calibration in CircuitPython',
        bodyEs:
          'Al energizar la placa, el robot debe reposar quieto durante 2 segundos mientras se promedian 200 muestras de velocidad angular en Z para calcular el sesgo estático (drift bias). Este valor se resta de cada lectura en tiempo real.',
        bodyEn:
          'On boot, the robot must sit completely still for 2 seconds while 200 angular velocity samples are averaged to compute static drift bias. This bias is subtracted from every live gyro sample.',
        code: `import time

bias_gz = 0.0

def calibrar_drift(imu, n_muestras=200):
    global bias_gz
    print("Calibrando drift del giroscopio... ¡No mover el robot!")
    suma = 0.0
    for _ in range(n_muestras):
        suma += imu.gyro_z
        time.sleep(0.01)
    bias_gz = suma / n_muestras
    print(f"Calibración completa: sesgo_gz = {bias_gz:+.4f} dps")

def velocidad_angular_corregida(imu):
    return imu.gyro_z - bias_gz`,
      },
    ],
  },
  {
    id: 'circuitpy_ideaboard',
    titleEs: '09. Sistema de Archivos CircuitPython y Consola REPL',
    titleEn: '09. CircuitPython Architecture & REPL Console',
    subtitleEs: 'Estructura de la unidad USB CIRCUITPY, ciclo de ejecución de code.py y atajos de consola.',
    subtitleEn: 'CIRCUITPY USB drive structure, code.py lifecycle, and interactive REPL shortcut keys.',
    sections: [
      {
        headingEs: 'Estructura del Sistema de Archivos en la Memoria Flash',
        headingEn: 'Flash Filesystem Structure & Dependencies',
        bodyEs:
          'Al conectar la IdeaBoard con CircuitPython a tu computadora, se monta una unidad USB virtual llamada "CIRCUITPY". El microcontrolador ejecuta automáticamente el archivo `code.py` en la raíz tras cada reinicio.',
        bodyEn:
          'When plugging the IdeaBoard into your PC, a virtual USB flash drive named "CIRCUITPY" appears. The MCU automatically launches root file `code.py` upon boot or reset.',
        table: {
          headersEs: ['Archivo / Carpeta', 'Ubicación', 'Obligatorio', 'Descripción y Propósito'],
          headersEn: ['File / Folder', 'Location', 'Mandatory', 'Description & Role'],
          rows: [
            ['code.py', '/', 'Sí', 'Programa principal de control y estrategia de combate'],
            ['/lib/ideaboard.py', '/lib/', 'Sí', 'Librería de drivers para motores, NeoPixel y analógicos'],
            ['/lib/hcsr04.py', '/lib/', 'Recomendado', 'Driver del sensor de distancia ultrasónico'],
            ['/lib/neopixel.mpy', '/lib/', 'Recomendado', 'Driver optimizado para LED RGB direccionables'],
            ['settings.toml', '/', 'Opcional', 'Variables de entorno, WiFi SSID y configuraciones BLE'],
            ['boot.py', '/', 'Opcional', 'Script ejecutado antes de montar el almacenamiento USB'],
          ],
        },
      },
      {
        headingEs: 'Atajos de Teclado y Control por Consola REPL',
        headingEn: 'REPL Keyboard Shortcuts & Control Signals',
        bodyEs:
          'La consola REPL de IdeaStudio permite interactuar en tiempo real con la placa enviando señales de control UART estándar.',
        bodyEn:
          'The IdeaStudio REPL Console provides real-time bidirectional interaction with the board using standard UART control signals.',
        table: {
          headersEs: ['Atajo / Código', 'Nombre', 'Efecto Inmediato en la Placa'],
          headersEn: ['Shortcut / Code', 'Name', 'Immediate Effect on Board'],
          rows: [
            ['Ctrl + C (0x03)', 'Keyboard Interrupt', 'Detiene la ejecución del script actual y abre el prompt ">>>"'],
            ['Ctrl + D (0x04)', 'Soft Reboot', 'Reinicia el intérprete CircuitPython y vuelve a correr code.py'],
            ['Ctrl + B (0x02)', 'Exit Raw REPL', 'Regresa del modo máquina Raw REPL a la consola interactiva'],
            ['Ctrl + A (0x01)', 'Enter Raw REPL', 'Pone a CircuitPython en modo inyección directa de código'],
          ],
        },
      },
    ],
  },
  {
    id: 'solucion_problemas',
    titleEs: '10. Matriz de Solución de Problemas y Diagnóstico',
    titleEn: '10. Diagnostics & Troubleshooting Matrix',
    subtitleEs: 'Guía exhaustiva para diagnosticar y resolver fallas de USB, motores, sensores e interferencias.',
    subtitleEn: 'Comprehensive guide to resolve USB, motor, sensor, power, and noise faults.',
    sections: [
      {
        headingEs: 'Matriz de Fallas de Comunicación y Conexión USB',
        headingEn: 'USB Communication & Serial Troubleshooting',
        bodyEs:
          'Usa esta matriz si la placa no aparece en el navegador o si la consola REPL reporta tiempo de espera agotado.',
        bodyEn:
          'Consult this matrix if the board is not detected by the browser or if the REPL times out.',
        table: {
          headersEs: ['Síntoma Observado', 'Causa Raíz Probable', 'Prueba Rápida', 'Solución Definitiva'],
          headersEn: ['Observed Symptom', 'Probable Root Cause', 'Quick Test', 'Definitive Solution'],
          rows: [
            ['El navegador no muestra la placa en la lista USB', 'Cable USB de solo carga (sin hilos de datos D+/D-)', 'Probar con otro cable USB-C de smartphone', 'Usar un cable USB de 4 hilos certificado para datos'],
            ['"La placa no respondió al REPL (0 bytes)"', 'Firmware congelado en bucle while True sin sleep', 'Presionar Ctrl+C en la consola REPL', 'Enviar Ctrl+C para interrumpir o pulsar RESET'],
            ['Permiso denegado en Web Serial (Linux/ChromeOS)', 'Falta de permisos udev para dialout', 'Revisar grupos con "groups"', 'Añadir usuario al grupo dialout (sudo usermod -aG dialout $USER)'],
            ['La placa se reinicia constantemente al arrancar', 'Pico de corriente de motores reseteando el ESP32', 'Desconectar motores y reintentar', 'Mover jumper SELECT a Vin y cargar baterías LiPo'],
          ],
        },
      },
      {
        headingEs: 'Matriz de Motores, Sensores y Alimentación',
        headingEn: 'Motors, Sensors & Power Troubleshooting',
        bodyEs:
          'Diagnóstico de problemas de tracción, lectura de línea blanca y sensor ultrasónico.',
        bodyEn:
          'Diagnosing drive train, white line detection, and ultrasonic distance faults.',
        table: {
          headersEs: ['Síntoma Observado', 'Causa Raíz Probable', 'Prueba Rápida', 'Solución Definitiva'],
          headersEn: ['Observed Symptom', 'Probable Root Cause', 'Quick Test', 'Definitive Solution'],
          rows: [
            ['Los motores zumban pero no tienen fuerza', 'Batería descargada por debajo de 6.2V o jumper en VUSB', 'Medir voltaje con multímetro en bornes', 'Cargar batería y asegurar jumper SELECT en Vin'],
            ['El robot gira en círculos cuando debería ir recto', 'Un motor tiene los cables invertidos en la bornera', 'Invertir signo en código (-throttle)', 'Intercambiar los dos cables de ese motor en la bornera'],
            ['Los sensores IR no distinguen el borde blanco', 'Umbral de código incorrecto o sensor muy alto (>6mm)', 'Ver pestaña Sensores para medir contraste', 'Ajustar UMBRAL_BLANCO a un valor intermedio entre negro y blanco'],
            ['El sensor ultrasónico HC-SR04 devuelve siempre 0', 'Falta de 5V en pin VCC del sensor', 'Comprobar que el jumper SELECT esté en Vin', 'El HC-SR04 requiere 5V; no opera confiablemente con 3.3V'],
          ],
        },
      },
    ],
  },
];

export const UI_COPY: Record<
  LangCode,
  {
    navWorkspace: string;
    navDashboard: string;
    navSensors: string;
    navRover: string;
    navKnn: string;
    navSumoIa: string;
    navSumoWeb: string;
    navDocs: string;
    connectDevice: string;
    disconnectDevice: string;
    modeBlocks: string;
    modeSplit: string;
    modeCode: string;
    newProject: string;
    examples: string;
    save: string;
    runSim: string;
    stopSim: string;
    runDevice: string;
    hideSim: string;
    showSim: string;
    tabSimulator: string;
    tabFiles: string;
    viewDojo: string;
    viewBoard: string;
    viewExplorer: string;
    opponentLabel: string;
    oppNone: string;
    oppStatic: string;
    oppPatrol: string;
    oppAggressive: string;
    resetDojo: string;
    pressBoot: string;
    consoleTab: string;
    plotterTab: string;
    clear: string;
    pause: string;
    resume: string;
    replPlaceholder: string;
    syncNotice: string;
    syncFromBlocks: string;
    convertToBlocks: string;
    autoToBlocks: string;
    deviceFiles: string;
    localFiles: string;
    openLocalFolder: string;
    connectHint: string;
    exportCsv: string;
    dashboardEmpty: string;
    openInEditor: string;
    searchDocs: string;
    explorerTitle: string;
    showExplorer: string;
    hideExplorer: string;
    openCircuitPy: string;
    importFiles: string;
    newFile: string;
    newFilePlaceholder: string;
    renameFile: string;
    deleteFile: string;
    downloadFile: string;
    uploadToBoard: string;
    refreshBoard: string;
    loadingBoard: string;
    noBoardFiles: string;
  }
> = {
  es: {
    navWorkspace: 'Espacio de Trabajo',
    navDashboard: 'Tablero',
    navSensors: 'Sensores',
    navRover: 'Calibración PDI',
    navKnn: 'Entrenador IA',
    navSumoIa: 'Sumo IA',
    navSumoWeb: 'Control BLE',
    navDocs: 'Documentación',
    connectDevice: 'Conectar Placa',
    disconnectDevice: 'Desconectar',
    modeBlocks: 'Bloques',
    modeSplit: 'Dividido',
    modeCode: 'Código',
    newProject: 'Nuevo',
    examples: 'Ejemplos',
    save: 'Guardar',
    runSim: 'Iniciar Simulador',
    stopSim: 'Detener',
    runDevice: 'Ejecutar en Placa',
    hideSim: 'Ocultar Simulador',
    showSim: 'Simulador',
    tabSimulator: 'Simulador',
    tabFiles: 'Archivos',
    viewDojo: 'Dojo Sumobot',
    viewBoard: 'IdeaBoard',
    viewExplorer: 'IdeaSense',
    opponentLabel: 'Oponente',
    oppNone: 'Sin oponente',
    oppStatic: 'Estático',
    oppPatrol: 'Patrulla',
    oppAggressive: 'Agresivo',
    resetDojo: 'Reiniciar',
    pressBoot: 'Botón BOOT',
    consoleTab: 'Consola REPL',
    plotterTab: 'Graficador',
    clear: 'Limpiar',
    pause: 'Pausar',
    resume: 'Reanudar',
    replPlaceholder: 'Escribe un comando CircuitPython o expresión…',
    syncNotice: 'Sincronizado con Bloques',
    syncFromBlocks: 'Regenerar desde Bloques',
    convertToBlocks: 'Convertir a Bloques',
    autoToBlocks: 'Auto → Bloques',
    deviceFiles: 'Dispositivo (CIRCUITPY)',
    localFiles: 'Proyectos Locales',
    openLocalFolder: 'Abrir Carpeta',
    connectHint: 'Conecta tu IdeaBoard por USB o abre la unidad CIRCUITPY.',
    exportCsv: 'Descargar CSV',
    dashboardEmpty: 'Ejecuta el simulador o conecta tu placa para ver telemetría en tiempo real.',
    openInEditor: 'Probar en Editor',
    searchDocs: 'Buscar guías, pines o funciones…',
    explorerTitle: 'Explorador',
    showExplorer: 'Explorador',
    hideExplorer: 'Ocultar Explorador',
    openCircuitPy: 'Abrir CIRCUITPY',
    importFiles: 'Importar archivo',
    newFile: 'Nuevo archivo',
    newFilePlaceholder: 'archivo.py',
    renameFile: 'Renombrar',
    deleteFile: 'Eliminar',
    downloadFile: 'Descargar',
    uploadToBoard: 'Subir a IdeaBoard',
    refreshBoard: 'Actualizar archivos de la placa',
    loadingBoard: 'Leyendo archivos de la placa…',
    noBoardFiles: 'No se detectaron archivos en la placa.',
  },
  en: {
    navWorkspace: 'Workspace',
    navDashboard: 'Dashboard',
    navSensors: 'Sensors',
    navRover: 'PDI Calibration',
    navKnn: 'AI Trainer',
    navSumoIa: 'Sumo AI',
    navSumoWeb: 'BLE Remote',
    navDocs: 'Documents',
    connectDevice: 'Connect Device',
    disconnectDevice: 'Disconnect',
    modeBlocks: 'Blocks',
    modeSplit: 'Split',
    modeCode: 'Code',
    newProject: 'New',
    examples: 'Examples',
    save: 'Save',
    runSim: 'Play Sim',
    stopSim: 'Stop',
    runDevice: 'Run on Board',
    hideSim: 'Hide Simulator',
    showSim: 'Simulator',
    tabSimulator: 'Simulator',
    tabFiles: 'Files',
    viewDojo: 'Sumobot Dojo',
    viewBoard: 'IdeaBoard',
    viewExplorer: 'IdeaSense',
    opponentLabel: 'Opponent',
    oppNone: 'None',
    oppStatic: 'Static',
    oppPatrol: 'Patrol',
    oppAggressive: 'Aggressive',
    resetDojo: 'Reset',
    pressBoot: 'BOOT Button',
    consoleTab: 'REPL Console',
    plotterTab: 'Plotter',
    clear: 'Clear',
    pause: 'Pause',
    resume: 'Resume',
    replPlaceholder: 'Type a CircuitPython command or expression…',
    syncNotice: 'Synced from Blocks',
    syncFromBlocks: 'Regenerate from Blocks',
    convertToBlocks: 'Convert to Blocks',
    autoToBlocks: 'Auto → Blocks',
    deviceFiles: 'Device (CIRCUITPY)',
    localFiles: 'Local Projects',
    openLocalFolder: 'Open Folder',
    connectHint: 'Connect your IdeaBoard via USB or mount the CIRCUITPY drive.',
    exportCsv: 'Export CSV',
    dashboardEmpty: 'Start the simulator or connect a board to stream live telemetry.',
    openInEditor: 'Open in Editor',
    searchDocs: 'Search guides, pins, or APIs…',
    explorerTitle: 'Explorer',
    showExplorer: 'Explorer',
    hideExplorer: 'Hide Explorer',
    openCircuitPy: 'Open CIRCUITPY',
    importFiles: 'Import file',
    newFile: 'New file',
    newFilePlaceholder: 'script.py',
    renameFile: 'Rename',
    deleteFile: 'Delete',
    downloadFile: 'Download',
    uploadToBoard: 'Upload to Board',
    refreshBoard: 'Refresh board files',
    loadingBoard: 'Reading files from board…',
    noBoardFiles: 'No files found on board.',
  },
};

export function getCopy(lang: LangCode) {
  return UI_COPY[lang];
}
