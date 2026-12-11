import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTournamentState,
  mixManualDriveToMotors,
  ROUND_TRANSITION_SECONDS,
  stepTournamentMatch,
} from './tournamentMatch';

test('mixManualDriveToMotors computes differential steering and turbo scaling', () => {
  const normalFwd = mixManualDriveToMotors({ forward: 1, turn: 0, turbo: false });
  assert.deepEqual(normalFwd, { motor1: 0.72, motor2: 0.72 });

  const turboFwd = mixManualDriveToMotors({ forward: 1, turn: 0, turbo: true });
  assert.deepEqual(turboFwd, { motor1: 1, motor2: 1 });

  const spinRight = mixManualDriveToMotors({ forward: 0, turn: 1, turbo: true });
  assert.equal(spinRight.motor1, 0.75);
  assert.equal(spinRight.motor2, -0.75);
});

test('stepTournamentMatch awards Best-of-3 Ippon rounds and transitions cleanly', () => {
  let state = createInitialTournamentState();
  assert.equal(state.roundNumber, 1);

  const r1 = stepTournamentMatch(
    state,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 8 },
    1 / 30,
  );
  assert.equal(r1.roundEndedNow, 'player_ippon');
  assert.equal(r1.nextState.playerScore, 1);
  assert.equal(r1.nextState.matchWinner, null);

  state = r1.nextState;
  const waiting = stepTournamentMatch(
    state,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 8 },
    0.5,
  );
  assert.equal(waiting.shouldResetArena, false);

  const resetTick = stepTournamentMatch(
    waiting.nextState,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 8 },
    ROUND_TRANSITION_SECONDS,
  );
  assert.equal(resetTick.shouldResetArena, true);
  assert.equal(resetTick.nextState.roundNumber, 2);
  assert.equal(resetTick.nextState.activeRoundOutcome, null);

  const r2 = stepTournamentMatch(
    resetTick.nextState,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 12 },
    1 / 30,
  );
  assert.equal(r2.nextState.playerScore, 2);
  assert.equal(r2.nextState.matchWinner, 'player');
});

test('stepTournamentMatch handles 3-round draw via Hikiwake', () => {
  let state = createInitialTournamentState();
  for (let i = 0; i < 3; i++) {
    const end = stepTournamentMatch(
      state,
      { outOfRing: false, opponentOutOfRing: false, elapsedSeconds: 90 },
      1 / 30,
    );
    state = end.nextState;
    if (i < 2) {
      state = stepTournamentMatch(
        state,
        { outOfRing: false, opponentOutOfRing: false, elapsedSeconds: 90 },
        ROUND_TRANSITION_SECONDS + 0.1,
      ).nextState;
    }
  }
  assert.equal(state.roundHistory.length, 3);
  assert.equal(state.matchWinner, 'draw');
});
