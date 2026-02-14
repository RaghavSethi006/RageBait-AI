import { describe, it, expect } from 'vitest';
import { validateLeaderboardInput, validateTrashTalkInput } from '../../api/_lib/validation';

// ── Leaderboard ──

describe('validateLeaderboardInput', () => {
    it('accepts valid input', () => {
        const r = validateLeaderboardInput({ name: 'Alice', score: 1500 });
        expect(r.valid).toBe(true);
        if (r.valid) {
            expect(r.data.name).toBe('Alice');
            expect(r.data.score).toBe(1500);
        }
    });

    it('trims whitespace from name', () => {
        const r = validateLeaderboardInput({ name: '  Bob  ', score: 100 });
        expect(r.valid).toBe(true);
        if (r.valid) expect(r.data.name).toBe('Bob');
    });

    it('rejects empty name', () => {
        const r = validateLeaderboardInput({ name: '', score: 100 });
        expect(r.valid).toBe(false);
    });

    it('rejects name that is only whitespace', () => {
        const r = validateLeaderboardInput({ name: '   ', score: 100 });
        expect(r.valid).toBe(false);
    });

    it('rejects name exceeding 20 chars', () => {
        const r = validateLeaderboardInput({ name: 'A'.repeat(21), score: 100 });
        expect(r.valid).toBe(false);
    });

    it('rejects name with special characters', () => {
        const r = validateLeaderboardInput({ name: 'Al!ce<script>', score: 100 });
        expect(r.valid).toBe(false);
    });

    it('allows hyphens and underscores in name', () => {
        const r = validateLeaderboardInput({ name: 'X-Wing_42', score: 1 });
        expect(r.valid).toBe(true);
    });

    it('rejects non-integer score', () => {
        const r = validateLeaderboardInput({ name: 'Alice', score: 3.14 });
        expect(r.valid).toBe(false);
    });

    it('rejects negative score', () => {
        const r = validateLeaderboardInput({ name: 'Alice', score: -1 });
        expect(r.valid).toBe(false);
    });

    it('rejects score above max', () => {
        const r = validateLeaderboardInput({ name: 'Alice', score: 1_000_000 });
        expect(r.valid).toBe(false);
    });

    it('rejects non-object body', () => {
        expect(validateLeaderboardInput(null).valid).toBe(false);
        expect(validateLeaderboardInput('string').valid).toBe(false);
        expect(validateLeaderboardInput(undefined).valid).toBe(false);
    });

    it('rejects missing name', () => {
        const r = validateLeaderboardInput({ score: 100 });
        expect(r.valid).toBe(false);
    });

    it('rejects NaN score', () => {
        const r = validateLeaderboardInput({ name: 'Alice', score: NaN });
        expect(r.valid).toBe(false);
    });

    it('rejects Infinity score', () => {
        const r = validateLeaderboardInput({ name: 'Alice', score: Infinity });
        expect(r.valid).toBe(false);
    });
});

// ── Trash Talk ──

describe('validateTrashTalkInput', () => {
    const validState = {
        score: 500,
        stability: 75,
        streak: 3,
        alertsCount: 2,
        difficulty: 4,
        entropy: 20,
        tier: 1,
    };

    it('accepts valid input', () => {
        const r = validateTrashTalkInput({ eventType: 'fail', state: validState });
        expect(r.valid).toBe(true);
        if (r.valid) {
            expect(r.data.eventType).toBe('fail');
            expect(r.data.state.score).toBe(500);
        }
    });

    it('accepts all valid event types', () => {
        for (const et of ['fail', 'streak', 'recovery', 'queue', 'threshold']) {
            expect(validateTrashTalkInput({ eventType: et, state: validState }).valid).toBe(true);
        }
    });

    it('rejects invalid event type', () => {
        const r = validateTrashTalkInput({ eventType: 'invalid', state: validState });
        expect(r.valid).toBe(false);
    });

    it('clamps out-of-range state values', () => {
        const r = validateTrashTalkInput({
            eventType: 'fail',
            state: { score: -100, stability: 200, streak: -5, alertsCount: 999, difficulty: 99, entropy: -1, tier: -1 },
        });
        expect(r.valid).toBe(true);
        if (r.valid) {
            expect(r.data.state.score).toBe(0);
            expect(r.data.state.stability).toBe(100);
            expect(r.data.state.streak).toBe(0);
            expect(r.data.state.alertsCount).toBe(100);
            expect(r.data.state.difficulty).toBe(10);
            expect(r.data.state.entropy).toBe(0);
            expect(r.data.state.tier).toBe(0);
        }
    });

    it('uses fallback for non-numeric state values', () => {
        const r = validateTrashTalkInput({
            eventType: 'streak',
            state: { score: 'bad', stability: null, streak: undefined, alertsCount: {}, difficulty: [], entropy: true, tier: NaN },
        });
        expect(r.valid).toBe(true);
        if (r.valid) {
            expect(r.data.state.score).toBe(0);
            expect(r.data.state.stability).toBe(50);
            expect(r.data.state.streak).toBe(0);
        }
    });

    it('rejects missing state', () => {
        const r = validateTrashTalkInput({ eventType: 'fail' });
        expect(r.valid).toBe(false);
    });

    it('rejects non-object body', () => {
        expect(validateTrashTalkInput(null).valid).toBe(false);
        expect(validateTrashTalkInput(42).valid).toBe(false);
    });

    it('passes through extras object', () => {
        const r = validateTrashTalkInput({ eventType: 'fail', state: validState, extras: { foo: 'bar' } });
        expect(r.valid).toBe(true);
        if (r.valid) expect(r.data.extras).toEqual({ foo: 'bar' });
    });

    it('ignores non-object extras', () => {
        const r = validateTrashTalkInput({ eventType: 'fail', state: validState, extras: 'not-object' });
        expect(r.valid).toBe(true);
        if (r.valid) expect(r.data.extras).toBeUndefined();
    });
});
