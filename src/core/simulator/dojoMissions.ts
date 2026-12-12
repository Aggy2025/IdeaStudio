import type { OpponentMode, SimulatorHardwareState } from './sumobotEngine';
import type { SimControlMode, TournamentMatchState } from './tournamentMatch';

export interface DojoMission {
  id: string;
  titleEs: string;
  titleEn: string;
  goalEs: string;
  goalEn: string;
  recommendedOpponent: OpponentMode;
  recommendedRound: 1 | 2 | 3;
}

export interface MissionEvalContext {
  hardware: Pick<
    SimulatorHardwareState,
    'outOfRing' | 'opponentOutOfRing' | 'elapsedSeconds'
  >;
  tournament: Pick<TournamentMatchState, 'roundNumber' | 'matchWinner'>;
  opponentMode: OpponentMode;
  simControlMode: SimControlMode;
}

export const DOJO_MISSIONS_STORAGE_KEY = 'ideastudio_completed_missions_v1';

export const DOJO_MISSIONS: DojoMission[] = [
  {
    id: 'survive_edge',
    titleEs: '1. No te caigas del ring',
    titleEn: '1. Stay Inside the Ring',
    goalEs: 'Mantén tu Sumobot programado dentro del Dojo 12 s sin pisar fuera del borde.',
    goalEn: 'Keep your programmed Sumobot inside the Dojo for 12 s without going out.',
    recommendedOpponent: 'none',
    recommendedRound: 1,
  },
  {
    id: 'push_static_r1',
    titleEs: '2. Radar fijado y empuje',
    titleEn: '2. Sonar Lock & Push',
    goalEs: 'Saca del ring al rival estático en Ronda 1 (Frente a frente) en ≤ 15 s.',
    goalEn: 'Push the static rival out in Round 1 (Head-On) within 15 s.',
    recommendedOpponent: 'static',
    recommendedRound: 1,
  },
  {
    id: 'win_round2_side',
    titleEs: '3. Duelo de lado (Ronda 2)',
    titleEn: '3. Side-by-Side Duel (R2)',
    goalEs: 'Gana la Ronda 2 (direcciones opuestas) sacando al rival Patrulla con tu código.',
    goalEn: 'Win Round 2 (opposite directions) against Patrol using your code.',
    recommendedOpponent: 'patrol',
    recommendedRound: 2,
  },
  {
    id: 'win_round3_back',
    titleEs: '4. Giro de espaldas (Ronda 3)',
    titleEn: '4. Back-to-Back Turn (R3)',
    goalEs: 'Gana la Ronda 3 (espalda con espalda) contra el rival Patrulla con tu código.',
    goalEn: 'Win Round 3 (back-to-back) against Patrol using your code.',
    recommendedOpponent: 'patrol',
    recommendedRound: 3,
  },
  {
    id: 'champion_aggressive',
    titleEs: '5. Campeón Nihon-senbo',
    titleEn: '5. Nihon-senbo Champion',
    goalEs: 'Gana un torneo al mejor de 3 completo frente al rival Agresivo.',
    goalEn: 'Win a full Best-of-3 match against the Aggressive rival.',
    recommendedOpponent: 'aggressive',
    recommendedRound: 1,
  },
];

export function isMissionSatisfied(
  missionId: string,
  ctx: MissionEvalContext,
): boolean {
  if (ctx.simControlMode !== 'program') return false;

  switch (missionId) {
    case 'survive_edge':
      return !ctx.hardware.outOfRing && ctx.hardware.elapsedSeconds >= 12;
    case 'push_static_r1':
      return (
        ctx.tournament.roundNumber === 1 &&
        ctx.opponentMode === 'static' &&
        ctx.hardware.opponentOutOfRing &&
        ctx.hardware.elapsedSeconds <= 15
      );
    case 'win_round2_side':
      return (
        ctx.tournament.roundNumber === 2 &&
        ctx.opponentMode === 'patrol' &&
        ctx.hardware.opponentOutOfRing
      );
    case 'win_round3_back':
      return (
        ctx.tournament.roundNumber === 3 &&
        ctx.opponentMode === 'patrol' &&
        ctx.hardware.opponentOutOfRing
      );
    case 'champion_aggressive':
      return (
        ctx.opponentMode === 'aggressive' &&
        ctx.tournament.matchWinner === 'player'
      );
    default:
      return false;
  }
}

export function evaluateDojoMissions(
  alreadyCompleted: string[],
  ctx: MissionEvalContext,
): { completedIds: string[]; newlyCompleted: DojoMission[] } {
  const nextSet = new Set(alreadyCompleted);
  const newlyCompleted: DojoMission[] = [];

  for (const mission of DOJO_MISSIONS) {
    if (!nextSet.has(mission.id) && isMissionSatisfied(mission.id, ctx)) {
      nextSet.add(mission.id);
      newlyCompleted.push(mission);
    }
  }

  return {
    completedIds: Array.from(nextSet),
    newlyCompleted,
  };
}

export function loadCompletedMissions(): string[] {
  try {
    const raw = window.localStorage.getItem(DOJO_MISSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveCompletedMissions(ids: string[]): void {
  try {
    window.localStorage.setItem(DOJO_MISSIONS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage failures
  }
}
