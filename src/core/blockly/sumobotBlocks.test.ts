import test from 'node:test';
import assert from 'node:assert/strict';
import * as Blockly from 'blockly';
import {
  generateCircuitPythonFromWorkspace,
  registerSumobotBlocks,
} from './sumobotBlocks';
import { BLOCKLY_PRESETS, INITIAL_LOCAL_FILES } from '../workspace/presets';

test('Blockly Sumobot blocks generate valid CircuitPython code with imports', () => {
  registerSumobotBlocks('es');
  const ws = new Blockly.Workspace();
  const loop = ws.newBlock('ib_forever');
  const move = ws.newBlock('sumo_move');
  move.setFieldValue('forward', 'DIR');
  const speed = ws.newBlock('math_number');
  speed.setFieldValue(0.8, 'NUM');
  move.getInput('SPEED')?.connection?.connect(speed.outputConnection!);

  const pix = ws.newBlock('ib_pixel_rgb');
  const r = ws.newBlock('math_number');
  r.setFieldValue(0, 'NUM');
  const g = ws.newBlock('math_number');
  g.setFieldValue(255, 'NUM');
  const b = ws.newBlock('math_number');
  b.setFieldValue(0, 'NUM');
  pix.getInput('R')?.connection?.connect(r.outputConnection!);
  pix.getInput('G')?.connection?.connect(g.outputConnection!);
  pix.getInput('B')?.connection?.connect(b.outputConnection!);

  move.nextConnection?.connect(pix.previousConnection!);
  loop.getInput('DO')?.connection?.connect(move.previousConnection!);

  const py = generateCircuitPythonFromWorkspace(ws);
  assert.ok(py.includes('from ideaboard import IdeaBoard'));
  assert.ok(py.includes('while True:'));
  assert.ok(py.includes('ib.motor_1.throttle = 0.8'));
  assert.ok(py.includes('ib.pixel = (0, 255, 0)'));
});

test('All CENFOTEC & IdeaScratch BLOCKLY_PRESETS load cleanly and generate CircuitPython', () => {
  registerSumobotBlocks('es');
  assert.ok(BLOCKLY_PRESETS.length >= 30);
  assert.ok(INITIAL_LOCAL_FILES.length >= 20);

  for (const preset of BLOCKLY_PRESETS) {
    const ws = new Blockly.Workspace();
    const stateObj = preset.state as { xml?: unknown };
    if (typeof stateObj?.xml === 'string') {
      const dom = Blockly.utils.xml.textToDom(stateObj.xml);
      Blockly.Xml.domToWorkspace(dom, ws);
    } else {
      Blockly.serialization.workspaces.load(preset.state, ws);
    }
    assert.ok(ws.getAllBlocks(false).length > 0, `Preset ${preset.id} has blocks`);
    const py = generateCircuitPythonFromWorkspace(ws);
    assert.ok(py.trim().length > 0, `Preset ${preset.id} generates Python`);
    ws.dispose();
  }
});

test('IdeaSense Explorer blocks generate authentic CircuitPython with _FONT5X5 and IdeaSense imports', () => {
  registerSumobotBlocks('es');
  const ws = new Blockly.Workspace();
  const setup = ws.newBlock('explorer_setup');
  const showChar = ws.newBlock('explorer_show_char');
  const ch = ws.newBlock('text');
  ch.setFieldValue('A', 'TEXT');
  showChar.getInput('CHAR')?.connection?.connect(ch.outputConnection!);

  const matrixDraw = ws.newBlock('explorer_matrix_draw');
  const temp = ws.newBlock('explorer_temp');
  const printBlk = ws.newBlock('text_print');
  printBlk.getInput('TEXT')?.connection?.connect(temp.outputConnection!);

  setup.nextConnection?.connect(showChar.previousConnection!);
  showChar.nextConnection?.connect(matrixDraw.previousConnection!);
  matrixDraw.nextConnection?.connect(printBlk.previousConnection!);

  const py = generateCircuitPythonFromWorkspace(ws);
  assert.ok(py.includes('from ideasense import IdeaSense'));
  assert.ok(py.includes('idea = IdeaSense()'));
  assert.ok(py.includes('_FONT5X5 = {'));
  assert.ok(py.includes('def _show_char('));
  assert.ok(py.includes('_show_char('));
  assert.ok(py.includes('idea.temp'));
  assert.ok(py.includes('_pat = ['));
  ws.dispose();
});

test('SumoBot v2 blocks (setup, led, infrared, color, detector) generate valid CircuitPython', () => {
  registerSumobotBlocks('es');
  const ws = new Blockly.Workspace();
  const setup = ws.newBlock('sumov2_setup');
  const led = ws.newBlock('sumov2_led');
  const ir = ws.newBlock('sumov2_ir_read');
  const printBlk = ws.newBlock('text_print');
  printBlk.getInput('TEXT')?.connection?.connect(ir.outputConnection!);

  setup.nextConnection?.connect(led.previousConnection!);
  led.nextConnection?.connect(printBlk.previousConnection!);

  const py = generateCircuitPythonFromWorkspace(ws);
  assert.ok(py.includes('SumoBotV2'));
  assert.ok(py.includes('.led ='));
  assert.ok(py.includes('.infrared['));
  ws.dispose();
});
