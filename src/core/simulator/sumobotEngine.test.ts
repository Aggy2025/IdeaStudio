import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CircuitPythonSimVM,
  computeIrSensors,
  createInitialHardwareState,
  createTestBenchHardwareState,
  describeMotorDriveState,
  getStartingModeForRound,
  isPointOnWhiteRing,
  stepPhysics,
} from './sumobotEngine';

test('Dojo geometry detects 5cm white border ring between 40cm and 45cm', () => {
  assert.equal(isPointOnWhiteRing(0, 0), false);
  assert.equal(isPointOnWhiteRing(39, 0), false);
  assert.equal(isPointOnWhiteRing(42, 0), true);
  assert.equal(isPointOnWhiteRing(46, 0), false);
});

test('computeIrSensors reports low analog value (<10000) when sensor hits white ring', () => {
  // Position robot near the right edge so front sensors (x + 5.5) land inside [40, 45]
  const { sensors, bitmask } = computeIrSensors({ x: 37, y: 0, heading: 0 });
  assert.equal(sensors[0].onWhite, true); // FL
  assert.equal(sensors[1].onWhite, true); // FR
  assert.ok(sensors[0].analogValue < 10000);
  assert.equal(bitmask & 0b1100, 0b1100);
});

test('stepPhysics moves robot forward when both motors have positive throttle', () => {
  const init = createInitialHardwareState('none');
  const moving = { ...init, motor1: 1, motor2: 1, robot: { x: 0, y: 0, heading: 0 } };
  const next = stepPhysics(moving, 0.05);
  assert.ok(next.robot.x > 1.5);
  assert.ok(Math.abs(next.robot.y) < 0.01);
});

test('CircuitPythonSimVM executes IdeaBoard motors, pixel, print, and HCSR04', () => {
  const code = `
from ideaboard import IdeaBoard
from hcsr04 import HCSR04
from time import sleep
import board

ib = IdeaBoard()
sonar = HCSR04(board.IO25, board.IO26)
ib.pixel = (0, 255, 120)
ib.motor_1.throttle = 0.8
ib.motor_2.throttle = 0.8
dist = sonar.dist_cm()
print("dist:", dist)
sleep(0.05)
`;
  const init = createInitialHardwareState('static');
  const vm = new CircuitPythonSimVM(code, init);
  vm.tick(0.02);
  const hw = vm.getHardwareState();
  assert.equal(vm.error, null);
  assert.deepEqual(hw.pixel, [0, 255, 120]);
  assert.equal(hw.motor1, 0.8);
  assert.equal(hw.motor2, 0.8);
  const outs = vm.drainOutputs();
  assert.ok(outs.some((line) => line.startsWith('dist:')));
});

test('CircuitPythonSimVM runs CENFOTEC Sumobot 4-bit IR list comprehension script', () => {
  const code = `
import board
from ideaboard import IdeaBoard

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

bits = leer_sensores(infrarrojos, 10000)
status = arreglo_a_entero(bits)
print("status:", status)
`;
  const init = createInitialHardwareState('none');
  init.robot = { x: 37, y: 0, heading: 0 };
  const updated = stepPhysics(init, 0.01);
  const vm = new CircuitPythonSimVM(code, updated);
  vm.tick(0.02);
  assert.equal(vm.error, null);
  const outs = vm.drainOutputs();
  assert.ok(outs.includes('status: 12')); // FL=1, FR=1, BL=0, BR=0 => 0b1100 = 12
});

test('CircuitPythonSimVM evaluates Python f-strings with expressions', () => {
  const code = `
from hcsr04 import HCSR04
import board
sonar = HCSR04(board.IO25, board.IO26)
print(f"[DASH] {'dist'}={sonar.dist_cm()}")
`;
  const init = createInitialHardwareState('static');
  const vm = new CircuitPythonSimVM(code, init);
  vm.tick(0.02);
  assert.equal(vm.error, null);
  const outs = vm.drainOutputs();
  assert.ok(outs.some((line) => /^\[DASH\] dist=\d+(\.\d+)?$/.test(line)));
});

test('CircuitPythonSimVM supports keypad.Keys BOOT events, enumerate, and try/except', () => {
  const code = `
import board
import keypad
from ideaboard import IdeaBoard

ib = IdeaBoard()
keys = keypad.Keys((board.IO0,), value_when_pressed=False, pull=True)
sen1 = ib.AnalogIn(board.IO36)
sen2 = ib.AnalogIn(board.IO39)

for i, s in enumerate([sen1, sen2], start=1):
    print(f"S{i}:{s.value}")

try:
    ev = keys.events.get()
    if ev and ev.released:
        ib.pixel = (0, 255, 0)
        print("BOOT_OK")
except RuntimeError:
    print("ERR")
`;
  const init = createInitialHardwareState('none');
  const vm = new CircuitPythonSimVM(code, init);
  vm.setBootPressed(true);
  vm.setBootPressed(false);
  vm.tick(0.02);
  assert.equal(vm.error, null);
  const outs = vm.drainOutputs();
  assert.ok(outs.some((l) => l.startsWith('S1:')));
  assert.ok(outs.some((l) => l.startsWith('S2:')));
  assert.ok(outs.includes('BOOT_OK'));
  assert.deepEqual(vm.getHardwareState().pixel, [0, 255, 0]);
});

test('CircuitPythonSimVM executes IdeaSense Explorer matrix, sensors, and buttons', () => {
  const code = `
from ideasense import IdeaSense

idea = IdeaSense()
idea.matrix_brightness = 0.75
idea.matrix.fill(0)
idea.matrix[1, 2] = 1
_pat = [[1, 0, 0, 0, 1], [0, 0, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 0, 0], [1, 0, 0, 0, 1]]
for _r in range(5):
    for _c in range(5):
        idea.matrix[_c, _r] = _pat[_r][_c]
print(f"T={idea.temp},H={idea.humid},L={idea.light},BTN={idea.pressed[0]}")
`;
  const init = createInitialHardwareState('none');
  const vm = new CircuitPythonSimVM(code, init);
  vm.setExplorerSensor('temp', 31.5);
  vm.setExplorerSensor('humid', 72);
  vm.setExplorerSensor('light', 88);
  vm.setExplorerButton(0, true);
  vm.tick(0.02);
  assert.equal(vm.error, null);
  const hw = vm.getHardwareState();
  assert.equal(hw.explorer.matrixBrightness, 0.75);
  assert.equal(hw.explorer.matrix[0], 1); // (0,0)
  assert.equal(hw.explorer.matrix[12], 1); // (2,2)
  assert.equal(hw.explorer.matrix[1], 0); // (1,0)
  assert.equal(hw.explorer.matrix[24], 1); // (4,4)
  const outs = vm.drainOutputs();
  assert.ok(outs.includes('T=31.5,H=72,L=88,BTN=True'));
});

test('CircuitPythonSimVM executes SumoBot v2 LED, IR sensors, color, and detector', () => {
  const code = `
import board
from sumobot_v2 import SumoBotV2

sumo = SumoBotV2(board.I2C())
sumo.led = (12, 34, 200)
col = list(sumo.color())
print(f"IR0={sumo.infrared[0]},DET={sumo.detector},R={col[0]}")
`;
  const init = createInitialHardwareState('none');
  const vm = new CircuitPythonSimVM(code, init);
  vm.setSumoV2Ir(0, 815);
  vm.setSumoV2Detector(444);
  vm.setSumoV2Color(0, 0.6);
  vm.tick(0.02);
  assert.equal(vm.error, null);
  const hw = vm.getHardwareState();
  assert.deepEqual(hw.sumov2.led, [12, 34, 200]);
  const outs = vm.drainOutputs();
  assert.ok(outs.includes('IR0=815,DET=444,R=0.6'));
});

test('createInitialHardwareState configures official CENFOTEC Round 1-3 starting poses', () => {
  assert.equal(getStartingModeForRound(1), 0);
  assert.equal(getStartingModeForRound(2), 1);
  assert.equal(getStartingModeForRound(3), 2);

  const frente = createInitialHardwareState('static', 0);
  assert.equal(frente.robot.x, -24);
  assert.equal(frente.opponent.x, 24);
  assert.equal(frente.robot.heading, 0);
  assert.equal(frente.opponent.heading, Math.PI);
  assert.ok(frente.ultrasonicCm > 0);

  const lado = createInitialHardwareState('static', 1);
  assert.equal(lado.robot.x, -13);
  assert.equal(lado.opponent.x, 13);
  assert.equal(lado.robot.heading, -Math.PI / 2);
  assert.equal(lado.opponent.heading, Math.PI / 2);
  assert.equal(lado.ultrasonicCm, -1);

  const espaldas = createInitialHardwareState('static', 2);
  assert.equal(espaldas.robot.x, -14);
  assert.equal(espaldas.opponent.x, 14);
  assert.equal(espaldas.robot.heading, Math.PI);
  assert.equal(espaldas.opponent.heading, 0);
  assert.equal(espaldas.ultrasonicCm, -1);
});

test('stepPhysics pushes static rival completely outside the ring along +X axis', () => {
  let hw = { ...createInitialHardwareState('static', 0), motor1: 1, motor2: 1 };
  for (let i = 0; i < 90 && !hw.opponentOutOfRing; i++) {
    hw = stepPhysics(hw, 1 / 30);
  }
  assert.equal(hw.opponentOutOfRing, true);
  assert.ok(hw.opponent.x > 46.5);
});

test('CircuitPythonSimVM.stepOnce steps line-by-line and exposes live variables snapshot', () => {
  const code = [
    'from ideaboard import IdeaBoard',
    'ib = IdeaBoard()',
    'vel = 0.75',
    'sensores = [1, 0, 1, 0]',
    'nombre = "SumoBot"',
    'ib.motor_1.throttle = vel',
  ].join('\n');

  const vm = new CircuitPythonSimVM(code, createInitialHardwareState('none', 0));
  assert.equal(vm.currentLine, 2);

  const s1 = vm.stepOnce(); // ib = IdeaBoard()
  assert.equal(s1.line, 2);
  const s2 = vm.stepOnce(); // vel = 0.75
  assert.equal(s2.line, 3);
  const s3 = vm.stepOnce(); // sensores = ...
  assert.equal(s3.line, 4);
  const s4 = vm.stepOnce(); // nombre = ...
  assert.equal(s4.line, 5);

  const vars = vm.getVariablesSnapshot();
  assert.deepEqual(
    vars.map((v) => [v.name, v.value, v.type]),
    [
      ['vel', '0.75', 'float'],
      ['sensores', '[1, 0, 1, 0]', 'list(4)'],
      ['nombre', '"SumoBot"', 'str'],
    ],
  );

  const s5 = vm.stepOnce(); // ib.motor_1.throttle = vel
  assert.equal(s5.line, 6);
  assert.equal(vm.getHardwareState().motor1, 0.75);
});

test('CircuitPythonSimVM preserves exact 1-based line numbers across comments, blanks, and multiline calls', () => {
  const code = [
    '# Comentario inicial', // line 1
    '', // line 2
    'from ideaboard import IdeaBoard', // line 3
    '', // line 4
    'def suma(a,', // line 5
    '         b):', // line 6
    '    return a + b', // line 7
    '', // line 8
    'total = suma(2, 3)', // line 9
    'final = total * 2', // line 10
  ].join('\n');

  const vm = new CircuitPythonSimVM(code, createInitialHardwareState('none', 0));
  assert.equal(vm.currentLine, 5);
  assert.equal(vm.stepOnce().line, 5); // def suma(...)
  assert.equal(vm.stepOnce().line, 9); // total = suma(2, 3)
  assert.equal(vm.stepOnce().line, 10); // final = total * 2
});

test('createTestBenchHardwareState configures center, sonar_target, and white_line test scenarios', () => {
  const center = createTestBenchHardwareState('center');
  assert.equal(center.robot.x, 0);
  assert.equal(center.robot.y, 0);
  assert.equal(center.opponent.active, false);
  assert.equal(center.ultrasonicCm, -1);

  const sonarTarget = createTestBenchHardwareState('sonar_target');
  assert.equal(sonarTarget.opponent.active, true);
  assert.equal(sonarTarget.opponent.mode, 'static');
  assert.ok(sonarTarget.ultrasonicCm > 15 && sonarTarget.ultrasonicCm < 24);

  const whiteLine = createTestBenchHardwareState('white_line');
  assert.equal(whiteLine.opponent.active, false);
  assert.ok(whiteLine.irSensors.some((s) => s.onWhite));
  const stepped = stepPhysics({ ...whiteLine, motor1: 0.5, motor2: 0.5 }, 0.08);
  assert.ok(stepped.irSensors.some((s) => s.onWhite));
});

test('describeMotorDriveState reports clear labels for idle, forward, reverse, curves, and pivots', () => {
  assert.deepEqual(describeMotorDriveState(0, 0, 'es'), { label: 'Detenido', tone: 'idle' });
  assert.deepEqual(describeMotorDriveState(0.8, 0.8, 'es'), { label: 'Avanzando', tone: 'forward' });
  assert.deepEqual(describeMotorDriveState(-0.6, -0.6, 'es'), { label: 'Retrocediendo', tone: 'reverse' });
  assert.deepEqual(describeMotorDriveState(0.7, -0.7, 'es'), {
    label: 'Giro sobre eje (Der.)',
    tone: 'turn_right',
  });
  assert.deepEqual(describeMotorDriveState(-0.7, 0.7, 'en'), {
    label: 'Pivot Left',
    tone: 'turn_left',
  });
});
