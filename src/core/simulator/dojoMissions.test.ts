import test from 'node:test';
import assert from 'node:assert/strict';
import { DOJO_MISSIONS, evaluateDojoMissions } from './dojoMissions';

test('DOJO_MISSIONS exposes 5 progressive Sumobot missions', () => {
  assert.equal(DOJO_MISSIONS.length, 5);
  assert.equal(DOJO_MISSIONS[0].id, 'survive_edge');
  assert.equal(DOJO_MISSIONS[4].id, 'champion_aggressive');
});

test('evaluateDojoMissions completes programmed missions and ignores manual mode', () => {
  const manualAttempt = evaluateDojoMissions([], {
    hardware: { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 6 },
    tournament: { roundNumber: 1, matchWinner: null },
    opponentMode: 'static',
    simControlMode: 'manual',
  });
  assert.equal(manualAttempt.newlyCompleted.length, 0);

  const r1Win = evaluateDojoMissions([], {
    hardware: { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 8 },
    tournament: { roundNumber: 1, matchWinner: null },
    opponentMode: 'static',
    simControlMode: 'program',
  });
  assert.deepEqual(
    r1Win.newlyCompleted.map((m) => m.id),
    ['push_static_r1'],
  );

  const surviveAndChamp = evaluateDojoMissions(r1Win.completedIds, {
    hardware: { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 14 },
    tournament: { roundNumber: 2, matchWinner: 'player' },
    opponentMode: 'aggressive',
    simControlMode: 'program',
  });
  assert.deepEqual(
    surviveAndChamp.newlyCompleted.map((m) => m.id),
    ['survive_edge', 'champion_aggressive'],
  );
  assert.equal(surviveAndChamp.completedIds.length, 3);
});
