import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SUMOBOT_BLE_PY,
  SUMO_WEB_BLE_NAME,
  clampSumoSpeed,
  formatSumoWebPacket,
  getSumoWebVisualState,
  mapKeyToSumoWebCmd,
  stepSumoWebArenaPreview,
} from './sumoWebProtocol';

test('formatSumoWebPacket formats CMD,SPEED within 0.10..1.00 matching sumobot_ble.py', () => {
  assert.equal(clampSumoSpeed(0.01), 0.1);
  assert.equal(clampSumoSpeed(1.9), 1.0);
  assert.equal(formatSumoWebPacket('F', 0.5), 'F,0.50');
  assert.equal(formatSumoWebPacket('B', 0.72), 'B,0.72');
  assert.equal(formatSumoWebPacket('S', 0.3), 'S,0.30');
  assert.equal(SUMO_WEB_BLE_NAME, 'Sumobot_BLE');
});

test('mapKeyToSumoWebCmd and getSumoWebVisualState handle directional and LED feedback', () => {
  assert.equal(mapKeyToSumoWebCmd('ArrowUp'), 'F');
  assert.equal(mapKeyToSumoWebCmd('w'), 'F');
  assert.equal(mapKeyToSumoWebCmd('ArrowDown'), 'B');
  assert.equal(mapKeyToSumoWebCmd('ArrowLeft'), 'L');
  assert.equal(mapKeyToSumoWebCmd('ArrowRight'), 'R');
  assert.equal(mapKeyToSumoWebCmd(' '), 'S');
  assert.equal(mapKeyToSumoWebCmd('z'), null);

  const fwd = getSumoWebVisualState('F', 'es');
  assert.match(fwd.label, /Verde/i);
  const stop = getSumoWebVisualState('S', 'en');
  assert.match(stop.label, /Yellow/i);
});

test('stepSumoWebArenaPreview advances robot position and firmware exports valid Sumobot_BLE code', () => {
  const fwd = stepSumoWebArenaPreview({ x: 0, y: 0, headingDeg: 0 }, 'F', 0.8, 0.1);
  assert.ok(fwd.x > 0);
  const turned = stepSumoWebArenaPreview({ x: 0, y: 0, headingDeg: 0 }, 'R', 0.5, 0.1);
  assert.ok(turned.headingDeg > 0);
  assert.ok(SUMOBOT_BLE_PY.includes('ble.name = "Sumobot_BLE"'));
  assert.ok(SUMOBOT_BLE_PY.includes('cmd, vel_str = text.split(",")'));
});
