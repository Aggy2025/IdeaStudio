import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCsvExport, parsePlotterLine } from './plotterParser';

test('parsePlotterLine parses single numeric scalar', () => {
  const res = parsePlotterLine('42.75');
  assert.deepEqual(res?.channels, [{ label: 'ch1', value: 42.75 }]);
});

test('parsePlotterLine parses tuple and CSV sensor arrays', () => {
  const res = parsePlotterLine('(2100, 45200, 44900, 2300)');
  assert.deepEqual(res?.channels, [
    { label: 'ch1', value: 2100 },
    { label: 'ch2', value: 45200 },
    { label: 'ch3', value: 44900 },
    { label: 'ch4', value: 2300 },
  ]);
});

test('parsePlotterLine parses named key:value and key=value pairs', () => {
  const res = parsePlotterLine('[DASH] dist=28.5 m1:0.75 m2:-0.75 ir=9');
  assert.deepEqual(res?.channels, [
    { label: 'dist', value: 28.5 },
    { label: 'm1', value: 0.75 },
    { label: 'm2', value: -0.75 },
    { label: 'ir', value: 9 },
  ]);
});

test('parsePlotterLine ignores REPL prompts and plain text', () => {
  assert.equal(parsePlotterLine('>>> print(1)'), null);
  assert.equal(parsePlotterLine('Sumobot listo en Dojo'), null);
});

test('formatCsvExport outputs consistent tabular CSV', () => {
  const csv = formatCsvExport([
    { timestampMs: 100, channels: { dist: 30, ir: 0 } },
    { timestampMs: 200, channels: { dist: 22, ir: 8 } },
  ]);
  assert.equal(csv, 'timestamp_ms,dist,ir\n100,30,0\n200,22,8');
});
