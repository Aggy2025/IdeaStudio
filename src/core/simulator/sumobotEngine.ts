export type OpponentMode = 'none' | 'static' | 'patrol' | 'aggressive';

export interface RobotPose {
  x: number; // cm, 0 = dojo center
  y: number; // cm, 0 = dojo center
  heading: number; // radians, 0 = +X (right), -PI/2 = up
}

export interface IrSensorReading {
  pin: 'IO36' | 'IO39' | 'IO34' | 'IO35';
  label: string;
  x: number;
  y: number;
  analogValue: number; // 0..65535 (white ~2100, black ~45000)
  onWhite: boolean;
}

export interface ExplorerHardwareState {
  matrix: number[]; // length 25 (row-major y*5 + x, values 0 or 1)
  matrixBrightness: number; // 0..1
  temp: number; // Celsius (-10..60)
  humid: number; // % (0..100)
  light: number; // % (0..100)
  buttons: [boolean, boolean, boolean]; // A, B, C held state
}

export interface SumoV2HardwareState {
  led: [number, number, number]; // RGB 0..255
  ir: [number, number, number, number]; // 4x 10-bit 0..1023
  color: [number, number, number]; // normalized RGB proportions summing to 1
  detector: number; // 0..1023
}

export interface SimulatorHardwareState {
  motor1: number; // -1..1
  motor2: number; // -1..1
  pixel: [number, number, number];
  brightness: number;
  servo1Angle: number;
  bootPressed: boolean;
  irSensors: IrSensorReading[];
  irBitmask: number; // 4-bit int: (FL<<3)|(FR<<2)|(BL<<1)|BR
  ultrasonicCm: number; // -1 if nothing in beam/range, else cm
  accel: [number, number, number];
  gyro: [number, number, number];
  robot: RobotPose;
  opponent: RobotPose & { active: boolean; mode: OpponentMode; vx: number; vy: number };
  trail: Array<{ x: number; y: number }>;
  outOfRing: boolean;
  opponentOutOfRing: boolean;
  elapsedSeconds: number;
  explorer: ExplorerHardwareState;
  sumov2: SumoV2HardwareState;
}

export const DOJO_SPECS = {
  matSizeCm: 100,
  outerRadiusCm: 45, // 90cm diameter
  innerRadiusCm: 40, // 80cm diameter (5cm white ring)
  robotRadiusCm: 7,
  opponentRadiusCm: 7.5,
  maxSpeedCmPerSec: 36,
  wheelBaseCm: 12,
};

export function hsvToRgb(hue255: number): [number, number, number] {
  const h = (((hue255 % 256) + 256) % 256) / 256;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const q = 1 - f;
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0:
      r = 1;
      g = f;
      b = 0;
      break;
    case 1:
      r = q;
      g = 1;
      b = 0;
      break;
    case 2:
      r = 0;
      g = 1;
      b = f;
      break;
    case 3:
      r = 0;
      g = q;
      b = 1;
      break;
    case 4:
      r = f;
      g = 0;
      b = 1;
      break;
    case 5:
      r = 1;
      g = 0;
      b = q;
      break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export function isPointOnWhiteRing(x: number, y: number): boolean {
  const r = Math.hypot(x, y);
  return r >= DOJO_SPECS.innerRadiusCm && r <= DOJO_SPECS.outerRadiusCm;
}

export function computeIrSensors(pose: RobotPose): {
  sensors: IrSensorReading[];
  bitmask: number;
} {
  const offsets: Array<{
    pin: IrSensorReading['pin'];
    label: string;
    lx: number;
    ly: number;
  }> = [
    { pin: 'IO36', label: 'FL', lx: 5.5, ly: -5.2 },
    { pin: 'IO39', label: 'FR', lx: 5.5, ly: 5.2 },
    { pin: 'IO34', label: 'BL', lx: -5.5, ly: -5.2 },
    { pin: 'IO35', label: 'BR', lx: -5.5, ly: 5.2 },
  ];

  const cos = Math.cos(pose.heading);
  const sin = Math.sin(pose.heading);
  let bitmask = 0;

  const sensors: IrSensorReading[] = offsets.map((o) => {
    const wx = pose.x + o.lx * cos - o.ly * sin;
    const wy = pose.y + o.lx * sin + o.ly * cos;
    const onWhite = isPointOnWhiteRing(wx, wy);
    bitmask = (bitmask << 1) | (onWhite ? 1 : 0);
    return {
      pin: o.pin,
      label: o.label,
      x: wx,
      y: wy,
      analogValue: onWhite ? 2100 : 44500,
      onWhite,
    };
  });

  return { sensors, bitmask };
}

export function computeUltrasonicDistanceCm(
  robot: RobotPose,
  opponent: { x: number; y: number; active: boolean },
): number {
  if (!opponent.active) return -1;

  const dx = opponent.x - robot.x;
  const dy = opponent.y - robot.y;
  const centerDist = Math.hypot(dx, dy);
  if (centerDist > 120) return -1;

  const angleToOpp = Math.atan2(dy, dx);
  let diff = angleToOpp - robot.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // HC-SR04 effective cone ~ +/- 18 deg (0.32 rad)
  const angularRadius = Math.atan2(DOJO_SPECS.opponentRadiusCm, Math.max(1, centerDist));
  if (Math.abs(diff) <= 0.30 + angularRadius) {
    const surfaceDist = Math.max(
      2,
      centerDist - DOJO_SPECS.robotRadiusCm - DOJO_SPECS.opponentRadiusCm,
    );
    return Number(surfaceDist.toFixed(1));
  }
  return -1;
}

export type StartingMode = 0 | 1 | 2; // 0: Frente a frente (R1), 1: Lado a lado opuestos (R2), 2: Espalda con espalda (R3)

export function getStartingModeForRound(roundNumber: number): StartingMode {
  if (roundNumber === 2) return 1;
  if (roundNumber === 3) return 2;
  return 0;
}

export function createInitialHardwareState(
  opponentMode: OpponentMode = 'patrol',
  startingMode: StartingMode = 0,
): SimulatorHardwareState {
  let robot: RobotPose;
  let opponentX: number;
  let opponentHeading: number;
  if (startingMode === 1) {
    // Ronda 2 — Lado a lado en direcciones opuestas (reglamento CENFOTEC)
    robot = { x: -13, y: 0, heading: -Math.PI / 2 };
    opponentX = 13;
    opponentHeading = Math.PI / 2;
  } else if (startingMode === 2) {
    // Ronda 3 — Espalda con espalda (partes posteriores orientadas mutuamente)
    robot = { x: -14, y: 0, heading: Math.PI };
    opponentX = 14;
    opponentHeading = 0;
  } else {
    // Ronda 1 — Frente a frente con la parte trasera cerca del borde blanco
    robot = { x: -24, y: 0, heading: 0 };
    opponentX = 24;
    opponentHeading = Math.PI;
  }
  const opponent = {
    x: opponentX,
    y: 0,
    heading: opponentHeading,
    active: opponentMode !== 'none',
    mode: opponentMode,
    vx: 0,
    vy: 0,
  };
  const ir = computeIrSensors(robot);
  const dist = computeUltrasonicDistanceCm(robot, opponent);
  return {
    motor1: 0,
    motor2: 0,
    pixel: [0, 0, 0],
    brightness: 0.4,
    servo1Angle: 90,
    bootPressed: false,
    irSensors: ir.sensors,
    irBitmask: ir.bitmask,
    ultrasonicCm: dist,
    accel: [0, 0, 9.81],
    gyro: [0, 0, 0],
    robot,
    opponent,
    trail: [{ x: robot.x, y: robot.y }],
    outOfRing: false,
    opponentOutOfRing: false,
    elapsedSeconds: 0,
    explorer: {
      matrix: Array(25).fill(0),
      matrixBrightness: 0.3,
      temp: 25.0,
      humid: 50.0,
      light: 50,
      buttons: [false, false, false],
    },
    sumov2: {
      led: [0, 0, 0],
      ir: [0, 0, 0, 0],
      color: [1 / 3, 1 / 3, 1 / 3],
      detector: 0,
    },
  };
}

export type TestScenarioPreset = 'center' | 'sonar_target' | 'white_line';

export function createTestBenchHardwareState(
  scenario: TestScenarioPreset = 'center',
): SimulatorHardwareState {
  const base = createInitialHardwareState('none', 0);
  let robot: RobotPose;
  let opponent = {
    x: 24,
    y: 0,
    heading: Math.PI,
    active: false,
    mode: 'none' as OpponentMode,
    vx: 0,
    vy: 0,
  };

  if (scenario === 'sonar_target') {
    robot = { x: 0, y: 12, heading: -Math.PI / 2 };
    opponent = {
      x: 0,
      y: -22,
      heading: Math.PI / 2,
      active: true,
      mode: 'static',
      vx: 0,
      vy: 0,
    };
  } else if (scenario === 'white_line') {
    robot = { x: 0, y: -35.5, heading: -Math.PI / 2 };
  } else {
    robot = { x: 0, y: 0, heading: -Math.PI / 2 };
  }

  const ir = computeIrSensors(robot);
  const dist = computeUltrasonicDistanceCm(robot, opponent);
  return {
    ...base,
    robot,
    opponent,
    irSensors: ir.sensors,
    irBitmask: ir.bitmask,
    ultrasonicCm: dist,
    trail: [{ x: robot.x, y: robot.y }],
  };
}

export function describeMotorDriveState(
  motor1: number,
  motor2: number,
  lang: 'es' | 'en',
): { label: string; tone: 'idle' | 'forward' | 'reverse' | 'turn_left' | 'turn_right' } {
  const isEs = lang === 'es';
  const eps = 0.04;
  const active1 = Math.abs(motor1) > eps;
  const active2 = Math.abs(motor2) > eps;

  if (!active1 && !active2) {
    return { label: isEs ? 'Detenido' : 'Idle', tone: 'idle' };
  }
  if (motor1 > eps && motor2 > eps) {
    if (Math.abs(motor1 - motor2) < 0.15) {
      return { label: isEs ? 'Avanzando' : 'Forward', tone: 'forward' };
    }
    return motor1 > motor2
      ? { label: isEs ? 'Curva derecha' : 'Curve Right', tone: 'turn_right' }
      : { label: isEs ? 'Curva izquierda' : 'Curve Left', tone: 'turn_left' };
  }
  if (motor1 < -eps && motor2 < -eps) {
    if (Math.abs(motor1 - motor2) < 0.15) {
      return { label: isEs ? 'Retrocediendo' : 'Reverse', tone: 'reverse' };
    }
    return motor1 < motor2
      ? { label: isEs ? 'Reversa derecha' : 'Reverse Right', tone: 'turn_right' }
      : { label: isEs ? 'Reversa izquierda' : 'Reverse Left', tone: 'turn_left' };
  }
  if (motor1 > eps && motor2 < -eps) {
    return { label: isEs ? 'Giro sobre eje (Der.)' : 'Pivot Right', tone: 'turn_right' };
  }
  if (motor1 < -eps && motor2 > eps) {
    return { label: isEs ? 'Giro sobre eje (Izq.)' : 'Pivot Left', tone: 'turn_left' };
  }
  if ((motor1 > eps && !active2) || (!active1 && motor2 < -eps)) {
    return { label: isEs ? 'Giro derecha' : 'Turn Right', tone: 'turn_right' };
  }
  return { label: isEs ? 'Giro izquierda' : 'Turn Left', tone: 'turn_left' };
}

export function stepPhysics(
  state: SimulatorHardwareState,
  dtSeconds: number,
): SimulatorHardwareState {
  const dt = Math.min(0.05, Math.max(0.001, dtSeconds));
  const m1 = Math.max(-1, Math.min(1, state.motor1));
  const m2 = Math.max(-1, Math.min(1, state.motor2));

  // Differential drive kinematics
  const vLeft = m1 * DOJO_SPECS.maxSpeedCmPerSec;
  const vRight = m2 * DOJO_SPECS.maxSpeedCmPerSec;
  const vLinear = (vLeft + vRight) / 2;
  const omega = (vLeft - vRight) / DOJO_SPECS.wheelBaseCm;

  const newHeading = state.robot.heading + omega * dt;
  let rx = state.robot.x + Math.cos(newHeading) * vLinear * dt;
  let ry = state.robot.y + Math.sin(newHeading) * vLinear * dt;

  // Opponent update
  let ox = state.opponent.x;
  let oy = state.opponent.y;
  let oh = state.opponent.heading;

  if (state.opponent.active) {
    const t = state.elapsedSeconds + dt;
    if (state.opponent.mode === 'patrol') {
      oh += 0.85 * dt;
      const spd = 12;
      const nx = ox + Math.cos(oh) * spd * dt;
      const ny = oy + Math.sin(oh) * spd * dt;
      if (Math.hypot(nx, ny) < DOJO_SPECS.innerRadiusCm - 6) {
        ox = nx;
        oy = ny;
      } else {
        oh += Math.PI * 0.75;
      }
    } else if (state.opponent.mode === 'aggressive') {
      const targetAngle = Math.atan2(ry - oy, rx - ox);
      let dAngle = targetAngle - oh;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      oh += Math.sign(dAngle) * Math.min(Math.abs(dAngle), 2.4 * dt);
      const nx = ox + Math.cos(oh) * 16 * dt;
      const ny = oy + Math.sin(oh) * 16 * dt;
      if (Math.hypot(nx, ny) < DOJO_SPECS.innerRadiusCm - 3 || Math.hypot(rx - ox, ry - oy) < 22) {
        ox = nx;
        oy = ny;
      } else {
        oh += Math.PI * 0.6;
      }
    } else if (state.opponent.mode === 'static') {
      void t;
    }

    // Robot-opponent collision resolution (Sumo push physics)
    const minDist = DOJO_SPECS.robotRadiusCm + DOJO_SPECS.opponentRadiusCm;
    const dx = ox - rx;
    const dy = oy - ry;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.001 && dist < minDist) {
      const overlap = minDist - dist;
      const nx = dx / dist;
      const ny = dy / dist;
      // Push heavier towards whoever has less forward momentum
      const robotPush = Math.max(0.2, Math.abs(vLinear) / DOJO_SPECS.maxSpeedCmPerSec);
      const total = robotPush + 0.45;
      ox += nx * overlap * (robotPush / total);
      oy += ny * overlap * (robotPush / total);
      rx -= nx * overlap * (0.45 / total);
      ry -= ny * overlap * (0.45 / total);
    }
  }

  // Clamp within outer 100x100cm mat bounds (allow exceeding 45cm outer ring cleanly)
  const clampBound = DOJO_SPECS.matSizeCm / 2 - 1;
  rx = Math.max(-clampBound, Math.min(clampBound, rx));
  ry = Math.max(-clampBound, Math.min(clampBound, ry));
  ox = Math.max(-clampBound, Math.min(clampBound, ox));
  oy = Math.max(-clampBound, Math.min(clampBound, oy));

  const nextPose: RobotPose = { x: rx, y: ry, heading: newHeading };
  const ir = computeIrSensors(nextPose);
  const nextOpp = {
    ...state.opponent,
    x: ox,
    y: oy,
    heading: oh,
  };
  const ultrasonicCm = computeUltrasonicDistanceCm(nextPose, nextOpp);

  const lastTrail = state.trail[state.trail.length - 1];
  const movedEnough =
    !lastTrail || Math.hypot(rx - lastTrail.x, ry - lastTrail.y) >= 1.5;
  const nextTrail = movedEnough
    ? [...state.trail.slice(-140), { x: rx, y: ry }]
    : state.trail;

  const isMoving = Math.abs(vLinear) > 0.05 || Math.abs(omega) > 0.01;
  const nextAccel: [number, number, number] = isMoving
    ? [
        Number((vLinear * 0.05).toFixed(2)),
        Number((omega * 0.4).toFixed(2)),
        9.81,
      ]
    : state.accel;
  const nextGyro: [number, number, number] = isMoving
    ? [0, 0, Number((omega * (180 / Math.PI)).toFixed(1))]
    : state.gyro;

  return {
    ...state,
    robot: nextPose,
    opponent: nextOpp,
    irSensors: ir.sensors,
    irBitmask: ir.bitmask,
    ultrasonicCm,
    accel: nextAccel,
    gyro: nextGyro,
    trail: nextTrail,
    outOfRing: Math.hypot(rx, ry) > DOJO_SPECS.outerRadiusCm + 1.5,
    opponentOutOfRing:
      nextOpp.active && Math.hypot(ox, oy) > DOJO_SPECS.outerRadiusCm + 1.5,
    elapsedSeconds: state.elapsedSeconds + dt,
  };
}

/* ============================================================================
 * Safe CircuitPython Subset Interpreter for IdeaBoard & Sumobot Scripts
 * ============================================================================ */

type PyValue =
  | number
  | string
  | boolean
  | null
  | PyValue[]
  | { __kind: 'dict'; entries: Record<string, PyValue> }
  | { __kind: 'ideaboard' }
  | { __kind: 'ideasense' }
  | { __kind: 'explorer_matrix' }
  | { __kind: 'explorer_btns'; mode: 'pressed' | 'released' | 'held' }
  | { __kind: 'sumov2' }
  | { __kind: 'imu' }
  | { __kind: 'i2c' }
  | { __kind: 'motor'; idx: 1 | 2 }
  | { __kind: 'servo'; idx: 1 }
  | { __kind: 'sonar' }
  | { __kind: 'analog_in'; pin: string }
  | { __kind: 'analog_out'; pin: string }
  | { __kind: 'digital_in'; pin: string }
  | { __kind: 'digital_out'; pin: string; value: boolean }
  | { __kind: 'board' }
  | { __kind: 'board_pin'; pin: string }
  | { __kind: 'module'; mod: 'time' | 'random' | 'keypad' | 'math' }
  | { __kind: 'keys' }
  | { __kind: 'key_events' }
  | { __kind: 'key_event'; released: boolean; pressed: boolean };

interface Stmt {
  kind:
    | 'expr'
    | 'assign'
    | 'aug_assign'
    | 'if'
    | 'while'
    | 'for'
    | 'def'
    | 'return'
    | 'break'
    | 'continue'
    | 'pass';
  line: number;
  target?: string;
  op?: string;
  expr?: string;
  branches?: Array<{ cond: string | null; body: Stmt[] }>;
  iterVar?: string;
  iterExpr?: string;
  body?: Stmt[];
  fnName?: string;
  fnParams?: string[];
}

interface ExecFrame {
  stmts: Stmt[];
  pc: number;
  locals: Record<string, PyValue>;
  loopKind?: 'while' | 'for';
  whileCond?: string;
  forVar?: string;
  forItems?: PyValue[];
  forIdx?: number;
  isFunction?: boolean;
  returnTargetVar?: string;
}

export interface DebugVariableEntry {
  name: string;
  value: string;
  type: string;
  scope: 'local' | 'global';
}

function formatPyDebugValue(v: PyValue): { value: string; type: string } | null {
  if (v === null) return { value: 'None', type: 'NoneType' };
  if (typeof v === 'boolean') return { value: v ? 'True' : 'False', type: 'bool' };
  if (typeof v === 'number') {
    const formatted = Number.isInteger(v) ? String(v) : String(Number(v.toFixed(3)));
    return { value: formatted, type: Number.isInteger(v) ? 'int' : 'float' };
  }
  if (typeof v === 'string') {
    const clipped = v.length > 28 ? `${v.slice(0, 25)}...` : v;
    return { value: `"${clipped}"`, type: 'str' };
  }
  if (Array.isArray(v)) {
    const items = v.slice(0, 6).map((item) => {
      const formatted = formatPyDebugValue(item);
      if (formatted) return formatted.value;
      if (item && typeof item === 'object' && 'pin' in item && typeof item.pin === 'string') {
        return item.pin;
      }
      return 'obj';
    });
    const suffix = v.length > 6 ? `, +${v.length - 6}` : '';
    return { value: `[${items.join(', ')}${suffix}]`, type: `list(${v.length})` };
  }
  if (typeof v === 'object' && '__kind' in v && v.__kind === 'dict') {
    const keys = Object.keys(v.entries);
    const preview = keys
      .slice(0, 3)
      .map((k) => `${k}: ${formatPyDebugValue(v.entries[k])?.value ?? 'obj'}`)
      .join(', ');
    return {
      value: `{${preview}${keys.length > 3 ? ', ...' : ''}}`,
      type: `dict(${keys.length})`,
    };
  }
  return null;
}

const BUILTIN_GLOBAL_KEYS = new Set([
  '__name__',
  '__last_ret__',
  'True',
  'False',
  'None',
  'board',
  'time',
  'random',
  'keypad',
  'math',
]);

export class CircuitPythonSimVM {
  public globals: Record<string, PyValue> = {};
  public functions: Record<string, { params: string[]; body: Stmt[] }> = {};
  public stack: ExecFrame[] = [];
  public sleepRemaining = 0;
  public finished = false;
  public error: string | null = null;
  public outputs: string[] = [];
  public currentLine: number | null = null;
  private hardware: SimulatorHardwareState;
  private rngState = 1337;
  private bootReleaseQueued = false;
  private explorerPressedEdges: [boolean, boolean, boolean] = [false, false, false];
  private explorerReleasedEdges: [boolean, boolean, boolean] = [false, false, false];

  constructor(code: string, initialHardware: SimulatorHardwareState) {
    this.hardware = initialHardware;
    this.globals['__name__'] = '__main__';
    this.globals['True'] = true;
    this.globals['False'] = false;
    this.globals['None'] = null;
    this.globals['board'] = { __kind: 'board' };
    this.globals['time'] = { __kind: 'module', mod: 'time' };
    this.globals['random'] = { __kind: 'module', mod: 'random' };
    this.globals['keypad'] = { __kind: 'module', mod: 'keypad' };
    this.globals['math'] = { __kind: 'module', mod: 'math' };

    try {
      const stmts = parsePythonBlock(code);
      this.stack = [{ stmts, pc: 0, locals: this.globals }];
      this.currentLine = stmts[0]?.line ?? null;
    } catch (err) {
      this.error = err instanceof Error ? err.message : String(err);
      this.finished = true;
    }
  }

  public getHardwareState(): SimulatorHardwareState {
    return this.hardware;
  }

  public setBootPressed(pressed: boolean): void {
    if (this.hardware.bootPressed && !pressed) {
      this.bootReleaseQueued = true;
    }
    this.hardware = { ...this.hardware, bootPressed: pressed };
  }

  public setExplorerButton(idx: 0 | 1 | 2, pressed: boolean): void {
    const prev = this.hardware.explorer.buttons[idx];
    if (!prev && pressed) {
      this.explorerPressedEdges[idx] = true;
    } else if (prev && !pressed) {
      this.explorerReleasedEdges[idx] = true;
    }
    const nextButtons: [boolean, boolean, boolean] = [...this.hardware.explorer.buttons] as [
      boolean,
      boolean,
      boolean,
    ];
    nextButtons[idx] = pressed;
    this.hardware = {
      ...this.hardware,
      explorer: { ...this.hardware.explorer, buttons: nextButtons },
    };
  }

  public setExplorerSensor(key: 'temp' | 'humid' | 'light', val: number): void {
    this.hardware = {
      ...this.hardware,
      explorer: { ...this.hardware.explorer, [key]: val },
    };
  }

  public setAccelAxis(axis: 0 | 1 | 2, val: number): void {
    const next: [number, number, number] = [...this.hardware.accel] as [number, number, number];
    next[axis] = val;
    this.hardware = { ...this.hardware, accel: next };
  }

  public setGyroAxis(axis: 0 | 1 | 2, val: number): void {
    const next: [number, number, number] = [...this.hardware.gyro] as [number, number, number];
    next[axis] = val;
    this.hardware = { ...this.hardware, gyro: next };
  }

  public setSumoV2Ir(idx: 0 | 1 | 2 | 3, val: number): void {
    const next: [number, number, number, number] = [...this.hardware.sumov2.ir] as [
      number,
      number,
      number,
      number,
    ];
    next[idx] = Math.max(0, Math.min(1023, Math.round(val)));
    this.hardware = {
      ...this.hardware,
      sumov2: { ...this.hardware.sumov2, ir: next },
    };
  }

  public setSumoV2Color(changedIdx: 0 | 1 | 2, rawVal: number): void {
    const value = Math.max(0, Math.min(1, rawVal));
    const cur = [...this.hardware.sumov2.color] as [number, number, number];
    const others = ([0, 1, 2] as const).filter((i) => i !== changedIdx);
    const rest = cur[others[0]] + cur[others[1]];
    const remainder = 1 - value;
    cur[changedIdx] = value;
    if (rest > 0) {
      cur[others[0]] = remainder * (cur[others[0]] / rest);
      cur[others[1]] = remainder * (cur[others[1]] / rest);
    } else {
      cur[others[0]] = remainder / 2;
      cur[others[1]] = remainder / 2;
    }
    this.hardware = {
      ...this.hardware,
      sumov2: { ...this.hardware.sumov2, color: cur },
    };
  }

  public setSumoV2Detector(val: number): void {
    this.hardware = {
      ...this.hardware,
      sumov2: {
        ...this.hardware.sumov2,
        detector: Math.max(0, Math.min(1023, Math.round(val))),
      },
    };
  }

  public setOpponentMode(mode: OpponentMode): void {
    this.hardware = {
      ...this.hardware,
      opponent: {
        ...this.hardware.opponent,
        active: mode !== 'none',
        mode,
      },
    };
  }

  public drainOutputs(): string[] {
    const out = this.outputs;
    this.outputs = [];
    return out;
  }

  private nextRand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 0xffffffff;
  }

  public tick(dtSeconds: number): void {
    // Always advance physical motion during tick
    this.hardware = stepPhysics(this.hardware, dtSeconds);

    if (this.finished || this.error) return;

    if (this.sleepRemaining > 0) {
      this.sleepRemaining = Math.max(0, this.sleepRemaining - dtSeconds);
      if (this.sleepRemaining > 0) return;
    }

    let steps = 0;
    const MAX_STEPS_PER_TICK = 400;

    while (steps < MAX_STEPS_PER_TICK && !this.finished && !this.error) {
      if (this.sleepRemaining > 0) break;
      const frame = this.stack[this.stack.length - 1];
      if (!frame) {
        this.finished = true;
        break;
      }

      if (frame.pc >= frame.stmts.length) {
        if (frame.loopKind === 'while' && frame.whileCond) {
          const cond = this.evalExpr(frame.whileCond, frame.locals);
          if (this.isTruthy(cond)) {
            frame.pc = 0;
            steps++;
            continue;
          }
        } else if (
          frame.loopKind === 'for' &&
          frame.forVar &&
          frame.forItems &&
          frame.forIdx !== undefined
        ) {
          frame.forIdx += 1;
          if (frame.forIdx < frame.forItems.length) {
            this.assignTarget(frame.forVar, frame.forItems[frame.forIdx], frame.locals);
            frame.pc = 0;
            steps++;
            continue;
          }
        }

        this.stack.pop();
        if (this.stack.length === 0) {
          this.finished = true;
        }
        steps++;
        continue;
      }

      const stmt = frame.stmts[frame.pc];
      frame.pc += 1;
      steps++;
      this.currentLine = stmt.line;

      try {
        this.execStmt(stmt, frame);
      } catch (err) {
        this.error = `Line ${stmt.line}: ${
          err instanceof Error ? err.message : String(err)
        }`;
        this.finished = true;
        break;
      }
    }
  }

  public stepOnce(): { line: number | null; finished: boolean; error: string | null } {
    if (this.finished || this.error) {
      return { line: this.currentLine, finished: this.finished, error: this.error };
    }

    if (this.sleepRemaining > 0) {
      const dtSlice = Math.min(0.2, Math.max(1 / 30, this.sleepRemaining));
      this.hardware = stepPhysics(this.hardware, dtSlice);
      this.sleepRemaining = 0;
    } else {
      this.hardware = stepPhysics(this.hardware, 1 / 30);
    }

    let frameTransitions = 0;
    while (frameTransitions < 32 && !this.finished && !this.error) {
      const frame = this.stack[this.stack.length - 1];
      if (!frame) {
        this.finished = true;
        break;
      }

      if (frame.pc >= frame.stmts.length) {
        frameTransitions++;
        if (frame.loopKind === 'while' && frame.whileCond) {
          const cond = this.evalExpr(frame.whileCond, frame.locals);
          if (this.isTruthy(cond)) {
            frame.pc = 0;
            continue;
          }
        } else if (
          frame.loopKind === 'for' &&
          frame.forVar &&
          frame.forItems &&
          frame.forIdx !== undefined
        ) {
          frame.forIdx += 1;
          if (frame.forIdx < frame.forItems.length) {
            this.assignTarget(frame.forVar, frame.forItems[frame.forIdx], frame.locals);
            frame.pc = 0;
            continue;
          }
        }

        this.stack.pop();
        if (this.stack.length === 0) {
          this.finished = true;
        }
        continue;
      }

      const stmt = frame.stmts[frame.pc];
      frame.pc += 1;
      this.currentLine = stmt.line;

      try {
        this.execStmt(stmt, frame);
      } catch (err) {
        this.error = `Line ${stmt.line}: ${
          err instanceof Error ? err.message : String(err)
        }`;
        this.finished = true;
      }
      break;
    }

    return { line: this.currentLine, finished: this.finished, error: this.error };
  }

  public getVariablesSnapshot(): DebugVariableEntry[] {
    const entries: DebugVariableEntry[] = [];
    const seen = new Set<string>();

    const topFrame = this.stack[this.stack.length - 1];
    if (topFrame && topFrame.locals !== this.globals) {
      for (const [name, raw] of Object.entries(topFrame.locals)) {
        if (name.startsWith('__')) continue;
        const formatted = formatPyDebugValue(raw);
        if (!formatted) continue;
        seen.add(name);
        entries.push({ name, ...formatted, scope: 'local' });
      }
    }

    for (const [name, raw] of Object.entries(this.globals)) {
      if (BUILTIN_GLOBAL_KEYS.has(name) || name.startsWith('__') || seen.has(name)) continue;
      const formatted = formatPyDebugValue(raw);
      if (!formatted) continue;
      entries.push({ name, ...formatted, scope: 'global' });
    }

    return entries;
  }

  private execStmt(stmt: Stmt, frame: ExecFrame): void {
    switch (stmt.kind) {
      case 'pass':
        return;
      case 'def':
        if (stmt.fnName && stmt.body) {
          this.functions[stmt.fnName] = {
            params: stmt.fnParams || [],
            body: stmt.body,
          };
        }
        return;
      case 'assign': {
        if (!stmt.target || stmt.expr === undefined) return;
        const val = this.evalExpr(stmt.expr, frame.locals);
        this.assignTarget(stmt.target, val, frame.locals);
        return;
      }
      case 'aug_assign': {
        if (!stmt.target || stmt.expr === undefined || !stmt.op) return;
        const cur = Number(this.evalExpr(stmt.target, frame.locals) ?? 0);
        const rhs = Number(this.evalExpr(stmt.expr, frame.locals) ?? 0);
        let next = cur;
        if (stmt.op === '+=') next = cur + rhs;
        else if (stmt.op === '-=') next = cur - rhs;
        else if (stmt.op === '*=') next = cur * rhs;
        else if (stmt.op === '/=') next = rhs === 0 ? 0 : cur / rhs;
        this.assignTarget(stmt.target, next, frame.locals);
        return;
      }
      case 'expr': {
        if (!stmt.expr) return;
        this.evalExpr(stmt.expr, frame.locals);
        return;
      }
      case 'if': {
        for (const br of stmt.branches || []) {
          if (br.cond === null || this.isTruthy(this.evalExpr(br.cond, frame.locals))) {
            this.stack.push({
              stmts: br.body,
              pc: 0,
              locals: frame.locals,
            });
            break;
          }
        }
        return;
      }
      case 'while': {
        if (!stmt.expr || !stmt.body) return;
        if (this.isTruthy(this.evalExpr(stmt.expr, frame.locals))) {
          this.stack.push({
            stmts: stmt.body,
            pc: 0,
            locals: frame.locals,
            loopKind: 'while',
            whileCond: stmt.expr,
          });
        }
        return;
      }
      case 'for': {
        if (!stmt.iterVar || !stmt.iterExpr || !stmt.body) return;
        const iterable = this.evalExpr(stmt.iterExpr, frame.locals);
        const items: PyValue[] = Array.isArray(iterable)
          ? iterable
          : iterable &&
              typeof iterable === 'object' &&
              '__kind' in iterable &&
              iterable.__kind === 'dict'
            ? Object.keys(iterable.entries)
            : typeof iterable === 'string'
              ? iterable.split('')
              : [];
        if (items.length > 0) {
          this.assignTarget(stmt.iterVar, items[0], frame.locals);
          this.stack.push({
            stmts: stmt.body,
            pc: 0,
            locals: frame.locals,
            loopKind: 'for',
            forVar: stmt.iterVar,
            forItems: items,
            forIdx: 0,
          });
        }
        return;
      }
      case 'break': {
        while (this.stack.length > 0) {
          const top = this.stack.pop()!;
          if (top.loopKind) break;
        }
        return;
      }
      case 'continue': {
        while (this.stack.length > 0) {
          const top = this.stack[this.stack.length - 1];
          if (top.loopKind) {
            top.pc = top.stmts.length;
            break;
          }
          this.stack.pop();
        }
        return;
      }
      case 'return': {
        const val =
          stmt.expr && stmt.expr.trim()
            ? this.evalExpr(stmt.expr, frame.locals)
            : null;
        while (this.stack.length > 0) {
          const top = this.stack.pop()!;
          if (top.isFunction) {
            if (top.returnTargetVar && this.stack.length > 0) {
              this.stack[this.stack.length - 1].locals[top.returnTargetVar] = val;
            }
            this.globals['__last_ret__'] = val;
            break;
          }
        }
        return;
      }
    }
  }

  private assignTarget(
    target: string,
    val: PyValue,
    locals: Record<string, PyValue>,
  ): void {
    const t = target.trim();
    if (t.endsWith('.throttle')) {
      const objPath = t.slice(0, -'.throttle'.length);
      const obj = this.evalExpr(objPath, locals);
      if (obj && typeof obj === 'object' && !Array.isArray(obj) && obj.__kind === 'motor') {
        const n = val === null ? 0 : Math.max(-1, Math.min(1, Number(val)));
        this.hardware =
          obj.idx === 1
            ? { ...this.hardware, motor1: n }
            : { ...this.hardware, motor2: n };
        return;
      }
    }
    if (t.endsWith('.angle')) {
      const objPath = t.slice(0, -'.angle'.length);
      const obj = this.evalExpr(objPath, locals);
      if (obj && typeof obj === 'object' && !Array.isArray(obj) && obj.__kind === 'servo') {
        const ang = Math.max(0, Math.min(180, Number(val)));
        this.hardware = { ...this.hardware, servo1Angle: ang };
        return;
      }
    }
    if (t.endsWith('.pixel')) {
      const arr = Array.isArray(val) ? val : [0, 0, 0];
      this.hardware = {
        ...this.hardware,
        pixel: [
          Math.max(0, Math.min(255, Number(arr[0] ?? 0))),
          Math.max(0, Math.min(255, Number(arr[1] ?? 0))),
          Math.max(0, Math.min(255, Number(arr[2] ?? 0))),
        ],
      };
      return;
    }
    if (t.endsWith('.led')) {
      const objPath = t.slice(0, -'.led'.length);
      const obj = this.evalExpr(objPath, locals);
      if (obj && typeof obj === 'object' && !Array.isArray(obj) && obj.__kind === 'sumov2') {
        const arr = Array.isArray(val) ? val : [0, 0, 0];
        this.hardware = {
          ...this.hardware,
          sumov2: {
            ...this.hardware.sumov2,
            led: [
              Math.max(0, Math.min(255, Math.round(Number(arr[0] ?? 0)))),
              Math.max(0, Math.min(255, Math.round(Number(arr[1] ?? 0)))),
              Math.max(0, Math.min(255, Math.round(Number(arr[2] ?? 0)))),
            ],
          },
        };
        return;
      }
    }
    if (t.endsWith('.arcoiris')) {
      this.hardware = {
        ...this.hardware,
        pixel: hsvToRgb(Number(val ?? 0)),
      };
      return;
    }
    if (t.endsWith('.matrix_brightness')) {
      this.hardware = {
        ...this.hardware,
        explorer: {
          ...this.hardware.explorer,
          matrixBrightness: Math.max(0, Math.min(1, Number(val ?? 0.3))),
        },
      };
      return;
    }
    if (t.endsWith('.brightness')) {
      this.hardware = {
        ...this.hardware,
        brightness: Math.max(0, Math.min(1, Number(val ?? 0.5))),
      };
      return;
    }

    // Subscript assignment: e.g. idea.matrix[x, y] = v or arr[i] = v or d[k] = v
    const subMatch = t.match(/^(.+?)\[([^\]]+)\]$/);
    if (subMatch) {
      const base = this.evalExpr(subMatch[1], locals);
      const idxRaw = subMatch[2].trim();
      if (
        base &&
        typeof base === 'object' &&
        !Array.isArray(base) &&
        base.__kind === 'explorer_matrix'
      ) {
        const parts = idxRaw.split(',').map((p) => Number(this.evalExpr(p.trim(), locals)));
        if (parts.length === 2) {
          const x = Math.trunc(parts[0]);
          const y = Math.trunc(parts[1]);
          if (x >= 0 && x <= 4 && y >= 0 && y <= 4) {
            const nextMatrix = [...this.hardware.explorer.matrix];
            nextMatrix[y * 5 + x] = this.isTruthy(val) ? 1 : 0;
            this.hardware = {
              ...this.hardware,
              explorer: { ...this.hardware.explorer, matrix: nextMatrix },
            };
          }
        }
        return;
      }
      if (Array.isArray(base)) {
        const i = Math.trunc(Number(this.evalExpr(idxRaw, locals)));
        if (!Number.isNaN(i)) {
          base[i < 0 ? base.length + i : i] = val;
        }
        return;
      }
      if (base && typeof base === 'object' && !Array.isArray(base) && base.__kind === 'dict') {
        const key = String(this.evalExpr(idxRaw, locals));
        base.entries[key] = val;
        return;
      }
    }

    // Tuple unpacking e.g. a, b = ...
    if (t.includes(',') && !t.includes('[') && Array.isArray(val)) {
      const vars = t.split(',').map((s) => s.trim());
      vars.forEach((v, idx) => {
        locals[v] = val[idx] ?? null;
      });
      return;
    }

    locals[t] = val;
  }

  private isTruthy(v: PyValue): boolean {
    if (v === null || v === false || v === 0 || v === '') return false;
    if (Array.isArray(v) && v.length === 0) return false;
    if (typeof v === 'object' && !Array.isArray(v) && v.__kind === 'dict') {
      return Object.keys(v.entries).length > 0;
    }
    return true;
  }

  private evalExpr(exprStr: string, locals: Record<string, PyValue>): PyValue {
    const tokens = tokenizeExpr(exprStr.trim());
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseTernary = (): PyValue => {
      const first = parseOr();
      if (peek()?.val === 'if') {
        consume();
        const cond = parseOr();
        if (peek()?.val === 'else') {
          consume();
          const alt = parseTernary();
          return this.isTruthy(cond) ? first : alt;
        }
      }
      return first;
    };

    const parseOr = (): PyValue => {
      let left = parseAnd();
      while (peek()?.val === 'or') {
        consume();
        const right = parseAnd();
        left = this.isTruthy(left) ? left : right;
      }
      return left;
    };

    const parseAnd = (): PyValue => {
      let left = parseNot();
      while (peek()?.val === 'and') {
        consume();
        const right = parseNot();
        left = this.isTruthy(left) ? right : left;
      }
      return left;
    };

    const parseNot = (): PyValue => {
      if (peek()?.val === 'not') {
        consume();
        return !this.isTruthy(parseNot());
      }
      return parseCompare();
    };

    const parseCompare = (): PyValue => {
      let left = parseBitOr();
      const ops = ['==', '!=', '<', '<=', '>', '>=', 'in'];
      while (peek() && ops.includes(peek()!.val)) {
        const op = consume()!.val;
        const right = parseBitOr();
        if (op === '==') left = left === right;
        else if (op === '!=') left = left !== right;
        else if (op === '<') left = Number(left) < Number(right);
        else if (op === '<=') left = Number(left) <= Number(right);
        else if (op === '>') left = Number(left) > Number(right);
        else if (op === '>=') left = Number(left) >= Number(right);
        else if (op === 'in') {
          left = Array.isArray(right)
            ? right.includes(left)
            : typeof right === 'string'
              ? right.includes(String(left))
              : right &&
                  typeof right === 'object' &&
                  !Array.isArray(right) &&
                  right.__kind === 'dict'
                ? String(left) in right.entries
                : false;
        }
      }
      return left;
    };

    const parseBitOr = (): PyValue => {
      let left = parseBitAnd();
      while (peek()?.val === '|') {
        consume();
        const right = parseBitAnd();
        left = Number(left) | Number(right);
      }
      return left;
    };

    const parseBitAnd = (): PyValue => {
      let left = parseShift();
      while (peek()?.val === '&') {
        consume();
        const right = parseShift();
        left = Number(left) & Number(right);
      }
      return left;
    };

    const parseShift = (): PyValue => {
      let left = parseAdd();
      while (peek()?.val === '<<' || peek()?.val === '>>') {
        const op = consume()!.val;
        const right = parseAdd();
        left = op === '<<' ? Number(left) << Number(right) : Number(left) >> Number(right);
      }
      return left;
    };

    const parseAdd = (): PyValue => {
      let left = parseMul();
      while (peek()?.val === '+' || peek()?.val === '-') {
        const op = consume()!.val;
        const right = parseMul();
        if (op === '+') {
          if (typeof left === 'string' || typeof right === 'string') {
            left = String(left ?? '') + String(right ?? '');
          } else if (Array.isArray(left) && Array.isArray(right)) {
            left = [...left, ...right];
          } else {
            left = Number(left) + Number(right);
          }
        } else {
          left = Number(left) - Number(right);
        }
      }
      return left;
    };

    const parseMul = (): PyValue => {
      let left = parsePower();
      while (
        peek()?.val === '*' ||
        peek()?.val === '/' ||
        peek()?.val === '//' ||
        peek()?.val === '%'
      ) {
        const op = consume()!.val;
        const right = parsePower();
        if (op === '*') left = Number(left) * Number(right);
        else if (op === '/') left = Number(right) === 0 ? 0 : Number(left) / Number(right);
        else if (op === '//')
          left = Number(right) === 0 ? 0 : Math.floor(Number(left) / Number(right));
        else left = Number(right) === 0 ? 0 : Number(left) % Number(right);
      }
      return left;
    };

    const parsePower = (): PyValue => {
      const left = parseUnary();
      if (peek()?.val === '**') {
        consume();
        return Math.pow(Number(left), Number(parsePower()));
      }
      return left;
    };

    const parseUnary = (): PyValue => {
      if (peek()?.val === '-') {
        consume();
        return -Number(parseUnary());
      }
      if (peek()?.val === '+') {
        consume();
        return +Number(parseUnary());
      }
      return parsePostfix();
    };

    const parsePostfix = (): PyValue => {
      let base = parsePrimary();
      while (peek()) {
        if (peek()?.val === '.') {
          consume();
          const prop = consume()?.val ?? '';
          if (peek()?.val === '(') {
            consume();
            const args = parseArgList();
            base = this.callMethod(base, prop, args, locals);
          } else {
            base = this.getAttr(base, prop);
          }
        } else if (peek()?.val === '[') {
          consume();
          const firstIdx = parseTernary();
          let secondIdx: PyValue | undefined;
          if (peek()?.val === ',') {
            consume();
            secondIdx = parseTernary();
          }
          if (peek()?.val === ']') consume();

          if (
            base &&
            typeof base === 'object' &&
            !Array.isArray(base) &&
            base.__kind === 'explorer_matrix'
          ) {
            const x = Math.trunc(Number(firstIdx));
            const y = Math.trunc(Number(secondIdx ?? 0));
            base =
              x >= 0 && x <= 4 && y >= 0 && y <= 4
                ? this.hardware.explorer.matrix[y * 5 + x] ?? 0
                : 0;
          } else if (
            base &&
            typeof base === 'object' &&
            !Array.isArray(base) &&
            base.__kind === 'explorer_btns'
          ) {
            const btnIdx = Math.max(0, Math.min(2, Math.trunc(Number(firstIdx)))) as 0 | 1 | 2;
            if (base.mode === 'pressed') {
              const was = this.explorerPressedEdges[btnIdx];
              this.explorerPressedEdges[btnIdx] = false;
              base = was;
            } else if (base.mode === 'released') {
              const was = this.explorerReleasedEdges[btnIdx];
              this.explorerReleasedEdges[btnIdx] = false;
              base = was;
            } else {
              base = this.hardware.explorer.buttons[btnIdx];
            }
          } else if (
            base &&
            typeof base === 'object' &&
            !Array.isArray(base) &&
            base.__kind === 'dict'
          ) {
            const k = String(firstIdx ?? '');
            base = k in base.entries ? base.entries[k] : null;
          } else if (Array.isArray(base)) {
            const idx = Number(firstIdx);
            const normIdx = idx < 0 ? base.length + idx : idx;
            base = base[normIdx] ?? null;
          } else if (typeof base === 'string') {
            const idx = Number(firstIdx);
            const normIdx = idx < 0 ? base.length + idx : idx;
            base = base[normIdx] ?? '';
          }
        } else {
          break;
        }
      }
      return base;
    };

    const parseArgList = (): PyValue[] => {
      const args: PyValue[] = [];
      while (peek() && peek()!.val !== ')') {
        if (peek()?.type === 'id' && tokens[pos + 1]?.val === '=') {
          consume();
          consume();
        }
        args.push(parseTernary());
        if (peek()?.val === ',') consume();
      }
      if (peek()?.val === ')') consume();
      return args;
    };

    const parsePrimary = (): PyValue => {
      const tok = peek();
      if (!tok) return null;

      if (tok.type === 'num') {
        consume();
        return Number(tok.val);
      }
      if (tok.type === 'str') {
        consume();
        return tok.val;
      }
      if (tok.type === 'fstr') {
        consume();
        return tok.val.replace(/\{([^}]+)\}/g, (_m, inner: string) => {
          const specMatch = inner.match(/^([\s\S]+?):\.(\d+)f$/);
          const cleanInner = (specMatch ? specMatch[1] : inner.replace(/:[^}]*$/, '')).trim();
          const v = this.evalExpr(cleanInner, locals);
          if (specMatch && typeof v === 'number' && Number.isFinite(v)) {
            return v.toFixed(Number(specMatch[2]));
          }
          if (v === true) return 'True';
          if (v === false) return 'False';
          if (v === null || v === undefined) return 'None';
          if (Array.isArray(v)) return `[${v.join(', ')}]`;
          return String(v);
        });
      }
      if (tok.val === '{') {
        consume();
        const entries: Record<string, PyValue> = {};
        while (peek() && peek()!.val !== '}') {
          const kVal = parseTernary();
          if (peek()?.val === ':') consume();
          const vVal = parseTernary();
          entries[String(kVal ?? '')] = vVal;
          if (peek()?.val === ',') consume();
        }
        if (peek()?.val === '}') consume();
        return { __kind: 'dict', entries };
      }
      if (tok.val === '(') {
        consume();
        if (peek()?.val === ')') {
          consume();
          return [];
        }
        const first = parseTernary();
        if (peek()?.val === ',') {
          const tuple: PyValue[] = [first];
          while (peek()?.val === ',') {
            consume();
            if (peek()?.val === ')') break;
            tuple.push(parseTernary());
          }
          if (peek()?.val === ')') consume();
          return tuple;
        }
        if (peek()?.val === ')') consume();
        return first;
      }
      if (tok.val === '[') {
        consume();
        if (peek()?.val === ']') {
          consume();
          return [];
        }
        const startPos = pos;
        let depth = 0;
        let forIdx = -1;
        for (let i = startPos; i < tokens.length; i++) {
          const v = tokens[i].val;
          if (v === '[' || v === '(' || v === '{') depth++;
          else if (v === ']' || v === ')' || v === '}') {
            if (depth === 0) break;
            depth--;
          } else if (depth === 0 && v === 'for') {
            forIdx = i;
            break;
          }
        }
        if (forIdx !== -1) {
          const itemTokens = tokens.slice(startPos, forIdx);
          const varName = tokens[forIdx + 1]?.val ?? '_';
          pos = forIdx + 3;
          const iterable = parseTernary();
          if (peek()?.val === ']') consume();
          const itemExprStr = reconstructTokens(itemTokens);
          const list = Array.isArray(iterable) ? iterable : [];
          return list.map((item) =>
            this.evalExpr(itemExprStr, { ...locals, [varName]: item }),
          );
        }

        const arr: PyValue[] = [];
        while (peek() && peek()!.val !== ']') {
          arr.push(parseTernary());
          if (peek()?.val === ',') consume();
        }
        if (peek()?.val === ']') consume();
        return arr;
      }

      if (tok.type === 'id') {
        const name = consume()!.val;
        if (peek()?.val === '(') {
          consume();
          const args = parseArgList();
          return this.callBuiltinOrUserFunc(name, args, locals);
        }
        if (name in locals) return locals[name];
        if (name in this.globals) return this.globals[name];
        return null;
      }

      consume();
      return null;
    };

    return parseTernary();
  }

  private getAttr(obj: PyValue, prop: string): PyValue {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    if (obj.__kind === 'board') {
      return { __kind: 'board_pin', pin: prop };
    }
    if (obj.__kind === 'module' && obj.mod === 'math') {
      if (prop === 'pi') return Math.PI;
    }
    if (obj.__kind === 'keys' && prop === 'events') {
      return { __kind: 'key_events' };
    }
    if (obj.__kind === 'key_event') {
      if (prop === 'released') return obj.released;
      if (prop === 'pressed') return obj.pressed;
    }
    if (obj.__kind === 'ideaboard') {
      if (prop === 'motor_1') return { __kind: 'motor', idx: 1 };
      if (prop === 'motor_2') return { __kind: 'motor', idx: 2 };
      if (prop === 'servo_1') return { __kind: 'servo', idx: 1 };
      if (prop === 'pixel') return this.hardware.pixel;
      if (prop === 'UP') return 'UP';
      if (prop === 'DOWN') return 'DOWN';
    }
    if (obj.__kind === 'ideasense') {
      if (prop === 'matrix') return { __kind: 'explorer_matrix' };
      if (prop === 'temp') return this.hardware.explorer.temp;
      if (prop === 'humid') return this.hardware.explorer.humid;
      if (prop === 'light') return this.hardware.explorer.light;
      if (prop === 'accel') return [...this.hardware.accel];
      if (prop === 'gyro') return [...this.hardware.gyro];
      if (prop === 'pressed') return { __kind: 'explorer_btns', mode: 'pressed' };
      if (prop === 'released') return { __kind: 'explorer_btns', mode: 'released' };
      if (prop === 'held') return { __kind: 'explorer_btns', mode: 'held' };
    }
    if (obj.__kind === 'sumov2') {
      if (prop === 'infrared') return [...this.hardware.sumov2.ir];
      if (prop === 'accel') return [...this.hardware.accel];
      if (prop === 'gyro') return [...this.hardware.gyro];
      if (prop === 'detector') return this.hardware.sumov2.detector;
      if (prop === 'led') return [...this.hardware.sumov2.led];
    }
    if (obj.__kind === 'imu') {
      if (prop === 'acceleration') return [...this.hardware.accel];
      if (prop === 'gyro') return [...this.hardware.gyro];
    }
    if (obj.__kind === 'analog_in' && prop === 'value') {
      const found = this.hardware.irSensors.find((s) => s.pin === obj.pin);
      return found ? found.analogValue : 44500;
    }
    if (obj.__kind === 'digital_in' && prop === 'value') {
      if (obj.pin === 'IO0' || obj.pin === 'BUTTON') {
        return !this.hardware.bootPressed;
      }
      return true;
    }
    if (obj.__kind === 'digital_out' && prop === 'value') {
      return obj.value;
    }
    return null;
  }

  private callMethod(
    obj: PyValue,
    method: string,
    args: PyValue[],
    _locals: Record<string, PyValue>,
  ): PyValue {
    if (typeof obj === 'string') {
      if (method === 'strip') return obj.trim();
      if (method === 'lower') return obj.toLowerCase();
      if (method === 'upper') return obj.toUpperCase();
      if (method === 'startswith') return obj.startsWith(String(args[0] ?? ''));
      if (method === 'split') return obj.split(args[0] !== undefined ? String(args[0]) : ' ');
      if (method === 'join' && Array.isArray(args[0])) {
        return args[0].map((v) => String(v ?? '')).join(obj);
      }
      return obj;
    }
    if (Array.isArray(obj)) {
      if (method === 'append') {
        obj.push(args[0] ?? null);
        return null;
      }
      return null;
    }
    if (!obj || typeof obj !== 'object') return null;
    if (obj.__kind === 'dict') {
      if (method === 'items') {
        return Object.entries(obj.entries).map(([k, v]) => [k, v]);
      }
      if (method === 'keys') return Object.keys(obj.entries);
      if (method === 'values') return Object.values(obj.entries);
      if (method === 'get') {
        const k = String(args[0] ?? '');
        return k in obj.entries ? obj.entries[k] : (args[1] ?? null);
      }
      return null;
    }
    if (obj.__kind === 'board' && method === 'I2C') {
      return { __kind: 'i2c' };
    }
    if (obj.__kind === 'explorer_matrix') {
      if (method === 'fill') {
        const v = this.isTruthy(args[0] ?? 0) ? 1 : 0;
        this.hardware = {
          ...this.hardware,
          explorer: { ...this.hardware.explorer, matrix: Array(25).fill(v) },
        };
        return null;
      }
      if (method === 'brightness') {
        const b = Math.max(0, Math.min(1, Number(args[0] ?? 0.3)));
        this.hardware = {
          ...this.hardware,
          explorer: { ...this.hardware.explorer, matrixBrightness: b },
        };
        return null;
      }
      if (method === 'show') return null;
    }
    if (obj.__kind === 'sumov2' && method === 'color') {
      return [...this.hardware.sumov2.color];
    }
    if (obj.__kind === 'module') {
      if (obj.mod === 'time') {
        if (method === 'sleep') {
          this.sleepRemaining += Math.max(0, Number(args[0] ?? 0));
          return null;
        }
        if (method === 'monotonic') return this.hardware.elapsedSeconds;
      }
      if (obj.mod === 'random') {
        if (method === 'choice') return this.callBuiltinOrUserFunc('choice', args, _locals);
        if (method === 'randint') return this.callBuiltinOrUserFunc('randint', args, _locals);
      }
      if (obj.mod === 'keypad' && method === 'Keys') {
        return { __kind: 'keys' };
      }
      if (obj.mod === 'math') {
        if (method === 'sqrt') return Math.sqrt(Math.max(0, Number(args[0] ?? 0)));
        if (method === 'atan2') return Math.atan2(Number(args[0] ?? 0), Number(args[1] ?? 1));
        if (method === 'sin') return Math.sin(Number(args[0] ?? 0));
        if (method === 'cos') return Math.cos(Number(args[0] ?? 0));
        if (method === 'tan') return Math.tan(Number(args[0] ?? 0));
        if (method === 'radians') return (Number(args[0] ?? 0) * Math.PI) / 180;
        if (method === 'degrees') return (Number(args[0] ?? 0) * 180) / Math.PI;
      }
      return null;
    }
    if (obj.__kind === 'key_events' && method === 'get') {
      if (this.bootReleaseQueued) {
        this.bootReleaseQueued = false;
        return { __kind: 'key_event', released: true, pressed: false };
      }
      return null;
    }
    if (obj.__kind === 'sonar' && method === 'dist_cm') {
      return this.hardware.ultrasonicCm;
    }
    if (obj.__kind === 'ideaboard') {
      if (method === 'AnalogIn') {
        const p = args[0];
        const pin =
          p && typeof p === 'object' && !Array.isArray(p) && p.__kind === 'board_pin'
            ? p.pin
            : 'IO36';
        return { __kind: 'analog_in', pin };
      }
      if (method === 'AnalogOut') {
        return { __kind: 'analog_out', pin: 'IO25' };
      }
      if (method === 'DigitalIn') {
        const p = args[0];
        const pin =
          p && typeof p === 'object' && !Array.isArray(p) && p.__kind === 'board_pin'
            ? p.pin
            : 'IO0';
        return { __kind: 'digital_in', pin };
      }
      if (method === 'DigitalOut') {
        return { __kind: 'digital_out', pin: 'IO4', value: false };
      }
      if (method === 'Servo') {
        return { __kind: 'servo', idx: 1 };
      }
      if (method === 'map_range') {
        const [x, inMin, inMax, outMin, outMax] = args.map(Number);
        if (inMax === inMin) return outMin;
        return ((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
      }
    }
    return null;
  }

  private callBuiltinOrUserFunc(
    name: string,
    args: PyValue[],
    _locals: Record<string, PyValue>,
  ): PyValue {
    if (name === 'IdeaBoard') return { __kind: 'ideaboard' };
    if (name === 'IdeaSense') return { __kind: 'ideasense' };
    if (name === 'SumoBotV2') return { __kind: 'sumov2' };
    if (name === 'LSM6DS3TRC') return { __kind: 'imu' };
    if (name === 'HCSR04') return { __kind: 'sonar' };
    if (name === 'monotonic') return this.hardware.elapsedSeconds;
    if (name === 'sleep') {
      this.sleepRemaining += Math.max(0, Number(args[0] ?? 0));
      return null;
    }
    if (name === 'print') {
      const formatted = args
        .map((a) =>
          Array.isArray(a) ? `[${a.join(', ')}]` : a === null ? 'None' : String(a),
        )
        .join(' ');
      this.outputs.push(formatted);
      return null;
    }
    if (name === 'int') return Math.trunc(Number(args[0] ?? 0));
    if (name === 'float') return Number(args[0] ?? 0);
    if (name === 'bool') return this.isTruthy(args[0] ?? false);
    if (name === 'list' || name === 'tuple') {
      return Array.isArray(args[0]) ? [...args[0]] : [];
    }
    if (name === 'str') {
      const v = args[0];
      if (v === true) return 'True';
      if (v === false) return 'False';
      if (v === null || v === undefined) return 'None';
      if (Array.isArray(v)) return `[${v.join(', ')}]`;
      return String(v);
    }
    if (name === 'abs') return Math.abs(Number(args[0] ?? 0));
    if (name === 'min') return Math.min(...args.map(Number));
    if (name === 'max') return Math.max(...args.map(Number));
    if (name === 'sum') {
      const list = Array.isArray(args[0]) ? args[0] : [];
      return list.reduce<number>((acc, x) => acc + Number(x ?? 0), 0);
    }
    if (name === 'round') {
      const val = Number(args[0] ?? 0);
      const digits = args.length > 1 ? Math.trunc(Number(args[1] ?? 0)) : 0;
      const factor = Math.pow(10, digits);
      return Math.round(val * factor) / factor;
    }
    if (name === 'len') {
      const a = args[0];
      if (Array.isArray(a) || typeof a === 'string') return a.length;
      if (a && typeof a === 'object' && a.__kind === 'dict') return Object.keys(a.entries).length;
      return 0;
    }
    if (name === 'range') {
      let start = 0;
      let stop = 0;
      let step = 1;
      if (args.length === 1) stop = Number(args[0]);
      else if (args.length === 2) {
        start = Number(args[0]);
        stop = Number(args[1]);
      } else if (args.length >= 3) {
        start = Number(args[0]);
        stop = Number(args[1]);
        step = Number(args[2]) || 1;
      }
      const res: number[] = [];
      for (let i = start; step > 0 ? i < stop : i > stop; i += step) {
        res.push(i);
        if (res.length > 5000) break;
      }
      return res;
    }
    if (name === 'enumerate') {
      const list = Array.isArray(args[0]) ? args[0] : [];
      const start = Number(args[1] ?? 0);
      return list.map((item, idx) => [start + idx, item]);
    }
    if (name === 'choice') {
      const list = Array.isArray(args[0]) ? args[0] : [];
      if (list.length === 0) return null;
      return list[Math.floor(this.nextRand() * list.length)];
    }
    if (name === 'randint') {
      const lo = Math.ceil(Number(args[0] ?? 0));
      const hi = Math.floor(Number(args[1] ?? 1));
      return lo + Math.floor(this.nextRand() * (hi - lo + 1));
    }

    if (name in this.functions) {
      const fn = this.functions[name];
      const fnLocals: Record<string, PyValue> = {};
      fn.params.forEach((p, idx) => {
        fnLocals[p] = args[idx] ?? null;
      });
      return this.runFunctionInline(fn.body, fnLocals);
    }

    return null;
  }

  private runFunctionInline(body: Stmt[], locals: Record<string, PyValue>): PyValue {
    const mergedLocals = { ...this.globals, ...locals };
    const subFrame: ExecFrame = {
      stmts: body,
      pc: 0,
      locals: mergedLocals,
      isFunction: true,
    };
    const baseDepth = this.stack.length;
    this.stack.push(subFrame);
    let guard = 0;
    this.globals['__last_ret__'] = null;
    while (
      this.stack.length > baseDepth &&
      !this.error &&
      !this.finished &&
      guard < 5000
    ) {
      guard++;
      const top = this.stack[this.stack.length - 1];
      if (top.pc >= top.stmts.length) {
        if (top.loopKind === 'while' && top.whileCond) {
          if (this.isTruthy(this.evalExpr(top.whileCond, top.locals))) {
            top.pc = 0;
            continue;
          }
        } else if (
          top.loopKind === 'for' &&
          top.forVar &&
          top.forItems &&
          top.forIdx !== undefined
        ) {
          top.forIdx += 1;
          if (top.forIdx < top.forItems.length) {
            this.assignTarget(top.forVar, top.forItems[top.forIdx], top.locals);
            top.pc = 0;
            continue;
          }
        }
        this.stack.pop();
        continue;
      }
      const st = top.stmts[top.pc++];
      this.execStmt(st, top);
      if (this.sleepRemaining > 0) {
        return this.globals['__last_ret__'] ?? null;
      }
    }
    return this.globals['__last_ret__'] ?? null;
  }
}

/* ============================================================================
 * Lightweight Python Indentation Parser & Expression Tokenizer
 * ============================================================================ */

function stripComment(line: string): string {
  let inQuote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === inQuote && line[i - 1] !== '\\') inQuote = null;
    } else {
      if (ch === '"' || ch === "'") inQuote = ch;
      else if (ch === '#') return line.slice(0, i);
    }
  }
  return line;
}

function parsePythonBlock(source: string): Stmt[] {
  const rawLines = source.split(/\r?\n/);
  const lines: Array<{ indent: number; text: string; lineNo: number }> = [];

  // Handle multiline dict/list literals by joining lines while preserving the starting 1-based source line number
  const joinedRawLines: Array<{ text: string; lineNo: number }> = [];
  let braceDepth = 0;
  let currentBuf = '';
  let currentStartLine = 1;
  for (let rawIdx = 0; rawIdx < rawLines.length; rawIdx++) {
    const raw = rawLines[rawIdx];
    const stripped = stripComment(raw).replace(/\s+$/, '');
    if (!stripped.trim() && braceDepth === 0) continue;
    if (braceDepth > 0) {
      currentBuf += ' ' + stripped.trim();
    } else {
      currentBuf = stripped;
      currentStartLine = rawIdx + 1;
    }
    let inQuote: string | null = null;
    for (let ci = 0; ci < stripped.length; ci++) {
      const ch = stripped[ci];
      if (inQuote) {
        if (ch === inQuote && stripped[ci - 1] !== '\\') inQuote = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch;
        continue;
      }
      if (ch === '{' || ch === '[' || ch === '(') braceDepth++;
      else if (ch === '}' || ch === ']' || ch === ')') braceDepth = Math.max(0, braceDepth - 1);
    }
    if (braceDepth === 0 && currentBuf.trim()) {
      joinedRawLines.push({ text: currentBuf, lineNo: currentStartLine });
      currentBuf = '';
    }
  }
  if (currentBuf.trim()) joinedRawLines.push({ text: currentBuf, lineNo: currentStartLine });

  joinedRawLines.forEach(({ text: raw, lineNo }) => {
    const cleaned = raw.replace(/\s+$/, '');
    if (!cleaned.trim()) return;
    const indent = cleaned.match(/^(\s*)/)?.[1].replace(/\t/g, '    ').length ?? 0;
    // Normalize module calls like time.sleep -> sleep, random.choice -> choice
    const normalized = cleaned
      .trim()
      .replace(/\btime\.sleep\b/g, 'sleep')
      .replace(/\btime\.monotonic\b/g, 'monotonic')
      .replace(/\brandom\.choice\b/g, 'choice')
      .replace(/\brandom\.randint\b/g, 'randint');
    lines.push({ indent, text: normalized, lineNo });
  });

  let idx = 0;

  const parseBlock = (minIndent: number): Stmt[] => {
    const result: Stmt[] = [];
    while (idx < lines.length) {
      const cur = lines[idx];
      if (cur.indent < minIndent) break;

      const text = cur.text;
      const lineNo = cur.lineNo;

      if (text.startsWith('import ') || text.startsWith('from ')) {
        idx++;
        continue;
      }
      if (text === 'pass') {
        idx++;
        result.push({ kind: 'pass', line: lineNo });
        continue;
      }
      if (text === 'break') {
        idx++;
        result.push({ kind: 'break', line: lineNo });
        continue;
      }
      if (text === 'continue') {
        idx++;
        result.push({ kind: 'continue', line: lineNo });
        continue;
      }
      if (text.startsWith('return')) {
        idx++;
        result.push({
          kind: 'return',
          line: lineNo,
          expr: text.slice(6).trim(),
        });
        continue;
      }
      if (text.startsWith('def ') && text.endsWith(':')) {
        const m = text.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:$/);
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const body = nextIndent > cur.indent ? parseBlock(nextIndent) : [];
        if (m) {
          const params = m[2]
            .split(',')
            .map((p) => p.trim().split('=')[0].trim())
            .filter(Boolean);
          result.push({
            kind: 'def',
            line: lineNo,
            fnName: m[1],
            fnParams: params,
            body,
          });
        }
        continue;
      }
      if (text.startsWith('while ') && text.endsWith(':')) {
        const cond = text.slice(6, -1).trim();
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const body = nextIndent > cur.indent ? parseBlock(nextIndent) : [];
        result.push({ kind: 'while', line: lineNo, expr: cond, body });
        continue;
      }
      if (text === 'try:') {
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const tryBody = nextIndent > cur.indent ? parseBlock(nextIndent) : [];
        result.push(...tryBody);
        while (idx < lines.length && lines[idx].indent === cur.indent && /^except\b.*:$/.test(lines[idx].text)) {
          idx++;
          const ei = idx < lines.length ? lines[idx].indent : cur.indent + 4;
          if (ei > cur.indent) parseBlock(ei);
        }
        continue;
      }
      if (text.startsWith('for ') && text.endsWith(':')) {
        const m = text.match(/^for\s+([A-Za-z_][\w,\s]*)\s+in\s+(.+):$/);
        idx++;
        const nextIndent = idx < lines.length ? lines[idx].indent : cur.indent + 4;
        const body = nextIndent > cur.indent ? parseBlock(nextIndent) : [];
        if (m) {
          result.push({
            kind: 'for',
            line: lineNo,
            iterVar: m[1].trim(),
            iterExpr: m[2].trim(),
            body,
          });
        }
        continue;
      }
      if (text.startsWith('if ') && text.endsWith(':')) {
        const branches: Array<{ cond: string | null; body: Stmt[] }> = [];
        const baseIndent = cur.indent;
        branches.push({
          cond: text.slice(3, -1).trim(),
          body: (() => {
            idx++;
            const ni = idx < lines.length ? lines[idx].indent : baseIndent + 4;
            return ni > baseIndent ? parseBlock(ni) : [];
          })(),
        });
        while (idx < lines.length && lines[idx].indent === baseIndent) {
          const nextText = lines[idx].text;
          if (nextText.startsWith('elif ') && nextText.endsWith(':')) {
            const c = nextText.slice(5, -1).trim();
            idx++;
            const ni = idx < lines.length ? lines[idx].indent : baseIndent + 4;
            branches.push({
              cond: c,
              body: ni > baseIndent ? parseBlock(ni) : [],
            });
          } else if (nextText === 'else:') {
            idx++;
            const ni = idx < lines.length ? lines[idx].indent : baseIndent + 4;
            branches.push({
              cond: null,
              body: ni > baseIndent ? parseBlock(ni) : [],
            });
            break;
          } else {
            break;
          }
        }
        result.push({ kind: 'if', line: lineNo, branches });
        continue;
      }

      // Check augmented assignment
      const augMatch = text.match(/^([A-Za-z_][\w.]*)\s*(\+=|-=|\*=|\/=)\s*(.+)$/);
      if (augMatch) {
        idx++;
        result.push({
          kind: 'aug_assign',
          line: lineNo,
          target: augMatch[1],
          op: augMatch[2],
          expr: augMatch[3],
        });
        continue;
      }

      // Check standard assignment (= not ==, !=, <=, >=)
      const assignIdx = findTopLevelAssignment(text);
      if (assignIdx !== -1) {
        idx++;
        result.push({
          kind: 'assign',
          line: lineNo,
          target: text.slice(0, assignIdx).trim(),
          expr: text.slice(assignIdx + 1).trim(),
        });
        continue;
      }

      idx++;
      result.push({ kind: 'expr', line: lineNo, expr: text });
    }
    return result;
  };

  return parseBlock(0);
}

function findTopLevelAssignment(text: string): number {
  let depth = 0;
  let inQuote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuote) {
      if (c === inQuote && text[i - 1] !== '\\') inQuote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inQuote = c;
      continue;
    }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (depth === 0 && c === '=') {
      const prev = text[i - 1];
      const next = text[i + 1];
      if (prev !== '!' && prev !== '<' && prev !== '>' && prev !== '=' && next !== '=') {
        return i;
      }
    }
  }
  return -1;
}

interface Token {
  type: 'num' | 'str' | 'fstr' | 'id' | 'op';
  val: string;
}

function tokenizeExpr(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (
      (ch === 'f' || ch === 'F') &&
      (expr[i + 1] === '"' || expr[i + 1] === "'")
    ) {
      const q = expr[i + 1];
      i += 2;
      let s = '';
      while (i < expr.length && expr[i] !== q) {
        if (expr[i] === '\\' && i + 1 < expr.length) {
          s += expr[i + 1];
          i += 2;
        } else {
          s += expr[i++];
        }
      }
      i++;
      tokens.push({ type: 'fstr', val: s });
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      let s = '';
      while (i < expr.length && expr[i] !== q) {
        if (expr[i] === '\\' && i + 1 < expr.length) {
          s += expr[i + 1];
          i += 2;
        } else {
          s += expr[i++];
        }
      }
      i++;
      tokens.push({ type: 'str', val: s });
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] ?? ''))) {
      let n = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) n += expr[i++];
      tokens.push({ type: 'num', val: n });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: 'id', val: id });
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '//', '<<', '>>', '**'].includes(two)) {
      tokens.push({ type: 'op', val: two });
      i += 2;
      continue;
    }
    tokens.push({ type: 'op', val: ch });
    i++;
  }
  return tokens;
}

function reconstructTokens(tokens: Token[]): string {
  return tokens
    .map((t) => (t.type === 'str' ? JSON.stringify(t.val) : t.val))
    .join(' ');
}
