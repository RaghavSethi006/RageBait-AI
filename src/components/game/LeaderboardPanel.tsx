import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { LeaderboardEntry } from '@/types/api';

interface LeaderboardPanelProps {
    /** Bump this counter to force a refresh after submitting a new score. */
    refreshKey?: number;
}

export function LeaderboardPanel({ refreshKey = 0 }: LeaderboardPanelProps) {
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchLeaderboard = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/leaderboard?limit=20');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data: LeaderboardEntry[] = await res.json();
            setEntries(data);
        } catch (err) {
            setError('Failed to load leaderboard.');
            console.error('[LeaderboardPanel]', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchLeaderboard();
    }, [fetchLeaderboard, refreshKey]);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="w-full mt-6"
        >
            <div className="flex items-center justify-between mb-3">
                <h2 className="font-mono text-xs text-muted-foreground tracking-widest">
                    [ TOP OPERATORS ]
                </h2>
                <button
                    onClick={fetchLeaderboard}
                    className="font-mono text-[10px] text-muted-foreground hover:text-primary transition-colors"
                >
                    REFRESH
                </button>
            </div>

            <div className="border border-border bg-card/50 max-h-72 overflow-y-auto">
                {loading && (
                    <div className="p-4 text-center font-mono text-xs text-muted-foreground animate-pulse">
                        LOADING RECORDS...
                    </div>
                )}

                {error && (
                    <div className="p-4 text-center font-mono text-xs text-destructive">
                        {error}
                    </div>
                )}

                {!loading && !error && entries.length === 0 && (
                    <div className="p-4 text-center font-mono text-xs text-muted-foreground">
                        NO RECORDS FOUND. BE THE FIRST.
                    </div>
                )}

                <AnimatePresence>
                    {!loading && !error && entries.map((entry, i) => (
                        <motion.div
                            key={entry.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.03 }}
                            className={`flex items-center justify-between px-3 py-2 font-mono text-xs border-b border-border/50 last:border-b-0 ${i === 0 ? 'text-warning' : i <= 2 ? 'text-primary' : 'text-foreground'
                                }`}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <span className="text-muted-foreground w-5 text-right shrink-0">
                                    {i + 1}.
                                </span>
                                <span className="truncate">{entry.name}</span>
                            </div>
                            <span className="font-display text-sm tabular-nums shrink-0 ml-3">
                                {entry.score.toLocaleString()}
                            </span>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </motion.div>
    );
}
