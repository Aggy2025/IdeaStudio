export type SumobotVersion = 'v1' | 'v2';

export interface SensorsConfig {
  names: [string, string, string, string];
  umbral: number;
  umb: Record<SumobotVersion, number>;
  invert: boolean;
  trig: string;
  echo: string;
  hz: number;
}

export interface VersionSpec {
  nombre: 'V1' | 'V2';
  max: number;
  umbral: number;
  paso: number;
}

export interface SensorSample {
  t: number;
  ir: [number, number, number, number];
  s5: number;
  s5raw: number;
  a: [number, number, number];
  g: [number, number, number];
  d: number;
}

export interface ColorNormalized {
  rNorm: number;
  gNorm: number;
  bNorm: number;
  cssColor: string;
  saturated: boolean;
}

export const VERSION_SPECS: Record<SumobotVersion, VersionSpec> = {
  v1: { nombre: 'V1', max: 65535, umbral: 10000, paso: 100 },
  v2: { nombre: 'V2', max: 1023, umbral: 512, paso: 1 },
};

export const DEFAULT_SENSORS_CONFIG: SensorsConfig = {
  names: ['S1', 'S2', 'S3', 'S4'],
  umbral: 512,
  umb: { v1: 10000, v2: 512 },
  invert: false,
  trig: 'IO25',
  echo: 'IO26',
  hz: 20,
};

export function normalizeConfig(raw: Partial<SensorsConfig> | null | undefined, version: SumobotVersion): SensorsConfig {
  const namesRaw = Array.isArray(raw?.names) ? raw.names : DEFAULT_SENSORS_CONFIG.names;
  const names: [string, string, string, string] = [
    String(namesRaw[0] ?? 'S1').trim() || 'S1',
    String(namesRaw[1] ?? 'S2').trim() || 'S2',
    String(namesRaw[2] ?? 'S3').trim() || 'S3',
    String(namesRaw[3] ?? 'S4').trim() || 'S4',
  ];
  const umbV1 = Number.isFinite(raw?.umb?.v1) ? Number(raw?.umb?.v1) : VERSION_SPECS.v1.umbral;
  const umbV2 = Number.isFinite(raw?.umb?.v2)
    ? Number(raw?.umb?.v2)
    : Number.isFinite(raw?.umbral)
      ? Number(raw?.umbral)
      : VERSION_SPECS.v2.umbral;

  const umb: Record<SumobotVersion, number> = {
    v1: Math.max(0, Math.min(VERSION_SPECS.v1.max, umbV1)),
    v2: Math.max(0, Math.min(VERSION_SPECS.v2.max, umbV2)),
  };

  const trig = String(raw?.trig || DEFAULT_SENSORS_CONFIG.trig).trim().toUpperCase() || 'IO25';
  const echo = String(raw?.echo || DEFAULT_SENSORS_CONFIG.echo).trim().toUpperCase() || 'IO26';
  const hzRaw = Number(raw?.hz ?? DEFAULT_SENSORS_CONFIG.hz);
  const hz = Math.min(50, Math.max(2, Number.isFinite(hzRaw) ? Math.round(hzRaw) : 20));

  return {
    names,
    umbral: umb[version],
    umb,
    invert: Boolean(raw?.invert),
    trig,
    echo,
    hz,
  };
}

export function parseDataLine(line: string, version: SumobotVersion): SensorSample | null {
  if (!line.startsWith('D,')) return null;
  const parts = line.split(',').map((token) => Number(token));
  if (parts.length < 14) return null;
  for (let i = 1; i < 14; i++) {
    if (!Number.isFinite(parts[i])) return null;
  }
  const ir: [number, number, number, number] = [parts[2], parts[3], parts[4], parts[5]];
  const s5raw = parts[6];
  return {
    t: parts[1],
    ir,
    s5: version === 'v1' ? -1 : s5raw,
    s5raw,
    a: [parts[7], parts[8], parts[9]],
    g: [parts[10], parts[11], parts[12]],
    d: parts[13],
  };
}

export function detectVersionMismatch(sample: SensorSample, version: SumobotVersion): string | null {
  if (version === 'v2' && sample.ir.some((v) => v > 1023)) {
    return 'Aviso: hay valores IR > 1023, que no corresponden a V2 (10 bits). ¿Es un SumoBot V1? Cambia el selector a V1.';
  }
  if (version === 'v1' && sample.s5raw !== -1) {
    return 'Aviso: el campo S5 trae un dato, pero V1 siempre envía -1. ¿Es un SumoBot V2? Cambia el selector a V2.';
  }
  return null;
}

export function isIrTriggered(value: number, threshold: number, invert: boolean): boolean {
  if (value < 0) return false;
  return invert ? value < threshold : value > threshold;
}

export function normalizeColorReading(dark: number, R: number, G: number, B: number): ColorNormalized {
  const r = Math.max(0, R - dark);
  const g = Math.max(0, G - dark);
  const b = Math.max(0, B - dark);
  const tot = r + g + b;
  const rNorm = tot > 0 ? r / tot : 0;
  const gNorm = tot > 0 ? g / tot : 0;
  const bNorm = tot > 0 ? b / tot : 0;
  const maxChannel = Math.max(rNorm, gNorm, bNorm) || 1;
  const cssColor = tot > 0
    ? `rgb(${Math.round((rNorm / maxChannel) * 255)},${Math.round((gNorm / maxChannel) * 255)},${Math.round((bNorm / maxChannel) * 255)})`
    : '#000000';

  return {
    rNorm,
    gNorm,
    bNorm,
    cssColor,
    saturated: Math.max(R, G, B) > 1000,
  };
}

export function buildSensorsProgramV1(): string {
  return `import time, board, keypad
from ideaboard import IdeaBoard

ib = IdeaBoard()

# Sensores infrarrojos analogicos
s1 = ib.AnalogIn(board.IO36)
s2 = ib.AnalogIn(board.IO39)
s3 = ib.AnalogIn(board.IO34)
s4 = ib.AnalogIn(board.IO35)
irs = [s1, s2, s3, s4]

# Boton fisico BOOT, pin IO0
keys = keypad.Keys(
    (board.IO0,),
    value_when_pressed=False,
    pull=True
)

# Ultrasonico opcional
sonar = None
try:
    from hcsr04 import HCSR04
    sonar = HCSR04(board.IO25, board.IO26)
    print("# Ultrasónico disponible")
except Exception as e:
    print("#ERR Ultrasonico no disponible:", e)

# Acelerometro y giroscopio opcionales
imu = None
try:
    from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC
    i2c = board.I2C()
    for addr in (0x6B, 0x6A):
        try:
            imu = LSM6DS3TRC(i2c, address=addr)
            print("# IMU disponible en", hex(addr))
            break
        except Exception:
            pass
    if imu is None:
        print("#ERR IMU no detectada")
except Exception as e:
    print("#ERR IMU:", e)

inicio = time.monotonic()
ultima_dist = 0
dist = -1

print("# Monitor listo")
while True:
    evento = keys.events.get()
    if evento:
        if evento.pressed:
            print("BOOT,PRESSED")
        elif evento.released:
            print("BOOT,RELEASED")

    ahora = time.monotonic()
    if sonar is not None and ahora - ultima_dist >= 0.12:
        try:
            dist = sonar.dist_cm()
            if dist is None:
                dist = -1
        except Exception:
            dist = -1
        ultima_dist = ahora

    ir = [s.value for s in irs]
    ax = ay = az = gx = gy = gz = 0.0

    if imu is not None:
        try:
            ax, ay, az = imu.acceleration
            gx, gy, gz = imu.gyro
        except Exception:
            pass

    t = int((time.monotonic() - inicio) * 1000)
    print("D,{},{},{},{},{},-1,{:.3f},{:.3f},{:.3f},{:.4f},{:.4f},{:.4f},{:.1f}".format(
        t, ir[0], ir[1], ir[2], ir[3],
        ax, ay, az, gx, gy, gz, dist
    ))
    time.sleep(0.05)
`;
}

export function buildSensorsProgramV2(cfg: SensorsConfig): string {
  const pyTrig = JSON.stringify(String(cfg.trig));
  const pyEcho = JSON.stringify(String(cfg.echo));
  const period = (1 / Math.min(50, Math.max(2, cfg.hz))).toFixed(3);

  return `import time, board, sys
try:
    import supervisor
except ImportError:
    supervisor = None
TRIG = ${pyTrig}
ECHO = ${pyEcho}
PERIODO = ${period}
PERIODO_SONAR = 0.1
SB = 0x34

i2c = board.I2C()

def rd(reg, buf):
    while not i2c.try_lock():
        pass
    try:
        i2c.writeto_then_readfrom(SB, bytes([reg]), buf)
    finally:
        i2c.unlock()
    return buf

def wr(data):
    while not i2c.try_lock():
        pass
    try:
        i2c.writeto(SB, bytes(data))
    finally:
        i2c.unlock()

sb = False
try:
    who = rd(0x10, bytearray(1))[0]
    fw = rd(0x11, bytearray(1))[0]
    print("#Placa de sensores 0x34: WHO_AM_I=0x%02X firmware=0x%02X" % (who, fw))
    sb = who == 0x34
    if not sb:
        print("#ERR WHO_AM_I inesperado (se esperaba 0x34)")
    if fw < 8:
        print("#ERR firmware 0x%02X antiguo: el color puede fallar" % fw)
except Exception as e:
    print("#ERR placa de sensores en 0x34:", e)

imu = None
try:
    from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC
    for a in (0x6B, 0x6A):
        try:
            imu = LSM6DS3TRC(i2c, address=a)
            print("#IMU LSM6DS3TRC en", hex(a))
            break
        except Exception:
            pass
    if imu is None:
        print("#ERR IMU no responde en 0x6B ni 0x6A")
except Exception as e:
    print("#ERR IMU", e)

sonar = None
modo = 0
try:
    from hcsr04 import HCSR04
    sonar = HCSR04(getattr(board, TRIG), getattr(board, ECHO))
    print("#SONAR hcsr04", TRIG, ECHO)
except Exception as e1:
    try:
        import adafruit_hcsr04
        sonar = adafruit_hcsr04.HCSR04(trigger_pin=getattr(board, TRIG), echo_pin=getattr(board, ECHO))
        modo = 1
        print("#SONAR adafruit_hcsr04", TRIG, ECHO)
    except Exception as e2:
        print("#ERR SONAR", e1, "|", e2)

abuf = bytearray(10)
cbuf = bytearray(9)
uno = bytearray(1)

def medir_color():
    try:
        antes = rd(0x28, uno)[0]
        wr([0x30, 2])
        fin = time.monotonic() + 0.5
        while True:
            time.sleep(0.03)
            b = rd(0x20, cbuf)
            if b[8] != antes:
                print("C,%d,%d,%d,%d" % (b[0] | b[1] << 8, b[2] | b[3] << 8, b[4] | b[5] << 8, b[6] | b[7] << 8))
                return
            if time.monotonic() > fin:
                print("#ERR la medición de color no terminó")
                return
    except Exception as e:
        print("#ERR color:", e)

cmd = ""
continuo = False

def ejecutar(c):
    global continuo
    if c == "C":
        medir_color()
    elif c == "K1":
        continuo = True
    elif c == "K0":
        continuo = False
    elif c.startswith("L,"):
        try:
            r, g, b = [max(0, min(255, int(x))) for x in c[2:].split(",")]
            wr([0x30, 1, r, g, b])
        except Exception as e:
            print("#ERR LED:", e)

print("#LISTO")
nerr = 0
nok = 0
tc = 0
t0 = time.monotonic()
ts = 0
dist = -1.0
a = (0.0, 0.0, 0.0)
g = (0.0, 0.0, 0.0)
v = [-1, -1, -1, -1, -1]
while True:
    t = time.monotonic()
    if supervisor is not None:
        while supervisor.runtime.serial_bytes_available:
            ch = sys.stdin.read(1)
            if ch == "\\n" or ch == "\\r":
                if cmd:
                    ejecutar(cmd.strip())
                cmd = ""
            else:
                cmd += ch
    if sb:
        try:
            rd(0x00, abuf)
            v = [abuf[2 * i] | (abuf[2 * i + 1] << 8) for i in range(5)]
        except Exception:
            v = [-1, -1, -1, -1, -1]
    if imu is not None:
        try:
            a = imu.acceleration
            g = imu.gyro
        except Exception:
            pass
    if sonar is not None and t - ts >= PERIODO_SONAR:
        ts = t
        try:
            d = sonar.dist_cm() if modo == 0 else sonar.distance
            dist = -1.0 if d is None else float(d)
            nok += 1
            if nok == 1:
                print("#SONAR primera lectura:", d)
        except Exception as e:
            dist = -1.0
            if nerr % 50 == 0:
                print("#ERR SONAR lectura (%d):" % (nerr + 1), repr(e))
            nerr += 1
    if continuo and sb and t - tc >= 0.25:
        tc = t
        medir_color()
    print("D,%d,%d,%d,%d,%d,%d,%.2f,%.2f,%.2f,%.3f,%.3f,%.3f,%.1f" % (int((t - t0) * 1000), v[0], v[1], v[2], v[3], v[4], a[0], a[1], a[2], g[0], g[1], g[2], dist))
    r = PERIODO - (time.monotonic() - t)
    if r > 0:
        time.sleep(r)
`;
}

export function buildDiagnosticsProgram(version: SumobotVersion): string {
  const sensorBlock = version === 'v1'
    ? `try:
    import analogio
    an = [analogio.AnalogIn(getattr(board, n)) for n in ("IO36", "IO39", "IO34", "IO35")]
    for k in range(5):
        print("#DIAG IR analógicos IO36,IO39,IO34,IO35:", [a.value for a in an])
        time.sleep(0.3)
    for a in an:
        a.deinit()
except Exception as e:
    print("#ERR IR analógicos:", e)
try:
    i2c = board.I2C()
    while not i2c.try_lock():
        pass
    print("#DIAG I2C:", [hex(x) for x in i2c.scan()])
    i2c.unlock()
    i2c.deinit()
except Exception as e:
    print("#ERR I2C", e)
`
    : `try:
    i2c = board.I2C()
    while not i2c.try_lock():
        pass
    print("#DIAG I2C:", [hex(x) for x in i2c.scan()])
    try:
        b1 = bytearray(1)
        i2c.writeto_then_readfrom(0x34, bytes([0x10]), b1)
        w = b1[0]
        i2c.writeto_then_readfrom(0x34, bytes([0x11]), b1)
        print("#DIAG placa de sensores 0x34: WHO_AM_I=0x%02X firmware=0x%02X" % (w, b1[0]))
        ab = bytearray(10)
        for k in range(5):
            i2c.writeto_then_readfrom(0x34, bytes([0x00]), ab)
            print("#DIAG analógicos S1..S5:", [ab[2 * i] | (ab[2 * i + 1] << 8) for i in range(5)])
            time.sleep(0.3)
    except Exception as e:
        print("#ERR placa de sensores 0x34:", e)
    i2c.unlock()
    i2c.deinit()
except Exception as e:
    print("#ERR I2C", e)
`;

  return `import sys, os, time, board, digitalio
print("#DIAG CircuitPython", sys.version, "| placa:", board.board_id)
try:
    print("#DIAG /lib:", sorted(os.listdir("/lib")))
except Exception as e:
    print("#DIAG /lib:", e)
for lib in ("sumobotv2", "hcsr04", "adafruit_hcsr04", "adafruit_lsm6ds", "adafruit_register"):
    try:
        __import__(lib)
        print("#DIAG librería", lib, "OK")
    except Exception as e:
        print("#DIAG librería", lib, "NO:", e)
${sensorBlock}EXCL = ("IO0","IO1","IO3","IO6","IO7","IO8","IO9","IO10","IO11","IO12","IO13","IO14","IO15","IO21","IO22")
SOLO_ENTRADA = ("IO34","IO35","IO36","IO39")
pins = {}
for n in sorted(dir(board)):
    if not n.startswith("IO") or n in EXCL:
        continue
    try:
        d = digitalio.DigitalInOut(getattr(board, n))
        d.direction = digitalio.Direction.INPUT
        pins[n] = d
    except Exception as e:
        print("#DIAG", n, "ocupado:", e)
print("#DIAG buscando ultrasónico (prueba cada pin como TRIG)...")
hallados = 0
for tn, t in pins.items():
    if tn in SOLO_ENTRADA:
        continue
    t.direction = digitalio.Direction.OUTPUT
    t.value = False
    time.sleep(0.003)
    otros = [(n, d) for n, d in pins.items() if n != tn]
    cuenta = {}
    for k in range(3):
        base = [d.value for n, d in otros]
        t.value = True
        time.sleep(0.00002)
        t.value = False
        visto = set()
        fin = time.monotonic_ns() + 6000000
        while time.monotonic_ns() < fin:
            i = 0
            for n, d in otros:
                if not base[i] and d.value:
                    visto.add(n)
                i += 1
        for n in visto:
            cuenta[n] = cuenta.get(n, 0) + 1
        time.sleep(0.07)
    t.direction = digitalio.Direction.INPUT
    for n, c in cuenta.items():
        if c == 3:
            hallados += 1
            print("#ULTRA", tn, n)
if not hallados:
    print("#ERR DIAG ningún par TRIG/ECHO respondió. Revisa alimentación (5 V) y cables del HC-SR04.")
print("#DIAG fin")
`;
}

export function buildDownloadableCodePy(version: SumobotVersion, cfg: SensorsConfig): string {
  if (version === 'v1') {
    return (
      '# SumoBot V1: IR analógicos IO36/IO39/IO34/IO35 + botón BOOT (IO0)\n' +
      '# Formato: D,t_ms,IR1,IR2,IR3,IR4,-1,ax,ay,az,gx,gy,gz,dist_cm  |  eventos: BOOT,PRESSED / BOOT,RELEASED\n' +
      buildSensorsProgramV1()
    );
  }
  return (
    '# SumoBot v2: transmite todos los sensores por USB\n' +
    '# Formato: D,t_ms,S1,S2,S3,S4,S5,ax,ay,az,gx,gy,gz,dist_cm\n' +
    '# Comandos por serie: C (medir color), K1/K0 (color continuo), L,r,g,b (LED)\n' +
    buildSensorsProgramV2(cfg)
  );
}

export function stripAnsiSequences(text: string): string {
  return text
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b\][^\x07\x1b]*$/g, '')
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
    .replace(/\x1b\[[0-9;?]*$/g, '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
}

export function matchNormalReplPrompt(rxBuffer: string): boolean {
  const clean = stripAnsiSequences(rxBuffer);
  return /(?:^|[\r\n])>>>\s*$/.test(clean) || /^>>>\s*$/.test(clean.trimStart());
}

export function matchRawReplPrompt(rxBuffer: string): boolean {
  const clean = stripAnsiSequences(rxBuffer);
  return /raw REPL; CTRL-B to exit[\s\S]*?>\s*$/.test(clean);
}

export function matchPressAnyKeyPrompt(rxBuffer: string): boolean {
  const clean = stripAnsiSequences(rxBuffer);
  return /Press any key to enter the REPL/i.test(clean);
}


