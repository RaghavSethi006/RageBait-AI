/**
 * Pure validation helpers for API inputs.
 * No framework dependencies — testable under vitest.
 */

// ── Leaderboard ──

const NAME_MIN = 1;
const NAME_MAX = 20;
const NAME_PATTERN = /^[a-zA-Z0-9 _\-]+$/;
const SCORE_MIN = 0;
const SCORE_MAX = 999_999;

export interface LeaderboardInputResult {
    valid: true;
    data: { name: string; score: number };
}
export interface ValidationError {
    valid: false;
    error: string;
}

export function validateLeaderboardInput(
    body: unknown,
): LeaderboardInputResult | ValidationError {
    if (!body || typeof body !== 'object') {
        return { valid: false, error: 'Request body must be a JSON object.' };
    }

    const { name, score } = body as Record<string, unknown>;

    // Name
    if (typeof name !== 'string') {
        return { valid: false, error: 'name must be a string.' };
    }
    const trimmed = name.trim();
    if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) {
        return { valid: false, error: `name must be ${NAME_MIN}–${NAME_MAX} characters.` };
    }
    if (!NAME_PATTERN.test(trimmed)) {
        return { valid: false, error: 'name may only contain letters, numbers, spaces, hyphens, and underscores.' };
    }

    // Score
    if (typeof score !== 'number' || !Number.isFinite(score)) {
        return { valid: false, error: 'score must be a finite number.' };
    }
    if (!Number.isInteger(score)) {
        return { valid: false, error: 'score must be an integer.' };
    }
    if (score < SCORE_MIN || score > SCORE_MAX) {
        return { valid: false, error: `score must be between ${SCORE_MIN} and ${SCORE_MAX}.` };
    }

    return { valid: true, data: { name: trimmed, score } };
}

// ── Trash Talk ──

const VALID_EVENT_TYPES = ['fail', 'streak', 'recovery', 'queue', 'threshold'] as const;

export type TrashTalkEventType = (typeof VALID_EVENT_TYPES)[number];

export interface TrashTalkInputResult {
    valid: true;
    data: {
        eventType: TrashTalkEventType;
        state: {
            score: number;
            stability: number;
            streak: number;
            alertsCount: number;
            difficulty: number;
            entropy: number;
            tier: number;
        };
        extras?: Record<string, unknown>;
    };
}

function clamp(val: unknown, min: number, max: number, fallback: number): number {
    if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
    return Math.max(min, Math.min(max, val));
}

export function validateTrashTalkInput(
    body: unknown,
): TrashTalkInputResult | ValidationError {
    if (!body || typeof body !== 'object') {
        return { valid: false, error: 'Request body must be a JSON object.' };
    }

    const { eventType, state, extras } = body as Record<string, unknown>;

    if (typeof eventType !== 'string' || !(VALID_EVENT_TYPES as readonly string[]).includes(eventType)) {
        return { valid: false, error: `eventType must be one of: ${VALID_EVENT_TYPES.join(', ')}.` };
    }

    if (!state || typeof state !== 'object') {
        return { valid: false, error: 'state must be an object.' };
    }

    const s = state as Record<string, unknown>;

    const clamped = {
        score: clamp(s.score, 0, 999_999, 0),
        stability: clamp(s.stability, 0, 100, 50),
        streak: clamp(s.streak, 0, 1000, 0),
        alertsCount: clamp(s.alertsCount, 0, 100, 0),
        difficulty: clamp(s.difficulty, 1, 10, 1),
        entropy: clamp(s.entropy, 0, 1000, 0),
        tier: clamp(s.tier, 0, 100, 0),
    };

    return {
        valid: true,
        data: {
            eventType: eventType as TrashTalkEventType,
            state: clamped,
            extras: extras && typeof extras === 'object' ? (extras as Record<string, unknown>) : undefined,
        },
    };
}
