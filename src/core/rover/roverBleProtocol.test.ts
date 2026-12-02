import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROVER_PARAM_KEYS,
  ROVER_PRESETS,
  RoverSimulado,
  formatAngle,
  mixJoystickToMotors,
  normalizeAngle,
  parseRoverDiagnostic,
  parseTelemetryLine,
  validateSequenceLines,
} from './roverBleProtocol';
import { ROVER_CODE_PY } from './roverCodePy';

test('angle helpers normalize into (-180, 180] and format signed degrees', () => {
  assert.equal(normalizeAngle(0), 0);
  assert.equal(normalizeAngle(270), -90);
  assert.equal(normalizeAngle(-270), 90);
  assert.equal(normalizeAngle(180), 180);
  assert.equal(normalizeAngle(-180), 180);

  assert.equal(formatAngle(45), '+45.0°');
  assert.equal(formatAngle(-12.34), '-12.3°');
  assert.equal(formatAngle(0), '0.0°');
});

test('parseTelemetryLine decodes H, R, and # error/warning/comment messages', () => {
  const h = parseTelemetryLine('H,45.2,T,2');
  assert.deepEqual(h, { type: 'heading', heading: 45.2, mode: 'T', queueLen: '2' });

  const r = parseTelemetryLine('R,-90.0');
  assert.deepEqual(r, { type: 'ref', ref: -90 });

  const errMsg = parseTelemetryLine('# err tiempo 5.0');
  assert.deepEqual(errMsg, {
    type: 'comment',
    message: 'err tiempo 5.0',
    isError: true,
    isWarning: false,
  });

  const crashMsg = parseTelemetryLine('# choque -.52g');
  assert.deepEqual(crashMsg, {
    type: 'comment',
    message: 'choque -.52g',
    isError: true,
    isWarning: false,
  });

  const warnMsg = parseTelemetryLine('# aviso: falta EJE');
  assert.deepEqual(warnMsg, {
    type: 'comment',
    message: 'aviso: falta EJE',
    isError: false,
    isWarning: true,
  });

  const okMsg = parseTelemetryLine('# ok FWD');
  assert.deepEqual(okMsg, {
    type: 'comment',
    message: 'ok FWD',
    isError: false,
    isWarning: false,
  });
});

test('parseRoverDiagnostic extracts axis, RG suggestion, emax, and accel summaries', () => {
  assert.deepEqual(parseRoverDiagnostic('RG sug 0.942'), { kind: 'rgSug', rg: 0.942 });
  assert.deepEqual(parseRoverDiagnostic('eje Y+ p.12'), {
    kind: 'axis',
    axis: 'Y+',
    pulse: '.12',
  });
  assert.deepEqual(parseRoverDiagnostic('eje X- verif 1'), {
    kind: 'axis',
    axis: 'X-',
    verif: 1,
  });
  assert.deepEqual(parseRoverDiagnostic('eje sin calibrar'), { kind: 'axisUncalibrated' });
  assert.deepEqual(parseRoverDiagnostic('emax 1.2@0.8 c.15'), {
    kind: 'emax',
    maxErrorDeg: 1.2,
    atSec: 0.8,
    maxCorr: 0.15,
  });
  assert.deepEqual(parseRoverDiagnostic('a+.11 f-.14 v.02'), {
    kind: 'accelSummary',
    launchG: '+.11',
    brakeG: '-.14',
    vibG: '.02',
  });
});

test('validateSequenceLines validates presets and EJE command and rejects invalid lines', () => {
  const sq = validateSequenceLines(ROVER_PRESETS.cuadrado);
  assert.equal(sq.ok, true);
  if (sq.ok) {
    assert.equal(sq.lines.length, 8);
  }

  const withEje = validateSequenceLines('EJE\nFWD|1\nSTAT');
  assert.equal(withEje.ok, true);

  const badCmd = validateSequenceLines('FWD|1\nSPIN|45');
  assert.equal(badCmd.ok, false);

  const tooLong = validateSequenceLines(Array.from({ length: 31 }, () => 'PING').join('\n'));
  assert.equal(tooLong.ok, false);
});

test('ROVER_PARAM_KEYS covers all 20 code.py PARAMETROS keys with matching defaults', () => {
  assert.equal(ROVER_PARAM_KEYS.length, 20);
  const byKey = Object.fromEntries(ROVER_PARAM_KEYS.map((p) => [p.key, p.defaultValue]));
  assert.equal(byKey.KP, 0.03);
  assert.equal(byKey.KI, 0.015);
  assert.equal(byKey.KD, 0.002);
  assert.equal(byKey.MAXC, 0.45);
  assert.equal(byKey.VMIN, 0.12);
  assert.equal(byKey.TVEL, 0.35);
  assert.equal(byKey.VEL, 0.5);
  assert.equal(byKey.VERIF, 1);
  assert.equal(byKey.AEJE, -1);
  assert.equal(byKey.TRIM, 1);
});

test('mixJoystickToMotors computes clamped differential drive commands', () => {
  assert.equal(mixJoystickToMotors(0, -1, 0.5), 'MOTOR|0.5|0.5');
  assert.equal(mixJoystickToMotors(1, 0, 0.5), 'MOTOR|0.3|-0.3');
  assert.equal(mixJoystickToMotors(0, 1, 1), 'MOTOR|-1|-1');
});

test('RoverSimulado supports EJE, STAT, SET trim reset, and FWD preserving rumbo_ref', () => {
  const rx: string[] = [];
  const sim = new RoverSimulado((s) => rx.push(s.trim()), 0, false);

  sim.recibir('PING');
  assert.ok(rx.includes('# PONG Sim'));

  sim.recibir('STAT');
  assert.ok(rx.includes('# KP 0.03 KI 0.015'));
  assert.ok(rx.includes('# eje sin calibrar'));

  // Run EJE to detect forward accelerometer axis
  sim.recibir('EJE');
  for (let i = 1; i <= 40; i++) {
    sim.stepTo(i * 0.02);
  }
  assert.equal(sim.P.AEJE, 1);
  assert.ok(rx.some((l) => l.startsWith('# eje Y+ p')));

  // Simulate slight angle discrepancy after TURN, then run FWD:
  // FWD holds initial heading without resetting planned ref!
  sim.recibir('ZERO');
  sim.stepTo(0.82);
  sim.recibir('TURN|90|0.4');
  for (let i = 42; i <= 250; i++) {
    sim.stepTo(i * 0.02);
  }
  assert.equal(sim.ref, 90);
  sim.h = 88.5;
  sim.recibir('FWD|1.2|0.5');
  for (let i = 251; i <= 330; i++) {
    sim.stepTo(i * 0.02);
  }
  assert.equal(sim.ref, 90);
  assert.ok(rx.some((l) => l.startsWith('#emax ')));
  assert.ok(rx.some((l) => l.startsWith('# RG sug ')));
  assert.ok(rx.some((l) => l.startsWith('#a+.')));

  // Verify SET|RG resets learned trim
  sim.recibir('SET|RG|0.98');
  assert.equal(sim.P.RG, 0.98);
  assert.equal(sim.trim[1], 0);
  assert.equal(sim.trim['-1'], 0);
});

test('ROVER_CODE_PY contains the exact CenfoBot Rover firmware header and EJE handler', () => {
  assert.ok(ROVER_CODE_PY.includes('CenfoBot Rover: comandos por BLE con movimientos precisos por IMU'));
  assert.ok(ROVER_CODE_PY.includes('"VERIF": 1'));
  assert.ok(ROVER_CODE_PY.includes('elif nombre == "EJE":'));
});
