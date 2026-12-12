'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActivePhase, PracticePreferences } from '@/src/types/vaasi';
import { getEffectiveRoundRatio } from '@/src/types/vaasi';
import { audioEngine } from '@/src/utils/audioEngine';

interface UseBreathingTimerOptions {
  preferences: PracticePreferences;
  enabled: boolean;
  onSessionComplete: (totalDurationMs: number) => void;
  onNotice?: (message: string) => void;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

export type ProgressListener = (progress: number, phase: ActivePhase) => void;
export type SecondsListener = (secondsLeft: number) => void;

const PREP_COUNTS = 3;

export function useBreathingTimer({
  preferences,
  enabled,
  onSessionComplete,
  onNotice,
}: UseBreathingTimerOptions) {
  const initialFirstCount = useMemo(
    () =>
      getEffectiveRoundRatio(
        preferences.ratio,
        1,
        preferences.rounds,
        preferences.warmUpLadder,
      ).ratio.inhale,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [phase, setPhase] = useState<ActivePhase>('inhale');
  const [round, setRound] = useState(1);

  const isRunningRef = useRef(isRunning);
  isRunningRef.current = isRunning;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;

  // High-frequency animation progress & per-second countdown kept outside React state
  // so active breathing incurs zero per-second App tree re-renders.
  const progressRef = useRef(0);
  const progressListenersRef = useRef(new Set<ProgressListener>());
  const secondsLeftRef = useRef(initialFirstCount);
  const secondsListenersRef = useRef(new Set<SecondsListener>());

  const notifyProgress = useCallback((progress: number, currentPhase: ActivePhase) => {
    progressRef.current = progress;
    const listeners = progressListenersRef.current;
    if (listeners.size === 0) return;
    listeners.forEach((listener) => listener(progress, currentPhase));
  }, []);

  const getProgress = useCallback(() => progressRef.current, []);

  const subscribeProgress = useCallback((listener: ProgressListener) => {
    const listeners = progressListenersRef.current;
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const notifySecondsLeft = useCallback((value: number) => {
    if (secondsLeftRef.current === value) return;
    secondsLeftRef.current = value;
    const listeners = secondsListenersRef.current;
    if (listeners.size === 0) return;
    listeners.forEach((listener) => listener(value));
  }, []);

  const getSecondsLeft = useCallback(() => secondsLeftRef.current, []);

  const subscribeSeconds = useCallback((listener: SecondsListener) => {
    const listeners = secondsListenersRef.current;
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // Keep latest preferences & callbacks in refs so mid-session toggles
  // never restart the interval or skew beat cadence.
  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;

  const onCompleteRef = useRef(onSessionComplete);
  onCompleteRef.current = onSessionComplete;

  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;

  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const timerStateRef = useRef({
    phase: 'inhale' as ActivePhase,
    round: 1,
    countsLeft: initialFirstCount,
    phaseTotalCounts: initialFirstCount,
    lastBeatAt: 0,
    accumulatedActiveMs: 0,
    lastTickNow: 0,
  });

  const triggerPhaseSensory = useCallback((nextPhase: ActivePhase, nextRound: number) => {
    const prefs = prefsRef.current;

    // Guarantee every single second/beat (including beat 1 of a phase) has woodblock sound
    if (prefs.sensory.tick) {
      audioEngine.playWoodblock(nextPhase);
    }

    if (nextPhase !== 'prep') {
      if (prefs.sensory.chime) {
        audioEngine.playChime('phase');
      }
      if (prefs.sensory.voice) {
        audioEngine.speakPhaseCue(
          nextPhase,
          prefs.nostrilMode,
          nextRound,
          prefs.voiceLanguage,
        );
      }
    } else if (prefs.sensory.voice) {
      audioEngine.speakPhaseCue('prep', prefs.nostrilMode, 1, prefs.voiceLanguage);
    }

    if (prefs.sensory.vibrate) {
      audioEngine.triggerHaptic(nextPhase === 'prep' ? 16 : 28);
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (lock) {
      void lock.release().catch(() => {});
    }
  }, []);

  const requestWakeLock = useCallback(() => {
    if (typeof navigator === 'undefined' || typeof document === 'undefined') return;
    if (document.visibilityState !== 'visible') return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;
    void nav.wakeLock
      .request('screen')
      .then((sentinel) => {
        wakeLockRef.current = sentinel;
        sentinel.addEventListener?.('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
        });
      })
      .catch(() => {});
  }, []);

  const pause = useCallback(
    (reason?: string) => {
      setIsRunning((wasRunning) => {
        if (wasRunning && reason) {
          onNoticeRef.current?.(reason);
        }
        return false;
      });
      audioEngine.cancelSpeech();
      releaseWakeLock();
    },
    [releaseWakeLock],
  );

  const reset = useCallback(
    (customPrefs?: PracticePreferences) => {
      const activePrefs = customPrefs ?? prefsRef.current;
      const firstRatio = getEffectiveRoundRatio(
        activePrefs.ratio,
        1,
        activePrefs.rounds,
        activePrefs.warmUpLadder,
      ).ratio;

      setIsRunning(false);
      setHasStarted(false);
      setPhase('inhale');
      setRound(1);
      notifySecondsLeft(firstRatio.inhale);
      notifyProgress(0, 'inhale');

      timerStateRef.current = {
        phase: 'inhale',
        round: 1,
        countsLeft: firstRatio.inhale,
        phaseTotalCounts: firstRatio.inhale,
        lastBeatAt: 0,
        accumulatedActiveMs: 0,
        lastTickNow: 0,
      };

      audioEngine.stopSoundscape();
      audioEngine.cancelSpeech();
      releaseWakeLock();
    },
    [notifyProgress, notifySecondsLeft, releaseWakeLock],
  );

  const startOrToggle = useCallback(() => {
    audioEngine.unlock();

    if (isRunningRef.current) {
      pause();
      return;
    }

    if (!hasStartedRef.current) {
      const prefs = prefsRef.current;
      const firstRatio = getEffectiveRoundRatio(
        prefs.ratio,
        1,
        prefs.rounds,
        prefs.warmUpLadder,
      ).ratio;

      const startPhase: ActivePhase = prefs.prepCountdown ? 'prep' : 'inhale';
      const startCounts = prefs.prepCountdown ? PREP_COUNTS : firstRatio.inhale;
      const now = performance.now();

      timerStateRef.current = {
        phase: startPhase,
        round: 1,
        countsLeft: startCounts,
        phaseTotalCounts: startCounts,
        lastBeatAt: now,
        accumulatedActiveMs: 0,
        lastTickNow: now,
      };

      setPhase(startPhase);
      setRound(1);
      notifySecondsLeft(startCounts);
      notifyProgress(0, startPhase);
      setHasStarted(true);
      triggerPhaseSensory(startPhase, 1);
    }

    requestWakeLock();
    setIsRunning(true);
  }, [notifyProgress, notifySecondsLeft, pause, requestWakeLock, triggerPhaseSensory]);

  // Keep idle countdown aligned when preferences hydrate from localStorage or change while idle
  useEffect(() => {
    if (hasStarted || isRunning) return;
    const firstRatio = getEffectiveRoundRatio(
      preferences.ratio,
      1,
      preferences.rounds,
      preferences.warmUpLadder,
    ).ratio;
    notifySecondsLeft(firstRatio.inhale);
    timerStateRef.current.countsLeft = firstRatio.inhale;
    timerStateRef.current.phaseTotalCounts = firstRatio.inhale;
  }, [preferences.ratio, preferences.rounds, preferences.warmUpLadder, hasStarted, isRunning, notifySecondsLeft]);

  // Manage ambient soundscape lifecycle during active practice
  useEffect(() => {
    if (isRunning && enabled && preferences.soundscape !== 'none') {
      audioEngine.startSoundscape(preferences.soundscape);
      return () => {
        audioEngine.stopSoundscape();
      };
    }
    if (enabled) {
      audioEngine.stopSoundscape();
    }
    return undefined;
  }, [isRunning, preferences.soundscape, enabled]);

  // Auto-pause cleanly when tab goes into background; re-acquire wake lock if returning active
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      if (document.hidden && isRunning) {
        pause('Practice paused while tab was in background');
      } else if (!document.hidden && isRunning && !wakeLockRef.current) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isRunning, pause, requestWakeLock]);

  // Desktop keyboard shortcuts (Space: Start/Pause, R: Reset)
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space') {
        if (tag === 'button') return;
        e.preventDefault();
        startOrToggle();
      } else if (e.key.toLowerCase() === 'r' && hasStartedRef.current) {
        if (tag === 'button') return;
        e.preventDefault();
        reset();
        onNoticeRef.current?.('Practice reset');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, reset, startOrToggle]);

  // High-precision drift-compensated beat loop (rAF beat check + precision one-shot timeout, no 12.5Hz polling)
  useEffect(() => {
    if (!isRunning) return;

    const now = performance.now();
    timerStateRef.current.lastBeatAt = now;
    timerStateRef.current.lastTickNow = now;

    let rafId = 0;
    let beatTimeoutId: number | null = null;
    let active = true;

    const emitProgress = (currentNow: number) => {
      const state = timerStateRef.current;
      const prefs = prefsRef.current;
      const activeBeatMs =
        state.phase === 'prep' ? 1000 : Math.max(200, prefs.matraPace * 1000);
      const elapsedInPhaseMs =
        (state.phaseTotalCounts - state.countsLeft) * activeBeatMs +
        Math.max(0, currentNow - state.lastBeatAt);
      const totalPhaseMs = state.phaseTotalCounts * activeBeatMs;
      const progress =
        totalPhaseMs > 0 ? Math.min(1, Math.max(0, elapsedInPhaseMs / totalPhaseMs)) : 0;
      notifyProgress(progress, state.phase);
    };

    const processBeats = (currentNow: number): boolean => {
      const state = timerStateRef.current;
      const prefs = prefsRef.current;
      // 3-2-1 prep always ticks cleanly at 1.0s; active breathing follows Matra pace
      const beatMs =
        state.phase === 'prep' ? 1000 : Math.max(200, prefs.matraPace * 1000);

      const deltaMs = Math.min(currentNow - state.lastTickNow, beatMs * 2);
      if (state.phase !== 'prep') {
        state.accumulatedActiveMs += Math.max(0, deltaMs);
      }
      state.lastTickNow = currentNow;

      if (currentNow - state.lastBeatAt > beatMs * 3) {
        state.lastBeatAt = currentNow - beatMs;
      }

      let beatChanged = false;

      while (currentNow - state.lastBeatAt >= beatMs) {
        beatChanged = true;
        state.lastBeatAt += beatMs;
        state.countsLeft -= 1;

        if (state.countsLeft > 0) {
          if (prefs.sensory.tick) {
            audioEngine.playWoodblock(state.phase);
          }
          if (prefs.sensory.vibrate) {
            audioEngine.triggerHaptic(12);
          }

          if (
            state.phase === 'hold' &&
            prefs.holdEndingChime &&
            state.countsLeft === 5 &&
            state.phaseTotalCounts > 5
          ) {
            if (prefs.sensory.chime) {
              audioEngine.playChime('holdWarning');
            }
            if (prefs.sensory.vibrate) {
              audioEngine.triggerHaptic([30, 60, 30]);
            }
          }
        } else {
          let nextPhase: ActivePhase = 'inhale';
          let nextRound = state.round;

          if (state.phase === 'prep') {
            nextPhase = 'inhale';
            nextRound = 1;
          } else if (state.phase === 'inhale') {
            nextPhase = 'hold';
          } else if (state.phase === 'hold') {
            nextPhase = 'exhale';
          } else {
            if (state.round >= prefs.rounds) {
              active = false;
              window.cancelAnimationFrame(rafId);
              if (beatTimeoutId !== null) {
                window.clearTimeout(beatTimeoutId);
                beatTimeoutId = null;
              }
              setIsRunning(false);
              setHasStarted(false);
              notifyProgress(0, 'inhale');
              audioEngine.stopSoundscape();
              audioEngine.cancelSpeech();
              releaseWakeLock();
              if (prefs.sensory.chime) {
                audioEngine.playChime('complete');
              }
              if (prefs.sensory.vibrate) {
                audioEngine.triggerHaptic([45, 90, 65]);
              }
              onCompleteRef.current(state.accumulatedActiveMs);
              return false;
            }
            nextPhase = 'inhale';
            nextRound = state.round + 1;
          }

          const nextRatio = getEffectiveRoundRatio(
            prefs.ratio,
            nextRound,
            prefs.rounds,
            prefs.warmUpLadder,
          ).ratio;

          const nextCounts = nextRatio[nextPhase];
          state.phase = nextPhase;
          state.round = nextRound;
          state.countsLeft = nextCounts;
          state.phaseTotalCounts = nextCounts;

          setPhase(nextPhase);
          setRound(nextRound);
          triggerPhaseSensory(nextPhase, nextRound);
        }
      }

      if (beatChanged) {
        notifySecondsLeft(state.countsLeft);
      }
      return true;
    };

    const scheduleNextBeat = () => {
      if (!active) return;
      if (beatTimeoutId !== null) {
        window.clearTimeout(beatTimeoutId);
      }
      const state = timerStateRef.current;
      const prefs = prefsRef.current;
      const beatMs =
        state.phase === 'prep' ? 1000 : Math.max(200, prefs.matraPace * 1000);
      const remaining = beatMs - (performance.now() - state.lastBeatAt);
      beatTimeoutId = window.setTimeout(() => {
        if (!active) return;
        const tickNow = performance.now();
        if (processBeats(tickNow)) {
          emitProgress(tickNow);
          scheduleNextBeat();
        }
      }, Math.max(4, remaining));
    };

    const tickAnimation = (frameNow: number) => {
      if (!active) return;
      const state = timerStateRef.current;
      const prefs = prefsRef.current;
      const beatMs =
        state.phase === 'prep' ? 1000 : Math.max(200, prefs.matraPace * 1000);
      if (frameNow - state.lastBeatAt >= beatMs) {
        if (!processBeats(frameNow)) return;
        scheduleNextBeat();
      }
      emitProgress(frameNow);
      rafId = window.requestAnimationFrame(tickAnimation);
    };

    scheduleNextBeat();
    rafId = window.requestAnimationFrame(tickAnimation);

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      if (beatTimeoutId !== null) {
        window.clearTimeout(beatTimeoutId);
      }
    };
  }, [isRunning, notifyProgress, notifySecondsLeft, releaseWakeLock, triggerPhaseSensory]);

  useEffect(() => {
    return () => {
      audioEngine.stopSoundscape();
      audioEngine.cancelSpeech();
      audioEngine.suspend();
      releaseWakeLock();
    };
  }, [releaseWakeLock]);

  const effectiveRoundInfo = useMemo(
    () =>
      getEffectiveRoundRatio(
        preferences.ratio,
        round,
        preferences.rounds,
        preferences.warmUpLadder,
      ),
    [preferences.ratio, round, preferences.rounds, preferences.warmUpLadder],
  );

  return useMemo(
    () => ({
      isRunning,
      hasStarted,
      phase,
      round,
      effectiveRoundInfo,
      getProgress,
      subscribeProgress,
      getSecondsLeft,
      subscribeSeconds,
      startOrToggle,
      pause,
      reset,
    }),
    [
      isRunning,
      hasStarted,
      phase,
      round,
      effectiveRoundInfo,
      getProgress,
      subscribeProgress,
      getSecondsLeft,
      subscribeSeconds,
      startOrToggle,
      pause,
      reset,
    ],
  );
}
