import { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from '@/contexts/GameContext';
import { gameConfig } from '@/lib/gameConfig';
import { motion, AnimatePresence } from 'framer-motion';
import { useTextToSpeech } from '@/hooks/useTextToSpeech';
import { fetchAITrashTalk } from '@/lib/trashTalkAI';

const TRASH_TALK_LINES = [
  'NOTICE: Your performance has been flagged for review.',
  'MEMO: The system expected better. Much better.',
  'ALERT: Competence levels critically low. Please recalibrate.',
  'REMINDER: Other operators completed this task. First try.',
  'FYI: The AI considered helping you. Then it laughed.',
  'UPDATE: Your failure has been logged and forwarded to management.',
  'NOTE: This would be embarrassing if anyone was watching. They are.',
  'ADVISORY: Perhaps consider a career in something less demanding.',
];

const ACHIEVEMENT_TAUNTS = [
  'Achievement Unlocked: Keyboard Liability.',
  'Achievement Unlocked: Panic Typist.',
  'Achievement Unlocked: Alert Dodger (you missed it).',
  'Achievement Unlocked: Systems Intern.',
  'Achievement Unlocked: Stability Assassin.',
  'Achievement Unlocked: Negative Value Add.',
  'Achievement Unlocked: Procedure Enjoyer (incorrect procedure).',
];

const EXTRA_MEAN_LINES = [
  'Try again. Slower, somehow.',
  'You had one job. You failed it creatively.',
  'At this point, the alerts are just volunteering.',
  'The system is begging you to stop touching things.',
];

const LAUGH_BURSTS = [
  '🤣🤣🤣',
  '😂😂😂',
  'ROFL 🤣',
  'LMAO 😂',
  '💀😂',
  '🤣💀🤣',
];

const SPEED_MESSAGES = [
  'SAFETY VIOLATION: Excessive efficiency detected. Please slow down.',
  'WARNING: Operator speed exceeds approved parameters. Compliance required.',
  'ALERT: Unauthorized productivity spike detected. Throttle immediately.',
];

const ACKNOWLEDGE_BUTTONS = [
  'I ACKNOWLEDGE MY FAILURE',
  'I UNDERSTAND',
  'I WILL DO BETTER',
  'ACKNOWLEDGED',
  'YES, I AM AWARE',
  'I ACCEPT RESPONSIBILITY',
];

function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

function withLaugh(message: string): string {
  return `${message} ${pick(LAUGH_BURSTS)}`;
}

function buildCannedTrashTalk(): string {
  const base = Math.random() < 0.5 ? pick(TRASH_TALK_LINES) : pick(ACHIEVEMENT_TAUNTS);
  const extra = Math.random() < 0.25 ? `\n${pick(EXTRA_MEAN_LINES)}` : '';
  return withLaugh(`${base}${extra}`);
}

interface PopupData { type: 'trashTalk' | 'speed'; message: string; button: string; openedAt: number; }

export function PopupsManager() {
  const { state } = useGame();
  const { speakNow } = useTextToSpeech();
  const [popup, setPopup] = useState<PopupData | null>(null);
  const lastTrashRef = useRef(0);
  const lastSpeedRef = useRef(0);
  const prevFailed = useRef(state.failedTasks);
  const prevCompleted = useRef(state.completedTasks);
  const lastSpokenPopupRef = useRef<number | null>(null);

  const dismiss = useCallback(() => setPopup(null), []);

  // Voice readout: speak exactly once per popup open
  useEffect(() => {
    if (!popup) return;
    if (state.muted) return;
    if (lastSpokenPopupRef.current === popup.openedAt) return;
    lastSpokenPopupRef.current = popup.openedAt;
    speakNow(popup.message);
  }, [popup, speakNow, state.muted]);

  // Reset refs on new run
  useEffect(() => {
    if (state.status === 'playing' && state.completedTasks === 0) {
      prevFailed.current = 0;
      prevCompleted.current = 0;
      lastTrashRef.current = 0;
      lastSpeedRef.current = 0;
      lastSpokenPopupRef.current = null;
    }
  }, [state.status, state.completedTasks]);

  // Build trash talk message — try AI first, fall back to canned
  const buildTrashTalkMessage = useCallback(async (): Promise<string> => {
    const aiMsg = await fetchAITrashTalk({
      eventType: 'fail',
      state: {
        score: state.score,
        stability: state.stability,
        streak: state.streak,
        alertsCount: state.alerts.length,
        difficulty: state.difficulty,
        entropy: state.entropy,
        tier: state.tier,
      },
    });
    return aiMsg || buildCannedTrashTalk();
  }, [state.score, state.stability, state.streak, state.alerts.length, state.difficulty, state.entropy, state.tier]);

  // Trash-talk popup: stability >= 70 AND fail
  useEffect(() => {
    if (state.status !== 'playing' || popup) return;
    const now = Date.now();
    if (now - state.runStartTime < gameConfig.popupGracePeriodMs) { prevFailed.current = state.failedTasks; return; }

    if (state.failedTasks > prevFailed.current &&
      state.stability >= gameConfig.trashTalkPopupMinStability &&
      now - lastTrashRef.current > gameConfig.trashTalkPopupCooldownMs) {
      lastTrashRef.current = now;
      const openedAt = now;
      // Start with canned immediately, upgrade with AI
      const canned = buildCannedTrashTalk();
      const btn = pick(ACKNOWLEDGE_BUTTONS);
      setPopup({ type: 'trashTalk', message: canned, button: btn, openedAt });

      // Try AI upgrade
      buildTrashTalkMessage().then((msg) => {
        setPopup((current) => {
          if (current && current.openedAt === openedAt) {
            return { ...current, message: msg };
          }
          return current;
        });
      });
    }
    prevFailed.current = state.failedTasks;
  }, [state.failedTasks, state.status, state.stability, state.runStartTime, popup, buildTrashTalkMessage]);

  // Speed popup
  useEffect(() => {
    if (state.status !== 'playing' || popup) return;
    const now = Date.now();
    if (now - state.runStartTime < gameConfig.popupGracePeriodMs) { prevCompleted.current = state.completedTasks; return; }

    if (state.completedTasks > prevCompleted.current && state.completionTimestamps.length >= gameConfig.speedBurstCount) {
      if (now - lastSpeedRef.current > gameConfig.speedPopupCooldownMs) {
        const recent = state.completionTimestamps.slice(-gameConfig.speedBurstCount);
        const burst = recent[recent.length - 1] - recent[0] < gameConfig.speedBurstWindowMs;

        let avgFast = false;
        if (state.completionTimestamps.length >= gameConfig.avgSpeedCount) {
          const last = state.completionTimestamps.slice(-gameConfig.avgSpeedCount);
          const gaps = last.slice(1).map((t, i) => t - last[i]);
          avgFast = gaps.reduce((a, b) => a + b, 0) / gaps.length < gameConfig.avgSpeedThresholdMs;
        }

        if (burst || avgFast) {
          lastSpeedRef.current = now;
          setPopup({ type: 'speed', message: pick(SPEED_MESSAGES), button: 'I WILL COMPLY', openedAt: now });
        }
      }
    }
    prevCompleted.current = state.completedTasks;
  }, [state.completedTasks, state.status, state.completionTimestamps, state.runStartTime, popup]);

  return (
    <AnimatePresence>
      {popup && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className={`max-w-md w-full mx-4 p-8 border-2 bg-card/95 backdrop-blur-sm text-center ${popup.type === 'speed' ? 'border-warning glow-yellow' : 'border-destructive glow-red'
              }`}
          >
            <div className="font-mono text-xs text-muted-foreground mb-4">
              {popup.type === 'speed' ? '[ COMPLIANCE DIVISION ]' : '[ PERFORMANCE REVIEW ]'}
            </div>
            <p className="font-mono text-foreground text-sm leading-relaxed mb-8 whitespace-pre-line">{popup.message}</p>
            <button
              onClick={dismiss}
              className={`px-6 py-3 border-2 font-mono text-sm tracking-wider transition-all duration-300 ${popup.type === 'speed'
                  ? 'border-warning text-warning hover:bg-warning hover:text-warning-foreground'
                  : 'border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground'
                }`}
            >
              {popup.button}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
