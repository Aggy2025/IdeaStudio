import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialHardwareState } from '../simulator/sumobotEngine';
import {
  checkReplSnippetError,
  explainFriendlyError,
  explainRobotBehavior,
} from './learningHelpers';

test('explainRobotBehavior explains white border avoidance, rival attack, idle, and ring exit', () => {
  const idle = createInitialHardwareState('patrol', 0);
  const idleMsg = explainRobotBehavior(idle, false, 'es');
  assert.equal(idleMsg.tone, 'neutral');
  assert.match(idleMsg.title, /listo/i);

  const whiteState = createInitialHardwareState('patrol', 0);
  whiteState.irSensors[0].onWhite = true;
  whiteState.motor1 = -0.6;
  whiteState.motor2 = -0.6;
  const whiteMsg = explainRobotBehavior(whiteState, true, 'es');
  assert.equal(whiteMsg.tone, 'warning');
  assert.match(whiteMsg.title, /Borde blanco/i);
  assert.match(whiteMsg.detail, /retrocediendo/i);

  const attackState = createInitialHardwareState('patrol', 0);
  attackState.ultrasonicCm = 18;
  attackState.motor1 = 0.9;
  attackState.motor2 = 0.9;
  const attackMsg = explainRobotBehavior(attackState, true, 'es');
  assert.equal(attackMsg.tone, 'attack');
  assert.match(attackMsg.title, /18 cm/);
  assert.match(attackMsg.detail, /avanzando hacia adelante/i);

  const outState = createInitialHardwareState('patrol', 0);
  outState.outOfRing = true;
  const outMsg = explainRobotBehavior(outState, true, 'es');
  assert.equal(outMsg.tone, 'danger');
});

test('explainFriendlyError translates Python and USB errors into beginner-friendly hints', () => {
  const syntaxHint = explainFriendlyError("SyntaxError: expected ':' on line 4", 'es');
  assert.ok(syntaxHint);
  assert.match(syntaxHint.title, /escritura/i);
  assert.match(syntaxHint.hint, /dos puntos/i);

  const nameHint = explainFriendlyError("NameError: name 'motor_izq' is not defined", 'es');
  assert.ok(nameHint);
  assert.match(nameHint.title, /motor_izq/);

  const usbBusy = explainFriendlyError('NetworkError: Failed to open serial port.', 'es');
  assert.ok(usbBusy);
  assert.match(usbBusy.hint, /Mu|Thonny/i);

  const noMatch = explainFriendlyError('All sensors calibrated OK', 'es');
  assert.equal(noMatch, null);
});

test('checkReplSnippetError catches beginner typos in REPL commands', () => {
  assert.equal(checkReplSnippetError('if x > 10'), "SyntaxError: expected ':'");
  assert.equal(checkReplSnippetError('print(1 / 0)'), 'ZeroDivisionError: division by zero');
  assert.match(checkReplSnippetError('print("hola') ?? '', /SyntaxError/);
  assert.equal(checkReplSnippetError('print("hola")'), null);
});
