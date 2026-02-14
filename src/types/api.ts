// ── Leaderboard ──

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  createdAt: string;
}

export interface LeaderboardSubmitRequest {
  name: string;
  score: number;
}

// ── Trash Talk ──

export type TrashTalkEventType = 'fail' | 'streak' | 'recovery' | 'queue' | 'threshold';

export interface TrashTalkGameState {
  score: number;
  stability: number;
  streak: number;
  alertsCount: number;
  difficulty: number;
  entropy: number;
  tier: number;
}

export interface TrashTalkRequest {
  eventType: TrashTalkEventType;
  state: TrashTalkGameState;
  extras?: Record<string, unknown>;
}

export interface TrashTalkResponse {
  message: string;
}
