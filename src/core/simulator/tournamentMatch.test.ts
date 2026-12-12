import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTournamentState,
  mixManualDriveToMotors,
  ROUND_TRANSITION_SECONDS,
  selectTournamentRound,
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

test('selectTournamentRound jumps directly to Round 3 and concludes match cleanly on win', () => {
  const initial = createInitialTournamentState();
  const r3Start = selectTournamentRound(initial, 3);
  assert.equal(r3Start.roundNumber, 3);
  assert.equal(r3Start.playerScore, 0);
  assert.equal(r3Start.rivalScore, 0);
  assert.deepEqual(r3Start.roundOutcomes, [null, null, null]);

  const r3End = stepTournamentMatch(
    r3Start,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 6 },
    1 / 30,
  );
  assert.equal(r3End.roundEndedNow, 'player_ippon');
  assert.equal(r3End.nextState.playerScore, 1);
  assert.equal(r3End.nextState.matchWinner, 'player');
  assert.deepEqual(r3End.nextState.roundOutcomes, [null, null, 'player_ippon']);

  const backToR2 = selectTournamentRound(r3End.nextState, 2);
  assert.equal(backToR2.roundNumber, 2);
  assert.equal(backToR2.playerScore, 0);
  assert.equal(backToR2.rivalScore, 0);
  assert.equal(backToR2.matchWinner, null);
  assert.deepEqual(backToR2.roundOutcomes, [null, null, null]);
});

test('selectTournamentRound preserves prior rounds when jumping back and clears matchWinner', () => {
  let state = createInitialTournamentState();
  // Win R1
  state = stepTournamentMatch(
    state,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 5 },
    1 / 30,
  ).nextState;
  state = stepTournamentMatch(
    state,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 5 },
    ROUND_TRANSITION_SECONDS + 0.1,
  ).nextState;
  // Win R2 -> matchWinner = 'player' (2-0)
  state = stepTournamentMatch(
    state,
    { outOfRing: false, opponentOutOfRing: true, elapsedSeconds: 7 },
    1 / 30,
  ).nextState;
  assert.equal(state.matchWinner, 'player');
  assert.equal(state.playerScore, 2);

  // Jump back to Round 2: keeps R1 win (1-0), clears R2+ and clears matchWinner
  const replayR2 = selectTournamentRound(state, 2);
  assert.equal(replayR2.roundNumber, 2);
  assert.equal(replayR2.playerScore, 1);
  assert.equal(replayR2.rivalScore, 0);
  assert.equal(replayR2.matchWinner, null);
  assert.deepEqual(replayR2.roundOutcomes, ['player_ippon', null, null]);

  // Jump back to Round 1: resets all scores to 0-0
  const replayR1 = selectTournamentRound(state, 1);
  assert.equal(replayR1.roundNumber, 1);
  assert.equal(replayR1.playerScore, 0);
  assert.equal(replayR1.rivalScore, 0);
  assert.deepEqual(replayR1.roundOutcomes, [null, null, null]);
});
