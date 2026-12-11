import type { SimulatorHardwareState } from './sumobotEngine';

export type RoundOutcome = 'player_ippon' | 'rival_ippon' | 'draw';
export type MatchWinner = 'player' | 'rival' | 'draw' | null;
export type SimControlMode = 'program' | 'manual';

export interface ManualDriveInput {
  forward: number; // -1..1
  turn: number; // -1 (left) .. 1 (right)
  turbo: boolean;
}

export interface TournamentMatchState {
  roundNumber: number;
  playerScore: number;
  rivalScore: number;
  roundHistory: RoundOutcome[];
  activeRoundOutcome: RoundOutcome | null;
  roundEndPauseSeconds: number;
  matchWinner: MatchWinner;
}

export const ROUND_TRANSITION_SECONDS = 1.6;
export const MATCH_MAX_SECONDS = 90;

export function createInitialTournamentState(): TournamentMatchState {
  return {
    roundNumber: 1,
    playerScore: 0,
    rivalScore: 0,
    roundHistory: [],
    activeRoundOutcome: null,
    roundEndPauseSeconds: 0,
    matchWinner: null,
  };
}

export function mixManualDriveToMotors(input: ManualDriveInput): {
  motor1: number;
  motor2: number;
} {
  const scale = input.turbo ? 1.0 : 0.72;
  const rawLeft = (input.forward + input.turn * 0.75) * scale;
  const rawRight = (input.forward - input.turn * 0.75) * scale;
  const clamp = (v: number) => Math.max(-1, Math.min(1, Number(v.toFixed(3))));
  return {
    motor1: clamp(rawLeft),
    motor2: clamp(rawRight),
  };
}

function resolveDecidedWinner(
  playerScore: number,
  rivalScore: number,
  roundsPlayed: number,
): MatchWinner {
  if (playerScore >= 2) return 'player';
  if (rivalScore >= 2) return 'rival';
  if (roundsPlayed >= 3) {
    if (playerScore > rivalScore) return 'player';
    if (rivalScore > playerScore) return 'rival';
    return 'draw';
  }
  return null;
}

export function stepTournamentMatch(
  state: TournamentMatchState,
  hw: Pick<SimulatorHardwareState, 'outOfRing' | 'opponentOutOfRing' | 'elapsedSeconds'>,
  dtSeconds: number,
): { nextState: TournamentMatchState; shouldResetArena: boolean; roundEndedNow: RoundOutcome | null } {
  if (state.matchWinner !== null) {
    return { nextState: state, shouldResetArena: false, roundEndedNow: null };
  }

  if (state.activeRoundOutcome !== null) {
    const remaining = state.roundEndPauseSeconds - Math.max(0, dtSeconds);
    if (remaining > 0) {
      return {
        nextState: { ...state, roundEndPauseSeconds: remaining },
        shouldResetArena: false,
        roundEndedNow: null,
      };
    }

    const decided = resolveDecidedWinner(
      state.playerScore,
      state.rivalScore,
      state.roundHistory.length,
    );
    if (decided !== null) {
      return {
        nextState: {
          ...state,
          roundEndPauseSeconds: 0,
          matchWinner: decided,
        },
        shouldResetArena: false,
        roundEndedNow: null,
      };
    }

    return {
      nextState: {
        ...state,
        roundNumber: Math.min(3, state.roundNumber + 1),
        activeRoundOutcome: null,
        roundEndPauseSeconds: 0,
      },
      shouldResetArena: true,
      roundEndedNow: null,
    };
  }

  let outcome: RoundOutcome | null = null;
  if (hw.opponentOutOfRing) {
    outcome = 'player_ippon';
  } else if (hw.outOfRing) {
    outcome = 'rival_ippon';
  } else if (hw.elapsedSeconds >= MATCH_MAX_SECONDS) {
    outcome = 'draw';
  }

  if (!outcome) {
    return { nextState: state, shouldResetArena: false, roundEndedNow: null };
  }

  const nextPlayerScore = state.playerScore + (outcome === 'player_ippon' ? 1 : 0);
  const nextRivalScore = state.rivalScore + (outcome === 'rival_ippon' ? 1 : 0);
  const nextHistory = [...state.roundHistory, outcome];

  const immediateWinner = resolveDecidedWinner(
    nextPlayerScore,
    nextRivalScore,
    nextHistory.length,
  );

  return {
    nextState: {
      ...state,
      playerScore: nextPlayerScore,
      rivalScore: nextRivalScore,
      roundHistory: nextHistory,
      activeRoundOutcome: outcome,
      roundEndPauseSeconds: immediateWinner !== null ? 0 : ROUND_TRANSITION_SECONDS,
      matchWinner: immediateWinner,
    },
    shouldResetArena: false,
    roundEndedNow: outcome,
  };
}
