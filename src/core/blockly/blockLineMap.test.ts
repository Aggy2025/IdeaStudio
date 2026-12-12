import test from 'node:test';
import assert from 'node:assert/strict';
import { stripBlockMarkersAndBuildLineMap } from './blockLineMap';

test('stripBlockMarkersAndBuildLineMap strips markers and aligns 1-indexed lines to block IDs', () => {
  const marked = [
    'from ideaboard import IdeaBoard',
    '',
    'ib = IdeaBoard()',
    '',
    '#@blk:blk_loop',
    'while True:',
    '  #@blk:blk_pixel',
    '  ib.pixel = (0, 255, 0)',
    '  #@blk:blk_sleep',
    '  time.sleep(0.2)',
    '',
  ].join('\n');

  const res = stripBlockMarkersAndBuildLineMap(marked);
  assert.ok(!res.code.includes('#@blk:'));
  const lines = res.code.split('\n');
  assert.equal(lines[4], 'while True:');
  assert.equal(res.lineToBlockId[5], 'blk_loop');
  assert.equal(res.lineToBlockId[6], 'blk_pixel');
  assert.equal(res.lineToBlockId[7], 'blk_sleep');
});

test('stripBlockMarkersAndBuildLineMap handles quoted block IDs and leading blank lines', () => {
  const marked = [
    '',
    '#@blk:\'b1\'',
    'x = 1',
    '#@blk:"b2"',
    'y = x + 2',
  ].join('\n');

  const res = stripBlockMarkersAndBuildLineMap(marked);
  assert.equal(res.code, 'x = 1\ny = x + 2\n');
  assert.equal(res.lineToBlockId[1], 'b1');
  assert.equal(res.lineToBlockId[2], 'b2');
});
