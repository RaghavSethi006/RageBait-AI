import type { VercelRequest, VercelResponse } from '@vercel/node';
import { validateTrashTalkInput } from './_lib/validation.js';
import { checkRateLimit } from './_lib/rateLimit.js';

const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_TIMEOUT_MS = 2500;

const SYSTEM_PROMPT = `You are a sarcastic "system operator" AI in a cyber‑ops themed game called RageBait-AI.
Your voice is terse, punchy, operator‑speak — like a cynical mission control.

Rules:
- Respond with EXACTLY 1–2 short sentences. No more.
- PG‑13 only. No slurs, no harassment, no sexual content.
- Reference the player's actual stats when relevant (stability %, streak count, score, queue size, tier, entropy).
- Match the event type: roast on 'fail', begrudging praise on 'streak', sarcastic hope on 'recovery', urgency on 'queue', dramatic warning on 'threshold'.
- Never mention that you are an AI, a language model, or that you were prompted.
- Use the cyber‑ops / operator tone: short, clipped, slightly mean but entertaining.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') return res.status(204).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

    try {
        // Rate limit
        const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || 'unknown';
        const rl = checkRateLimit(ip);
        if (!rl.allowed) {
            return res.status(429).json({ message: '' });
        }

        // Validate
        const result = validateTrashTalkInput(req.body);
        if (!result.valid) {
            return res.status(400).json({ error: result.error });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            console.warn('[trash-talk] GEMINI_API_KEY not set, returning empty fallback.');
            return res.status(200).json({ message: '' });
        }

        const { eventType, state } = result.data;

        const userPrompt = `Event: ${eventType}
Score: ${state.score} | Stability: ${state.stability}% | Streak: ${state.streak} | Queue: ${state.alertsCount} alerts | Difficulty: ${state.difficulty} | Entropy: ${state.entropy} | Tier: ${state.tier}

Generate one trash‑talk line for this moment.`;

        // Call Gemini with timeout
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

        try {
            const geminiRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller.signal,
                    body: JSON.stringify({
                        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
                        contents: [{ parts: [{ text: userPrompt }] }],
                        generationConfig: {
                            maxOutputTokens: 80,
                            temperature: 1.0,
                        },
                    }),
                },
            );

            clearTimeout(timeout);

            if (!geminiRes.ok) {
                console.error('[trash-talk] Gemini error:', geminiRes.status, await geminiRes.text().catch(() => ''));
                return res.status(200).json({ message: '' });
            }

            const json = await geminiRes.json();
            const text: string =
                json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';

            return res.status(200).json({ message: text });
        } catch (fetchErr: unknown) {
            clearTimeout(timeout);
            if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
                console.warn('[trash-talk] Gemini timed out, returning fallback.');
            } else {
                console.error('[trash-talk] Gemini fetch error:', fetchErr);
            }
            return res.status(200).json({ message: '' });
        }
    } catch (err) {
        console.error('[trash-talk]', err);
        return res.status(200).json({ message: '' });
    }
}
