export const ROVER_UART_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const ROVER_NAME_PREFIX = 'Rover';

export const ROVER_MODES: Record<string, { es: string; en: string }> = {
  I: { es: 'Quieto', en: 'Idle' },
  M: { es: 'Manual', en: 'Manual' },
  T: { es: 'Girando', en: 'Turning' },
  D: { es: 'Avanzando', en: 'Driving' },
  W: { es: 'Esperando', en: 'Waiting' },
  C: { es: 'Calibrando', en: 'Calibrating' },
};

export const ROVER_COMMANDS = [
  'STOP',
  'MOTOR',
  'PING',
  'STAT',
  'SET',
  'FWD',
  'BACK',
  'TURN',
  'FACE',
  'HEADING',
  'WAIT',
  'ZERO',
  'CAL',
  'EJE',
] as const;

export type RoverPresetKey = 'cuadrado' | 'idavuelta' | 'zigzag' | 'giro360';

export const ROVER_PRESETS: Record<RoverPresetKey, string> = {
  cuadrado:
    '# Cuadrado: avanzar y girar 90° cuatro veces\nFWD|1.5\nTURN|90\nFWD|1.5\nTURN|90\nFWD|1.5\nTURN|90\nFWD|1.5\nTURN|90',
  idavuelta: '# Ida y vuelta\nFWD|2\nTURN|180\nFWD|2\nTURN|180',
  zigzag: '# Zigzag\nTURN|45\nFWD|1\nTURN|-90\nFWD|1\nTURN|90\nFWD|1\nTURN|-45',
  giro360:
    '# Calibrar escala: marca el frente, ejecuta,\n# y compara. Ajusta GS si no vuelve exacto.\nZERO\nWAIT|1\nTURN|360|0.3\nWAIT|1\nSTAT',
};

export interface RoverParamMeta {
  key:
    | 'KP'
    | 'KI'
    | 'KD'
    | 'MAXC'
    | 'VMIN'
    | 'RAMPA'
    | 'TVEL'
    | 'TMIN'
    | 'TLENTO'
    | 'TOL'
    | 'VEL'
    | 'RG'
    | 'GS'
    | 'VERIF'
    | 'AEJE'
    | 'ASIG'
    | 'UARR'
    | 'UCHO'
    | 'VENT'
    | 'TRIM';
  defaultValue: number;
  labelEs: string;
  labelEn: string;
}

export const ROVER_PARAM_KEYS: readonly RoverParamMeta[] = [
  { key: 'KP', defaultValue: 0.03, labelEs: 'KP · avance P (0.03)', labelEn: 'KP · drive P (0.03)' },
  { key: 'KI', defaultValue: 0.015, labelEs: 'KI · avance I (0.015)', labelEn: 'KI · drive I (0.015)' },
  { key: 'KD', defaultValue: 0.002, labelEs: 'KD · avance D (0.002)', labelEn: 'KD · drive D (0.002)' },
  { key: 'MAXC', defaultValue: 0.45, labelEs: 'MAXC · corrección máx. (0.45)', labelEn: 'MAXC · max correction (0.45)' },
  { key: 'VMIN', defaultValue: 0.12, labelEs: 'VMIN · inicio rampa (0.12)', labelEn: 'VMIN · ramp start (0.12)' },
  { key: 'RAMPA', defaultValue: 0.25, labelEs: 'RAMPA · arranque s (0.25)', labelEn: 'RAMPA · ramp s (0.25)' },
  { key: 'TVEL', defaultValue: 0.35, labelEs: 'TVEL · vel. giro defecto (0.35)', labelEn: 'TVEL · default turn (0.35)' },
  { key: 'TMIN', defaultValue: 0.17, labelEs: 'TMIN · giro mínimo (0.17)', labelEn: 'TMIN · min turn power (0.17)' },
  { key: 'TLENTO', defaultValue: 35.0, labelEs: 'TLENTO · frenado ° (35)', labelEn: 'TLENTO · slow zone ° (35)' },
  { key: 'TOL', defaultValue: 1.5, labelEs: 'TOL · tolerancia ° (1.5)', labelEn: 'TOL · tolerance ° (1.5)' },
  { key: 'VEL', defaultValue: 0.5, labelEs: 'VEL · vel. avance defecto (0.5)', labelEn: 'VEL · default drive (0.5)' },
  { key: 'RG', defaultValue: 1.0, labelEs: 'RG · ganancia motor 2 (1.0)', labelEn: 'RG · motor 2 gain (1.0)' },
  { key: 'GS', defaultValue: 1.0, labelEs: 'GS · escala giroscopio (1.0)', labelEn: 'GS · gyro scale (1.0)' },
  { key: 'VERIF', defaultValue: 1, labelEs: 'VERIF · verif. IMU 0/1 (1)', labelEn: 'VERIF · IMU check 0/1 (1)' },
  { key: 'AEJE', defaultValue: -1, labelEs: 'AEJE · eje frente -1/0/1/2 (-1)', labelEn: 'AEJE · fwd axis -1/0/1/2 (-1)' },
  { key: 'ASIG', defaultValue: 1, labelEs: 'ASIG · signo eje +1/-1 (1)', labelEn: 'ASIG · axis sign +1/-1 (1)' },
  { key: 'UARR', defaultValue: 0.04, labelEs: 'UARR · pulso arranque g (0.04)', labelEn: 'UARR · launch pulse g (0.04)' },
  { key: 'UCHO', defaultValue: 0.35, labelEs: 'UCHO · umbral choque g (0.35)', labelEn: 'UCHO · crash thresh g (0.35)' },
  { key: 'VENT', defaultValue: 0.5, labelEs: 'VENT · ventana arranque s (0.5)', labelEn: 'VENT · launch window s (0.5)' },
  { key: 'TRIM', defaultValue: 1, labelEs: 'TRIM · aprender balance 0/1 (1)', labelEn: 'TRIM · learn trim 0/1 (1)' },
] as const;

export function normalizeAngle(angle: number): number {
  const a = (((angle + 180) % 360) + 360) % 360 - 180;
  return a === -180 ? 180 : a;
}

export function formatAngle(angle: number): string {
  return `${angle > 0 ? '+' : ''}${angle.toFixed(1)}°`;
}

export function formatShortNum(value: number): string {
  return String(Number(Number(value).toFixed(2)));
}

function fmtCompactG(v: number, signed = true): string {
  const t = signed ? `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(2)}` : v.toFixed(2);
  if (Math.abs(v) < 1) {
    return t.replace('0.', '.');
  }
  return t;
}

export function polarPoint(angleDeg: number, radius: number, cx = 200, cy = 200): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + radius * Math.sin(rad), cy - radius * Math.cos(rad)];
}

export function mixJoystickToMotors(x: number, y: number, vmax: number): string {
  const v = -y * vmax;
  const w = x * vmax * 0.6;
  const left = Math.max(-1, Math.min(1, v + w));
  const right = Math.max(-1, Math.min(1, v - w));
  return `MOTOR|${formatShortNum(left)}|${formatShortNum(right)}`;
}

export function validateSequenceLines(
  text: string,
): { ok: true; lines: string[] } | { ok: false; error: string } {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  const allowed = new Set<string>(ROVER_COMMANDS);
  const bad = lines.find((l) => !allowed.has(l.split('|')[0].toUpperCase()));
  if (bad) {
    return { ok: false, error: `Orden desconocida: ${bad}` };
  }
  if (lines.length > 30) {
    return { ok: false, error: 'Máximo 30 órdenes por secuencia' };
  }
  return { ok: true, lines };
}

export type TelemetryEvent =
  | { type: 'heading'; heading: number; mode: string; queueLen: string }
  | { type: 'ref'; ref: number }
  | { type: 'comment'; message: string; isError: boolean; isWarning: boolean }
  | { type: 'raw'; line: string };

export function parseTelemetryLine(rawLine: string): TelemetryEvent | null {
  const l = rawLine.trim();
  if (!l) return null;
  if (l.startsWith('H,')) {
    const [, hStr, mode = 'I', queueLen = '0'] = l.split(',');
    const heading = parseFloat(hStr);
    if (!Number.isFinite(heading)) return { type: 'raw', line: l };
    return { type: 'heading', heading, mode, queueLen };
  }
  if (l.startsWith('R,')) {
    const ref = parseFloat(l.slice(2));
    if (!Number.isFinite(ref)) return { type: 'raw', line: l };
    return { type: 'ref', ref };
  }
  if (l.startsWith('#')) {
    const message = l.slice(1).trim();
    return {
      type: 'comment',
      message,
      isError: /^(err|choque)/i.test(message),
      isWarning: /^aviso/i.test(message),
    };
  }
  return { type: 'raw', line: l };
}

export type RoverDiagnostic =
  | { kind: 'rgSug'; rg: number }
  | { kind: 'axis'; axis: string; pulse?: string; verif?: number }
  | { kind: 'axisUncalibrated' }
  | { kind: 'emax'; maxErrorDeg: number; atSec: number; maxCorr: number }
  | { kind: 'accelSummary'; launchG: string; brakeG: string; vibG: string }
  | { kind: 'paramSet'; key: string; value: number };

export function parseRoverDiagnostic(message: string): RoverDiagnostic | null {
  const m = message.trim();

  const rgMatch = /^RG\s+sug\s+(-?\d+(?:\.\d+)?)$/i.exec(m);
  if (rgMatch) {
    const rg = Number(rgMatch[1]);
    if (Number.isFinite(rg)) return { kind: 'rgSug', rg };
  }

  if (/^eje\s+sin\s+calibrar$/i.test(m)) {
    return { kind: 'axisUncalibrated' };
  }

  const ejePulseMatch = /^eje\s+([XYZ][+-])\s+p(\.\d+|\d+(?:\.\d+)?)$/i.exec(m);
  if (ejePulseMatch) {
    return { kind: 'axis', axis: ejePulseMatch[1].toUpperCase(), pulse: ejePulseMatch[2] };
  }

  const ejeStatMatch = /^eje\s+([XYZ][+-])\s+verif\s+(\d+)$/i.exec(m);
  if (ejeStatMatch) {
    return {
      kind: 'axis',
      axis: ejeStatMatch[1].toUpperCase(),
      verif: Number(ejeStatMatch[2]),
    };
  }

  const emaxMatch = /^emax\s+(-?\d+(?:\.\d+)?)@(\d+(?:\.\d+)?)\s+c(\.\d+|\d+(?:\.\d+)?)$/i.exec(m);
  if (emaxMatch) {
    return {
      kind: 'emax',
      maxErrorDeg: Number(emaxMatch[1]),
      atSec: Number(emaxMatch[2]),
      maxCorr: Number(emaxMatch[3]),
    };
  }

  const accelMatch = /^a([+-]?(?:\.\d+|\d+(?:\.\d+)?))\s+f([+-]?(?:\.\d+|\d+(?:\.\d+)?))\s+v(\.\d+|\d+(?:\.\d+)?)$/i.exec(
    m,
  );
  if (accelMatch) {
    return {
      kind: 'accelSummary',
      launchG: accelMatch[1],
      brakeG: accelMatch[2],
      vibG: accelMatch[3],
    };
  }

  const paramMatch = /^([A-Z]+)=(-?\d+(?:\.\d+)?)$/.exec(m);
  if (paramMatch) {
    const value = Number(paramMatch[2]);
    if (Number.isFinite(value)) {
      return { kind: 'paramSet', key: paramMatch[1], value };
    }
  }

  return null;
}

export interface SimParams {
  KP: number;
  KI: number;
  KD: number;
  MAXC: number;
  VMIN: number;
  RAMPA: number;
  TVEL: number;
  TMIN: number;
  TLENTO: number;
  TOL: number;
  VEL: number;
  RG: number;
  GS: number;
  VERIF: number;
  AEJE: number;
  ASIG: number;
  UARR: number;
  UCHO: number;
  VENT: number;
  TRIM: number;
}

type SimCmd =
  | ['FWD' | 'BACK', number, number | null]
  | ['TURN' | 'FACE', number, number | null]
  | ['HEADING', number, number, number]
  | ['WAIT', number]
  | ['ZERO' | 'CAL' | 'EJE'];

export class RoverSimulado {
  h = 0;
  ref = 0;
  w = 0;
  modo: 'I' | 'M' | 'T' | 'D' | 'W' | 'C' = 'I';
  cola: SimCmd[] = [];
  mov: Record<string, number | null> = {};
  m1 = 0;
  m2 = 0;
  t = 0;
  tMotor = 0;
  tTel = 0;
  tRef = 0;
  refEnv: string | null = null;
  sesgo = 0.03;
  trim: { 1: number; '-1': number } = { 1: 0, '-1': 0 };
  avisoEjeEnviado = false;
  P: SimParams = {
    KP: 0.03,
    KI: 0.015,
    KD: 0.002,
    MAXC: 0.45,
    VMIN: 0.12,
    RAMPA: 0.25,
    TVEL: 0.35,
    TMIN: 0.17,
    TLENTO: 35,
    TOL: 1.5,
    VEL: 0.5,
    RG: 1,
    GS: 1,
    VERIF: 1,
    AEJE: -1,
    ASIG: 1,
    UARR: 0.04,
    UCHO: 0.35,
    VENT: 0.5,
    TRIM: 1,
  };
  private onTx: (line: string) => void;
  private noiseEnabled: boolean;

  constructor(onTx: (line: string) => void, initialTimeSec = 0, noiseEnabled = true) {
    this.onTx = onTx;
    this.t = initialTimeSec;
    this.noiseEnabled = noiseEnabled;
  }

  private tx(s: string) {
    this.onTx(s.slice(0, 19) + '\n');
  }

  private motores(l: number, r: number) {
    this.m1 = Math.max(-1, Math.min(1, l));
    this.m2 = Math.max(-1, Math.min(1, r * this.P.RG));
  }

  private fin(msg?: string) {
    this.motores(0, 0);
    this.modo = 'I';
    this.mov = {};
    if (msg) this.tx(msg);
  }

  private cercano(a: number): number {
    return this.h + normalizeAngle(a - normalizeAngle(this.h));
  }

  private ejeCalibrado(): boolean {
    const e = Math.trunc(this.P.AEJE);
    return e === 0 || e === 1 || e === 2;
  }

  recibir(l: string) {
    const p = l.trim().split('|');
    const c = (p[0] || '').toUpperCase();
    const numArg = (idx: number, def: number) =>
      p[idx] !== undefined && p[idx] !== '' ? Number(p[idx]) : def;
    const optNumArg = (idx: number): number | null =>
      p[idx] !== undefined && p[idx] !== '' ? Number(p[idx]) : null;

    if (c === 'STOP') {
      this.cola = [];
      this.ref = this.h;
      this.fin('# STOP');
      return;
    }
    if (c === 'PING') {
      this.tx('# PONG Sim');
      return;
    }
    if (c === 'STAT') {
      this.tx('# drift 0.00000');
      this.tx(`# RG ${this.P.RG} GS ${this.P.GS}`);
      this.tx(`# KP ${this.P.KP} KI ${this.P.KI}`);
      this.tx(`# trim ${fmtCompactG(this.trim[1])} ${fmtCompactG(this.trim['-1'])}`);
      this.tx(`# TMIN ${this.P.TMIN}`);
      if (this.ejeCalibrado()) {
        const names = 'XYZ';
        const axis = names[Math.trunc(this.P.AEJE)] ?? 'Y';
        const sign = this.P.ASIG > 0 ? '+' : '-';
        this.tx(`# eje ${axis}${sign} verif ${Math.trunc(this.P.VERIF)}`);
      } else {
        this.tx('# eje sin calibrar');
      }
      return;
    }
    if (c === 'SET') {
      const k = (p[1] || '').toUpperCase() as keyof SimParams;
      const val = Number(p[2]);
      if (k in this.P && Number.isFinite(val)) {
        this.P[k] = val;
        if (k === 'RG' || k === 'TRIM') {
          this.trim[1] = 0;
          this.trim['-1'] = 0;
        }
        this.tx(`# ${k}=${this.P[k]}`);
      } else {
        this.tx(`# err clave ${String(k)}`);
      }
      return;
    }
    if (c === 'MOTOR') {
      if (this.modo !== 'M') {
        this.cola = [];
        this.fin();
        this.modo = 'M';
      }
      this.motores(numArg(1, 0), numArg(2, 0));
      this.tMotor = this.t;
      return;
    }

    let cmd: SimCmd;
    if (c === 'FWD' || c === 'BACK') {
      cmd = [c, Math.max(0, numArg(1, NaN)), optNumArg(2)];
    } else if (c === 'TURN' || c === 'FACE') {
      cmd = [c, numArg(1, NaN), optNumArg(2)];
    } else if (c === 'HEADING') {
      cmd = ['HEADING', numArg(1, NaN), numArg(2, NaN), Math.max(0, numArg(3, NaN))];
    } else if (c === 'WAIT') {
      cmd = ['WAIT', Math.max(0, numArg(1, NaN))];
    } else if (c === 'ZERO' || c === 'CAL' || c === 'EJE') {
      cmd = [c];
    } else {
      this.tx(`# err ? ${c}`);
      return;
    }

    if (cmd.some((v) => typeof v === 'number' && Number.isNaN(v))) {
      this.tx(`# err params ${c}`);
      return;
    }
    if (this.modo === 'M') this.fin();
    this.cola.push(cmd);
    this.tx(`# ok ${c}`);
  }

  private iniciarAvance(obj: number, vel: number, dur: number, t: number, detectarEje = false) {
    let verif = this.P.VERIF >= 1 && vel !== 0 && !detectarEje;
    if (verif && !this.ejeCalibrado()) {
      verif = false;
      if (!this.avisoEjeEnviado) {
        this.avisoEjeEnviado = true;
        this.tx('# aviso: falta EJE');
      }
    }
    this.modo = 'D';
    this.mov = {
      obj,
      vel,
      dur,
      t0: t,
      integral: 0,
      emax: 0,
      tEmax: 0,
      cmax: 0,
      cSuma: 0,
      nReg: 0,
      s: vel >= 0 ? 1 : -1,
      verif: verif ? 1 : 0,
      eje: detectarEje ? 1 : 0,
    };
  }

  private iniciar(cmd: SimCmd) {
    const t = this.t;
    const c = cmd[0];
    if (c === 'FWD' || c === 'BACK' || c === 'HEADING') {
      if (c === 'HEADING') {
        const obj = this.cercano(cmd[1]);
        this.ref = obj;
        this.iniciarAvance(obj, cmd[2], cmd[3], t, false);
      } else {
        // Match code.py: FWD and BACK keep the starting heading without changing ref
        const dur = cmd[1];
        const vel = Math.abs(cmd[2] ?? this.P.VEL) * (c === 'BACK' ? -1 : 1);
        this.iniciarAvance(this.h, vel, dur, t, false);
      }
    } else if (c === 'TURN' || c === 'FACE') {
      const target = c === 'TURN' ? this.ref + cmd[1] : this.cercano(cmd[1]);
      this.ref = target;
      this.modo = 'T';
      this.mov = {
        obj: target,
        vel: Math.abs(cmd[2] ?? this.P.TVEL),
        t0: t,
        tmax: 3 + Math.abs(target - this.h) / 40,
        tOk: null,
      };
    } else if (c === 'WAIT') {
      this.modo = 'W';
      this.mov = { dur: cmd[1], t0: t };
    } else if (c === 'ZERO') {
      this.h = 0;
      this.ref = 0;
      this.tx('# fin ZERO');
    } else if (c === 'CAL') {
      this.modo = 'C';
      this.mov = { t0: t };
    } else if (c === 'EJE') {
      this.iniciarAvance(this.h, Math.abs(this.P.VEL), 0.5, t, true);
    }
  }

  private cerrarAvance(err: number) {
    const m = this.mov;
    const isEje = Boolean(m.eje);
    const isVerif = Boolean(m.verif);
    const vel = m.vel ?? 0;
    const nReg = m.nReg ?? 0;
    const cSuma = m.cSuma ?? 0;
    const emax = m.emax ?? 0;
    const tEmax = m.tEmax ?? 0;
    const cmax = m.cmax ?? 0;
    const dirKey: 1 | '-1' = (m.s ?? 1) >= 0 ? 1 : '-1';

    let rgSug: number | null = null;
    if (!isEje && nReg >= 20 && vel !== 0) {
      const cAvg = cSuma / nReg;
      if (this.P.TRIM >= 1) {
        this.trim[dirKey] = Math.max(-0.8, Math.min(0.8, 0.5 * this.trim[dirKey] + (0.5 * cAvg) / vel));
      }
      if (Math.abs(vel + cAvg) > 0.05) {
        rgSug = (this.P.RG * (vel - cAvg)) / (vel + cAvg);
      }
    }

    this.fin(`# fin ${normalizeAngle(this.h).toFixed(1)} e${(-err).toFixed(1)}`);
    if (isEje) {
      this.P.AEJE = 1;
      this.P.ASIG = 1;
      this.tx('# eje Y+ p.14');
      return;
    }

    this.tx(`#emax ${emax.toFixed(1)}@${tEmax.toFixed(1)} c${fmtCompactG(cmax, false)}`);
    if (rgSug !== null) {
      this.tx(`# RG sug ${rgSug.toFixed(3)}`);
    }
    if (isVerif) {
      this.tx('#a+.12 f-.14 v.02');
    }
  }

  stepTo(ahora: number) {
    const dt = Math.min(0.05, Math.max(0, ahora - this.t));
    this.t = ahora;
    const noise = this.noiseEnabled ? (Math.random() - 0.5) * 2 : 0;
    const wObj = (260 * (this.m1 * (1 - this.sesgo) - this.m2)) / 2 + noise;
    this.w += (wObj - this.w) * Math.min(1, dt * 14);
    if (this.modo !== 'C') this.h += this.w * dt;

    const P = this.P;
    const m = this.mov;
    if (this.modo === 'M' && ahora - this.tMotor > 0.6) {
      this.ref = this.h;
      this.fin();
    } else if (this.modo === 'D') {
      const elapsed = ahora - (m.t0 ?? ahora);
      const err = (m.obj ?? 0) - this.h;
      if (elapsed >= (m.dur ?? 0)) {
        this.cerrarAvance(err);
      } else {
        const escala = P.RAMPA > 0 ? Math.min(1, elapsed / P.RAMPA) : 1;
        const vabs = Math.abs(m.vel ?? 0);
        const vmin = Math.min(P.VMIN, vabs);
        const s = m.s ?? 1;
        const v = s * (vmin + (vabs - vmin) * escala);

        const lim = P.KI > 0 ? P.MAXC / P.KI : 0;
        m.integral = Math.max(-lim, Math.min(lim, (m.integral ?? 0) + err * dt));
        const pid = P.KP * err + P.KI * (m.integral ?? 0) - P.KD * this.w;
        const dirKey: 1 | '-1' = s >= 0 ? 1 : '-1';
        const ff = P.TRIM >= 1 ? this.trim[dirKey] * v : 0;
        const corr = Math.max(-P.MAXC, Math.min(P.MAXC, ff + pid));

        if (Math.abs(err) > (m.emax ?? 0)) {
          m.emax = Math.abs(err);
          m.tEmax = elapsed;
        }
        m.cmax = Math.max(m.cmax ?? 0, Math.abs(corr));
        if (escala >= 1 && elapsed > P.RAMPA + 0.3) {
          m.cSuma = (m.cSuma ?? 0) + corr;
          m.nReg = (m.nReg ?? 0) + 1;
        }
        this.motores(v + corr, v - corr);
      }
    } else if (this.modo === 'T') {
      const err = (m.obj ?? 0) - this.h;
      if (Math.abs(err) <= P.TOL) {
        this.motores(0, 0);
        if (Math.abs(this.w) < 15) {
          if (m.tOk === null) m.tOk = ahora;
          else if (ahora - m.tOk > 0.12) {
            this.fin(`# fin ${normalizeAngle(this.h).toFixed(1)}`);
          }
        } else {
          m.tOk = null;
        }
      } else {
        m.tOk = null;
        const vmax = Math.max(m.vel ?? P.TVEL, P.TMIN);
        const v = P.TMIN + (vmax - P.TMIN) * Math.min(1, Math.abs(err) / P.TLENTO);
        if (err > 0) this.motores(v, -v);
        else this.motores(-v, v);
      }
      if (this.modo === 'T' && ahora - (m.t0 ?? ahora) > (m.tmax ?? 5)) {
        this.fin(`# err tiempo ${err.toFixed(1)}`);
      }
    } else if (this.modo === 'W' && ahora - (m.t0 ?? ahora) >= (m.dur ?? 0)) {
      this.fin('# fin WAIT');
    } else if (this.modo === 'C' && ahora - (m.t0 ?? ahora) >= 2.5) {
      this.fin('# fin CAL');
    }

    if (this.modo === 'I' && this.cola.length > 0) {
      const nextCmd = this.cola.shift();
      if (nextCmd) this.iniciar(nextCmd);
    }

    if (ahora - this.tTel >= 0.2) {
      this.tTel = ahora;
      this.tx(
        `H,${normalizeAngle(this.h).toFixed(1)},${this.modo},${Math.min(this.cola.length, 9)}`,
      );
      const r = normalizeAngle(this.ref).toFixed(1);
      if (r !== this.refEnv || ahora - this.tRef > 1) {
        this.tRef = ahora;
        this.refEnv = r;
        this.tx(`R,${r}`);
      }
    }
  }
}
