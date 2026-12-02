import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SENSORS_CONFIG,
  buildDiagnosticsProgram,
  buildDownloadableCodePy,
  buildSensorsProgramV1,
  buildSensorsProgramV2,
  detectVersionMismatch,
  isIrTriggered,
  matchNormalReplPrompt,
  matchPressAnyKeyPrompt,
  matchRawReplPrompt,
  normalizeColorReading,
  normalizeConfig,
  parseDataLine,
  stripAnsiSequences,
} from './sumobotSensorsProtocol';

test('parseDataLine parses V1 and V2 telemetry lines properly', () => {
  const v1Line = 'D,1250,45000,1200,8000,32000,-1,0.12,-0.04,9.81,0.01,-0.02,0.50,34.2';
  const parsedV1 = parseDataLine(v1Line, 'v1');
  assert.ok(parsedV1);
  assert.equal(parsedV1.t, 1250);
  assert.deepEqual(parsedV1.ir, [45000, 1200, 8000, 32000]);
  assert.equal(parsedV1.s5, -1);
  assert.equal(parsedV1.s5raw, -1);
  assert.equal(parsedV1.d, 34.2);

  const v2Line = 'D,250,620,180,910,300,455,0.01,0.02,9.80,0.000,-0.001,0.120,18.5';
  const parsedV2 = parseDataLine(v2Line, 'v2');
  assert.ok(parsedV2);
  assert.equal(parsedV2.s5, 455);
  assert.deepEqual(parsedV2.ir, [620, 180, 910, 300]);
});

test('parseDataLine rejects malformed or incomplete lines', () => {
  assert.equal(parseDataLine('BOOT,PRESSED', 'v1'), null);
  assert.equal(parseDataLine('D,1,2,3', 'v2'), null);
  assert.equal(parseDataLine('D,100,abc,2,3,4,5,0,0,9.8,0,0,0,12', 'v2'), null);
});

test('detectVersionMismatch identifies V1 vs V2 data mismatches', () => {
  const highIrSample = parseDataLine('D,100,40000,200,100,100,-1,0,0,9.8,0,0,0,20', 'v2');
  assert.ok(highIrSample);
  assert.match(detectVersionMismatch(highIrSample, 'v2') ?? '', /V1/);

  const v2SampleParsedAsV1 = parseDataLine('D,100,400,200,100,100,520,0,0,9.8,0,0,0,20', 'v1');
  assert.ok(v2SampleParsedAsV1);
  assert.match(detectVersionMismatch(v2SampleParsedAsV1, 'v1') ?? '', /V2/);

  const validV2 = parseDataLine('D,100,400,200,100,100,520,0,0,9.8,0,0,0,20', 'v2');
  assert.ok(validV2);
  assert.equal(detectVersionMismatch(validV2, 'v2'), null);
});

test('normalizeColorReading subtracts dark baseline and flags saturation', () => {
  const color = normalizeColorReading(60, 560, 160, 160);
  assert.ok(Math.abs(color.rNorm - 500 / 700) < 1e-6);
  assert.equal(color.saturated, false);
  assert.match(color.cssColor, /^rgb\(255,/);

  const sat = normalizeColorReading(10, 1020, 400, 200);
  assert.equal(sat.saturated, true);
});

test('isIrTriggered handles normal, inverted, and error values', () => {
  assert.equal(isIrTriggered(700, 512, false), true);
  assert.equal(isIrTriggered(200, 512, false), false);
  assert.equal(isIrTriggered(200, 512, true), true);
  assert.equal(isIrTriggered(-1, 512, true), false);
});

test('program generators emit expected V1/V2 CircuitPython templates', () => {
  const v1Code = buildSensorsProgramV1();
  assert.match(v1Code, /IO36/);
  assert.match(v1Code, /BOOT,PRESSED/);

  const cfg = normalizeConfig({ trig: 'IO27', echo: 'IO33', hz: 25 }, 'v2');
  const v2Code = buildSensorsProgramV2(cfg);
  assert.match(v2Code, /TRIG = "IO27"/);
  assert.match(v2Code, /ECHO = "IO33"/);
  assert.match(v2Code, /PERIODO = 0\.040/);
  assert.match(v2Code, /0x34/);

  assert.match(buildDiagnosticsProgram('v1'), /analogio/);
  assert.match(buildDiagnosticsProgram('v2'), /0x34/);
  assert.match(buildDownloadableCodePy('v1', DEFAULT_SENSORS_CONFIG), /SumoBot V1/);
});

test('REPL prompt matchers handle CircuitPython ANSI titles and Press-any-key pauses', () => {
  const normalWithAnsi =
    '\x1b]0;🐍127.0.0.1 | REPL | Adafruit CircuitPython 9.2.1\x07\r\n>>> \x1b[0m';
  assert.equal(stripAnsiSequences(normalWithAnsi).trim(), '>>>');
  assert.equal(matchNormalReplPrompt(normalWithAnsi), true);

  assert.equal(
    matchPressAnyKeyPrompt('Code done running.\r\n\r\nPress any key to enter the REPL. Use CTRL-D to reload.\r\n'),
    true,
  );
  assert.equal(matchNormalReplPrompt('Press any key to enter the REPL.'), false);

  const rawWithAnsi = '\x1b]0;🐍 raw REPL\x07raw REPL; CTRL-B to exit\r\n>';
  assert.equal(matchRawReplPrompt(rawWithAnsi), true);
  assert.equal(matchRawReplPrompt('raw REPL; CTRL-B to exit\r\n\r\n> '), true);
  assert.equal(matchRawReplPrompt('raw REPL; CTRL-B to exit\r\n>\x1b]0;🐍partial'), true);
  assert.equal(matchNormalReplPrompt('\r\n>>> \x1b]0;🐍partial'), true);
  assert.equal(matchNormalReplPrompt('\x00\r\n>>> '), true);
  assert.equal(matchRawReplPrompt('>>> '), false);
});

