import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOTION_CLASSES,
  buildInitialKnnDataset,
  buildKnnCircuitPythonCode,
  classifyKnn,
  extractImuFeatures,
  generateSimulatedImuSample,
  type ImuRawSample,
  type KnnMotionClass,
} from './imuKnnEngine';

function buildWindow(cls: KnnMotionClass, intensity = 1.0, noise = 0.08): ImuRawSample[] {
  const win: ImuRawSample[] = [];
  for (let i = 0; i < 12; i++) {
    const dt = i * 0.05;
    win.push(
      generateSimulatedImuSample(
        cls,
        1.2 + dt,
        intensity,
        noise,
        cls === 'golpe' ? Math.max(0, dt - 0.1) : 999,
      ),
    );
  }
  return win;
}

test('extractImuFeatures accurately reflects physical properties of IMU motion patterns', () => {
  const rest = extractImuFeatures(buildWindow('reposo'));
  const spin = extractImuFeatures(buildWindow('giro'));
  const tilt = extractImuFeatures(buildWindow('inclinacion'));
  const vib = extractImuFeatures(buildWindow('vibracion'));
  const hit = extractImuFeatures(buildWindow('golpe'));

  assert.ok(rest.dynAccelRms < 0.5, 'rest dynamic accel should be near 0');
  assert.ok(rest.gyroMag < 0.15, 'rest gyro rate should be near 0');
  assert.ok(spin.gyroMag > 2.0, 'spin gyro magnitude should be high');
  assert.ok(tilt.tiltDeg > 20, 'tilt angle should exceed 20 degrees');
  assert.ok(vib.accelStd > 1.0, 'vibration should have elevated acceleration std dev');
  assert.ok(hit.peakImpulse > 6.0, 'impact should produce a large peak dynamic impulse');
});

test('classifyKnn recognizes all 6 robotics movement categories against initial dataset', () => {
  const dataset = buildInitialKnnDataset();
  assert.equal(dataset.length, MOTION_CLASSES.length * 4);

  for (const expectedClass of MOTION_CLASSES) {
    const query = extractImuFeatures(buildWindow(expectedClass, 1.0, 0.1));
    const result = classifyKnn(query, dataset, 3, 'euclidean');
    assert.equal(
      result.predictedClass,
      expectedClass,
      `Expected ${expectedClass}, got ${result.predictedClass}`,
    );
    assert.equal(result.nearestNeighbors.length, 3);
    assert.ok(result.confidence >= 50);
  }
});

test('classifyKnn handles Manhattan metric, k clamping, and empty dataset safely', () => {
  const dataset = buildInitialKnnDataset();
  const query = extractImuFeatures(buildWindow('avance'));

  const emptyRes = classifyKnn(query, [], 3);
  assert.equal(emptyRes.predictedClass, null);
  assert.equal(emptyRes.nearestNeighbors.length, 0);

  const manhattanRes = classifyKnn(query, dataset, 99, 'manhattan');
  assert.equal(manhattanRes.kUsed, dataset.length);
  assert.equal(manhattanRes.predictedClass, 'avance');
});

test('buildKnnCircuitPythonCode emits valid IdeaBoard LSM6DS3TRC KNN program with trained examples', () => {
  const dataset = buildInitialKnnDataset();
  const code = buildKnnCircuitPythonCode(dataset, 5, 'es');
  assert.ok(code.includes('from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC'));
  assert.ok(code.includes('K = 5'));
  assert.ok(code.includes('def knn_clasificar('));
  assert.ok(code.includes('"golpe"'));
  assert.ok(code.includes('"vibracion"'));
});
