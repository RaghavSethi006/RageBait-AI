import type { VercelRequest, VercelResponse } from '@vercel/node';
import { validateLeaderboardInput } from './_lib/validation.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import { getDb } from './_lib/firebase.js';
import { FieldValue } from 'firebase-admin/firestore';

const COLLECTION = 'leaderboardEntries';

export default async function handler(req: VercelRequest, res: VercelResponse) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') return res.status(204).end();

    try {
        if (req.method === 'POST') return await handlePost(req, res);
        if (req.method === 'GET') return await handleGet(req, res);
        return res.status(405).json({ error: 'Method not allowed.' });
    } catch (err) {
        console.error('[leaderboard]', err);
        return res.status(500).json({ error: 'Internal server error.' });
    }
}

async function handlePost(req: VercelRequest, res: VercelResponse) {
    // Rate limit
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || 'unknown';
    const rl = checkRateLimit(ip);
    if (!rl.allowed) {
        return res.status(429).json({ error: 'Too many requests.', retryAfter: rl.retryAfter });
    }

    // Validate
    const result = validateLeaderboardInput(req.body);
    if (!result.valid) {
        return res.status(400).json({ error: result.error });
    }

    const { name, score } = result.data;
    const db = getDb();

    const docRef = await db.collection(COLLECTION).add({
        name,
        score,
        createdAt: FieldValue.serverTimestamp(),
        gameVersion: '1.0.0',
    });

    const doc = await docRef.get();
    const data = doc.data()!;

    return res.status(201).json({
        id: doc.id,
        name: data.name,
        score: data.score,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
    });
}

async function handleGet(req: VercelRequest, res: VercelResponse) {
    const limitParam = parseInt(req.query.limit as string, 10);
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 20;

    const db = getDb();
    const snapshot = await db
        .collection(COLLECTION)
        .orderBy('score', 'desc')
        // .orderBy('createdAt', 'desc')
        .limit(limit)
        .get();

    const entries = snapshot.docs.map((doc) => {
        const d = doc.data();
        return {
            id: doc.id,
            name: d.name,
            score: d.score,
            createdAt: d.createdAt?.toDate?.()?.toISOString?.() ?? '',
        };
    });

    // Cache for 30s on Vercel CDN
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
    return res.status(200).json(entries);
}
