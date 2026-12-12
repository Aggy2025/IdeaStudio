import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKLY_PRESETS, SUMOBOT_DOCS } from '../workspace/presets';
import { NAV_SECTIONS, normalizeSearchText, searchResponsiveMenu } from './navSearch';

test('normalizeSearchText strips Spanish accents and lowercases query', () => {
  assert.equal(normalizeSearchText('  Calibración Cámara '), 'calibracion camara');
});

test('searchResponsiveMenu returns all sections and no sub-results when query is empty', () => {
  const res = searchResponsiveMenu('   ', 'es', BLOCKLY_PRESETS, SUMOBOT_DOCS);
  assert.equal(res.sections.length, NAV_SECTIONS.length);
  assert.equal(res.presets.length, 0);
  assert.equal(res.docs.length, 0);
});

test('searchResponsiveMenu matches Spanish accented queries and English keywords across sections, presets, and docs', () => {
  const camRes = searchResponsiveMenu('camara', 'es', BLOCKLY_PRESETS, SUMOBOT_DOCS);
  assert.ok(camRes.sections.some((s) => s.id === 'lab'));

  const bleRes = searchResponsiveMenu('bluetooth', 'en', BLOCKLY_PRESETS, SUMOBOT_DOCS);
  assert.ok(bleRes.sections.some((s) => s.id === 'lab'));

  const docAndPresetRes = searchResponsiveMenu('ultrasonico', 'es', BLOCKLY_PRESETS, SUMOBOT_DOCS);
  assert.ok(docAndPresetRes.sections.some((s) => s.id === 'lab'));
  assert.ok(docAndPresetRes.docs.length > 0 || docAndPresetRes.presets.length > 0);

  const gamesRes = searchResponsiveMenu('juegos ideasense', 'es', BLOCKLY_PRESETS, SUMOBOT_DOCS);
  assert.ok(gamesRes.sections.some((s) => s.id === 'ideaplay'));

  const ideaPlayRes = searchResponsiveMenu('ideaplay', 'es', BLOCKLY_PRESETS, SUMOBOT_DOCS);
  assert.ok(ideaPlayRes.sections.some((s) => s.id === 'ideaplay'));
});
