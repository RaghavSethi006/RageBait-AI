import type { TrashTalkRequest, TrashTalkResponse } from '@/types/api';

const CLIENT_TIMEOUT_MS = 3000;

/**
 * Fetch an AI‑generated trash‑talk line from the server.
 * Returns the message string, or `null` if the call fails / times out,
 * so the caller can fall back to canned lines.
 */
export async function fetchAITrashTalk(req: TrashTalkRequest): Promise<string | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

    try {
        const res = await fetch('/api/trash-talk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req),
            signal: controller.signal,
        });

        clearTimeout(timeout);

        if (!res.ok) return null;

        const json: TrashTalkResponse = await res.json();
        return json.message || null;
    } catch {
        clearTimeout(timeout);
        return null;
    }
}
