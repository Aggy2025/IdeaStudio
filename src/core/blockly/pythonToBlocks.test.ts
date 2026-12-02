import test from 'node:test';
import assert from 'node:assert/strict';
import * as Blockly from 'blockly';
import { convertPythonToBlocklyState } from './pythonToBlocks';
import {
  generateCircuitPythonFromWorkspace,
  registerSumobotBlocks,
} from './sumobotBlocks';

test('convertPythonToBlocklyState converts while True, if/elif/else, ultrasonic, IR, and motors into valid Blockly blocks', () => {
  const python = `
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
infrarrojos = [sen1, sen2, sen3, sen4]

while True:
    print(f"[DASH] dist={sonar.dist_cm()}")
    if on_white(infrarrojos, 10000):
        ib.pixel = (255, 160, 0)
        ib.motor_1.throttle = -0.65
        ib.motor_2.throttle = -0.65
        sleep(0.4)
    elif sonar.dist_cm() > 0 and sonar.dist_cm() < 38:
        ib.pixel = (235, 45, 45)
        ib.motor_1.throttle = 0.95
        ib.motor_2.throttle = 0.95
        sleep(0.08)
    else:
        ib.motor_1.throttle = 0
        ib.motor_2.throttle = 0
`;

  const result = convertPythonToBlocklyState(python, 'es');
  assert.ok(result.convertedCount >= 10);
  assert.equal(result.warnings.length, 0);

  // Round-trip: load into headless Blockly workspace and regenerate Python!
  registerSumobotBlocks('es');
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(result.workspaceState, ws);
  const regenerated = generateCircuitPythonFromWorkspace(ws);
  assert.ok(regenerated.includes('while True:'));
  assert.ok(regenerated.includes('sonar.dist_cm()'));
  assert.ok(regenerated.includes('on_white(infrarrojos, 10000)'));
  assert.ok(regenerated.includes('ib.motor_1.throttle = 0.95'));
  assert.ok(regenerated.includes('ib.pixel = (255, 160, 0)'));
});

test('convertPythonToBlocklyState converts variables, for loops, and rainbow LED blocks', () => {
  const python = `
from ideaboard import IdeaBoard
from time import sleep
ib = IdeaBoard()
velocidad = 0.7
for i in range(4):
    ib.arcoiris = 120
    ib.motor_1.throttle = velocidad
    ib.motor_2.throttle = -(velocidad)
    sleep(0.2)
`;
  const result = convertPythonToBlocklyState(python, 'es');
  registerSumobotBlocks('es');
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(result.workspaceState, ws);
  const regenerated = generateCircuitPythonFromWorkspace(ws);
  assert.ok(regenerated.includes('velocidad = 0.7'));
  assert.ok(regenerated.includes('for count in range(4):'));
  assert.ok(regenerated.includes('ib.arcoiris = 120'));
  assert.ok(regenerated.includes('ib.motor_1.throttle = velocidad'));
});

test('convertPythonToBlocklyState converts IdeaSense Explorer scripts cleanly and round-trips', () => {
  const python = `
from ideasense import IdeaSense
from time import sleep

idea = IdeaSense()
idea.matrix_brightness = 0.4
idea.matrix.fill(0)
idea.matrix[2, 3] = 1
_pat = [[1, 0, 1, 0, 1], [0, 1, 0, 1, 0], [1, 0, 1, 0, 1], [0, 1, 0, 1, 0], [1, 0, 1, 0, 1]]
for _r in range(5):
    for _c in range(5):
        idea.matrix[_c, _r] = _pat[_r][_c]
if idea.pressed[0]:
    print(idea.temp)
    print(idea.humid)
    print(idea.light)
`;
  const result = convertPythonToBlocklyState(python, 'es');
  assert.equal(result.warnings.length, 0);
  assert.ok(result.convertedCount >= 7);

  registerSumobotBlocks('es');
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(result.workspaceState, ws);
  const regenerated = generateCircuitPythonFromWorkspace(ws);
  assert.ok(regenerated.includes('from ideasense import IdeaSense'));
  assert.ok(regenerated.includes('idea.matrix.brightness(0.4)'));
  assert.ok(regenerated.includes('idea.matrix.fill(0)'));
  assert.ok(regenerated.includes('idea.matrix[2, 3] = 1'));
  assert.ok(regenerated.includes('_pat = [[1, 0, 1, 0, 1]'));
  assert.ok(regenerated.includes('idea.pressed[0]'));
  assert.ok(regenerated.includes('idea.temp'));
  ws.dispose();
});

test('convertPythonToBlocklyState converts SumoBot v2 scripts cleanly and round-trips', () => {
  const python = `
from sumobot_v2 import SumoBotV2
import board

sumo = SumoBotV2(board.I2C())
sumo.led = (255, 0, 128)
if sumo.infrared[0] < 500:
    print(list(sumo.color()))
    print(sumo.detector)
`;
  const result = convertPythonToBlocklyState(python, 'es');
  assert.equal(result.warnings.length, 0);
  assert.ok(result.convertedCount >= 4);

  registerSumobotBlocks('es');
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(result.workspaceState, ws);
  const regenerated = generateCircuitPythonFromWorkspace(ws);
  assert.ok(regenerated.includes('SumoBotV2'));
  assert.ok(regenerated.includes('.led = (255, 0, 128)'));
  assert.ok(regenerated.includes('.infrared[0]'));
  assert.ok(regenerated.includes('.color()'));
  assert.ok(regenerated.includes('.detector'));
  ws.dispose();
});

test('All INITIAL_LOCAL_FILES .py scripts convert to Blockly state and load into Blockly.Workspace without connection errors', async () => {
  const { INITIAL_LOCAL_FILES } = await import('../workspace/presets');
  registerSumobotBlocks('es');
  for (const file of INITIAL_LOCAL_FILES) {
    if (!file.name.endsWith('.py')) continue;
    const res = convertPythonToBlocklyState(file.content, 'es');
    const ws = new Blockly.Workspace();
    assert.doesNotThrow(() => {
      Blockly.serialization.workspaces.load(res.workspaceState, ws);
    }, `File ${file.path} should load cleanly into Blockly without connection errors`);
    ws.dispose();
  }
});


