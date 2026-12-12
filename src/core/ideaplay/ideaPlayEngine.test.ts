import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CALIBRATION,
  DEFAULT_TELEMETRY,
  IDEAPLAY_CIRCUITPYTHON_CODE,
  IDEAPLAY_GAMES,
  IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE,
  computeControlInput,
  computeSumoHardwareAssist,
  computeTiltDegrees,
  formatIdeaPlayMatrixCommand,
  formatIdeaPlayRgbCommand,
  mapDeviceMotionToAccel,
  mapDeviceOrientationToAccel,
  parseIdeaPlayTelemetryLine,
} from './ideaPlayEngine';

test('IDEAPLAY_GAMES exposes all 6 games including 06. Dojo Sumo for IdeaBoard + Sumobot', () => {
  assert.equal(IDEAPLAY_GAMES.length, 6);
  assert.deepEqual(
    IDEAPLAY_GAMES.map((g) => g.id),
    ['condor', 'escudo', 'drone', 'laberinto', 'tunel', 'sumo'],
  );
  assert.ok(IDEAPLAY_CIRCUITPYTHON_CODE.includes('from ideasense import IdeaSense'));
  assert.ok(IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE.includes('from ideaboard import IdeaBoard'));
  assert.ok(IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE.includes('board.IO0'));
  assert.ok(!IDEAPLAY_SUMOBOT_CIRCUITPYTHON_CODE.includes('from ideasense'));
});

test('parseIdeaPlayTelemetryLine parses IdeaSense and Sumobot USB serial JSON packets and rejects invalid input', () => {
  const pkt = parseIdeaPlayTelemetryLine(
    '{"ax":1.5,"ay":-2.1,"az":9.6,"gx":0.1,"gy":-0.2,"gz":0.0,"a":1,"b":0,"c":1,"temp":26.4,"light":610}',
  );
  assert.ok(pkt);
  assert.equal(pkt.ax, 1.5);
  assert.equal(pkt.ay, -2.1);
  assert.equal(pkt.a, true);
  assert.equal(pkt.b, false);
  assert.equal(pkt.c, true);
  assert.equal(pkt.temp, 26.4);
  assert.equal(pkt.light, 610);
  assert.equal(pkt.dist, -1);

  const sumoPkt = parseIdeaPlayTelemetryLine(
    '{"mode":"sumo","ax":0.0,"ay":0.0,"az":9.8,"a":1,"dist":18.5,"ir":[0.85,0.1,0.05,0.0],"imu":0}',
  );
  assert.ok(sumoPkt);
  assert.equal(sumoPkt.a, true);
  assert.equal(sumoPkt.dist, 18.5);
  assert.deepEqual(sumoPkt.ir, [0.85, 0.1, 0.05, 0]);
  assert.equal(sumoPkt.hasImu, false);

  assert.equal(parseIdeaPlayTelemetryLine('>>> ready'), null);
  assert.equal(parseIdeaPlayTelemetryLine('{bad json'), null);
});

test('computeSumoHardwareAssist maps HC-SR04 proximity and IR edge sensors into Dojo Sumo drive and steering', () => {
  const idleAssist = computeSumoHardwareAssist(DEFAULT_TELEMETRY);
  assert.equal(idleAssist.sonarDetected, false);
  assert.equal(idleAssist.driveBoost, 0);
  assert.equal(idleAssist.irEvasion, false);

  const activeAssist = computeSumoHardwareAssist({
    ...DEFAULT_TELEMETRY,
    dist: 15,
    ir: [0.9, 0.1, 0.0, 0.0],
  });
  assert.equal(activeAssist.sonarDetected, true);
  assert.equal(activeAssist.driveBoost, 1);
  assert.equal(activeAssist.irEvasion, true);
  assert.equal(activeAssist.irSteerX, 0.55);
});

test('computeControlInput applies IMU deadzone, inversion, calibration offsets, and keyboard/pad fusion', () => {
  const neutral = computeControlInput({
    telemetry: { ...DEFAULT_TELEMETRY, ax: 0.1, ay: 0.1, az: 9.8 },
    calibration: DEFAULT_CALIBRATION,
    useImu: true,
    keyboardAxes: { x: 0, y: 0 },
    keyboardButtons: { a: false, b: false, c: false },
    padAxes: { x: 0, y: 0 },
    padButtons: { a: false, b: false, c: false },
  });
  assert.equal(neutral.x, 0);
  assert.equal(neutral.y, 0);

  const tilted = computeControlInput({
    telemetry: { ...DEFAULT_TELEMETRY, ax: 5.5, ay: -3.2, az: 8.0, a: true },
    calibration: { ...DEFAULT_CALIBRATION, invertX: true },
    useImu: true,
    keyboardAxes: { x: 0, y: 0 },
    keyboardButtons: { a: false, b: true, c: false },
    padAxes: { x: 0, y: 0 },
    padButtons: { a: false, b: false, c: false },
  });
  assert.ok(tilted.x < -0.5);
  assert.ok(tilted.y < -0.3);
  assert.equal(tilted.a, true);
  assert.equal(tilted.b, true);
  assert.equal(tilted.c, false);
});

test('mapDeviceOrientationToAccel remaps tablet landscape angles and auto-centers upright posture', () => {
  const baseline = mapDeviceOrientationToAccel({ beta: 20, gamma: -60, screenAngle: 90 });
  const centered = mapDeviceOrientationToAccel({
    beta: 20,
    gamma: -60,
    screenAngle: 90,
    baseline: { rollDeg: baseline.rawRollDeg, pitchDeg: baseline.rawPitchDeg },
  });
  assert.equal(centered.ax, 0);
  assert.equal(centered.ay, 0);

  const steeredRight = mapDeviceOrientationToAccel({
    beta: 45,
    gamma: -60,
    screenAngle: 90,
    baseline: { rollDeg: baseline.rawRollDeg, pitchDeg: baseline.rawPitchDeg },
  });
  assert.ok(steeredRight.ax > 3.5);
  assert.equal(steeredRight.ay, 0);

  const tilt = computeTiltDegrees({ ...DEFAULT_TELEMETRY, ...steeredRight });
  assert.ok(tilt.rollDeg > 20);
});

test('mapDeviceMotionToAccel remaps accelerationIncludingGravity across screen orientations', () => {
  const portrait = mapDeviceMotionToAccel({ x: -4.9, y: 0, z: 8.5, screenAngle: 0 });
  assert.equal(portrait.ax, 4.9);

  const landscape = mapDeviceMotionToAccel({ x: 0, y: 4.9, z: 8.5, screenAngle: 90 });
  assert.equal(landscape.ax, 4.9);
});

test('formatIdeaPlayMatrixCommand and formatIdeaPlayRgbCommand format 25-bit and RGB commands', () => {
  const bits = Array.from({ length: 25 }, (_, i) => (i % 2 === 0 ? 1 : 0));
  assert.equal(formatIdeaPlayMatrixCommand(bits), 'M:1010101010101010101010101');
  assert.equal(formatIdeaPlayRgbCommand(300, -5, 128.4), 'RGB:255,0,128');
});
