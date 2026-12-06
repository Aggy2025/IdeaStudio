import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SUMOIA_DEFAULT_MODEL_URL,
  SUMOIA_FIRMWARES,
  SUMOIA_STATEMACHINE_PY,
  normalizeTeachableModelUrl,
  pickBestSumoPrediction,
  resolveSumoIaAction,
  stepSumoIaArenaPreview,
} from './sumoIaProtocol';

test('normalizeTeachableModelUrl normalizes trailing slashes and model.json suffixes', () => {
  const fromRoot = normalizeTeachableModelUrl(SUMOIA_DEFAULT_MODEL_URL);
  assert.equal(
    fromRoot.modelJsonUrl,
    'https://teachablemachine.withgoogle.com/models/xDaPhLJzn/model.json',
  );
  assert.equal(
    fromRoot.metadataJsonUrl,
    'https://teachablemachine.withgoogle.com/models/xDaPhLJzn/metadata.json',
  );

  const fromSuffix = normalizeTeachableModelUrl(
    'https://teachablemachine.withgoogle.com/models/abc123/model.json',
  );
  assert.equal(fromSuffix.baseUrl, 'https://teachablemachine.withgoogle.com/models/abc123/');

  assert.throws(() => normalizeTeachableModelUrl('   '), /EMPTY_URL/);
  assert.throws(() => normalizeTeachableModelUrl('not-a-url'), /INVALID_URL/);
});

test('pickBestSumoPrediction filters by confidence and avoids duplicate BLE sends', () => {
  const first = pickBestSumoPrediction(
    [
      { className: 'STOP', probability: 0.12 },
      { className: 'AVANZAR', probability: 0.86 },
      { className: 'DERECHA', probability: 0.02 },
    ],
    0.8,
    null,
  );
  assert.equal(first.topClass, 'AVANZAR');
  assert.equal(first.meetsThreshold, true);
  assert.equal(first.commandToSend, 'AVANZAR');

  // Same active command should not emit duplicate BLE write
  const repeated = pickBestSumoPrediction(
    [{ className: 'AVANZAR', probability: 0.94 }],
    0.8,
    'AVANZAR',
  );
  assert.equal(repeated.commandToSend, null);

  // Below threshold should not trigger send
  const weak = pickBestSumoPrediction(
    [{ className: 'DERECHA', probability: 0.55 }],
    0.8,
    'AVANZAR',
  );
  assert.equal(weak.meetsThreshold, false);
  assert.equal(weak.commandToSend, null);

  assert.equal(resolveSumoIaAction('izquierda'), 'IZQUIERDA');
  assert.equal(resolveSumoIaAction('desconocida'), null);
});

test('stepSumoIaArenaPreview moves safely inside Dojo ring and exposes 3 Sumo firmwares', () => {
  const moved = stepSumoIaArenaPreview({ x: 0, y: 0, headingDeg: 0 }, 'AVANZAR', 0.1);
  assert.ok(moved.x > 0);
  const clamped = stepSumoIaArenaPreview({ x: 40, y: 0, headingDeg: 0 }, 'AVANZAR', 0.1);
  assert.ok(Math.hypot(clamped.x, clamped.y) <= 34.001);

  assert.equal(SUMOIA_FIRMWARES.length, 3);
  assert.ok(SUMOIA_STATEMACHINE_PY.includes('class StateMachine'));
});
