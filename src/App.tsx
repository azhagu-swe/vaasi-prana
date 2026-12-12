'use client';

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Vibrate,
  Volume2,
} from 'lucide-react';
import { BreathingVisualizer } from '@/src/components/BreathingVisualizer';
import { ThemeSwitcher } from '@/src/components/ThemeSwitcher';
import { Toast } from '@/src/components/Toast';
import { useBreathingTimer } from '@/src/hooks/useBreathingTimer';
import type {
  ActivePhase,
  ComfortLevel,
  CompletedSessionSummary,
  MandalamDayRecord,
  NostrilMode,
  PracticeHistoryEntry,
  PracticePreferences,
  SensorySettings,
  ThemeMode,
  VoiceLanguage,
} from '@/src/types/vaasi';
import {
  DEFAULT_PREFERENCES,
  estimateSessionSeconds,
  formatRatioLabel,
  NOSTRIL_MODE_BY_ID,
  NOSTRIL_MODE_OPTIONS,
  RATIO_PRESET_INDEX_BY_LABEL,
  RATIO_PRESETS,
  SOUNDSCAPE_BY_ID,
  THEME_BY_ID,
  VOICE_LANGUAGE_BY_ID,
  VOICE_LANGUAGE_OPTIONS,
} from '@/src/types/vaasi';
import { audioEngine } from '@/src/utils/audioEngine';
import {
  appendHistoryEntry,
  createEmptyMandalam,
  formatDuration,
  loadHistory,
  loadMandalam,
  loadPreferences,
  saveHistory,
  saveMandalam,
  savePreferences,
} from '@/src/utils/storage';

const loadCustomizeModal = () => import('@/src/components/CustomizeMatraModal');
const loadSessionComplete = () => import('@/src/components/SessionCompleteMandalam');

const CustomizeMatraModal = lazy(() =>
  loadCustomizeModal().then((mod) => ({ default: mod.CustomizeMatraModal })),
);
const SessionCompleteMandalam = lazy(() =>
  loadSessionComplete().then((mod) => ({ default: mod.SessionCompleteMandalam })),
);

type ActiveScreen = 'timer' | 'complete';
type OpenDropdown = 'voice' | 'nostril' | null;

const AMBIENT_CLASS_BY_PHASE: Readonly<Record<ActivePhase, string>> = {
  inhale: 'ambient-inhale',
  hold: 'ambient-hold',
  prep: 'ambient-prep',
  exhale: 'ambient-exhale',
};

export default function App() {
  const [preferences, setPreferences] = useState<PracticePreferences>(DEFAULT_PREFERENCES);
  const [mandalamDays, setMandalamDays] = useState<MandalamDayRecord[]>(() => createEmptyMandalam());
  const [history, setHistory] = useState<PracticeHistoryEntry[]>([]);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [screen, setScreen] = useState<ActiveScreen>('timer');
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [hasOpenedCustomize, setHasOpenedCustomize] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);
  const [completedSummary, setCompletedSummary] = useState<CompletedSessionSummary | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [zenRevealed, setZenRevealed] = useState(false);

  const dropdownAreaRef = useRef<HTMLDivElement | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const prefsHydratedRef = useRef(false);
  const mandalamHydratedRef = useRef(false);
  const historyHydratedRef = useRef(false);
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const mandalamDaysRef = useRef(mandalamDays);
  mandalamDaysRef.current = mandalamDays;
  const completedSummaryRef = useRef(completedSummary);
  completedSummaryRef.current = completedSummary;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Warm lazy chunks during browser idle time so opening Customize or Mandalam feels instant
  useEffect(() => {
    const prefetch = () => {
      void loadCustomizeModal();
      void loadSessionComplete();
    };
    const idleApi = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof idleApi.requestIdleCallback === 'function') {
      const id = idleApi.requestIdleCallback(prefetch, { timeout: 2000 });
      return () => idleApi.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(prefetch, 1200);
    return () => window.clearTimeout(id);
  }, []);

  // Hydrate persisted preferences, Mandalam progress, and history on client mount
  useEffect(() => {
    setPreferences(loadPreferences());
    setMandalamDays(loadMandalam());
    setHistory(loadHistory());
    setStorageLoaded(true);
  }, []);

  // Sync active theme onto <html data-theme="..."> and persist preferences on changes
  useEffect(() => {
    if (!storageLoaded) return;
    document.documentElement.setAttribute('data-theme', preferences.theme);
    if (!prefsHydratedRef.current) {
      prefsHydratedRef.current = true;
      return;
    }
    savePreferences(preferences);
  }, [preferences, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;
    if (!mandalamHydratedRef.current) {
      mandalamHydratedRef.current = true;
      return;
    }
    saveMandalam(mandalamDays);
  }, [mandalamDays, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;
    if (!historyHydratedRef.current) {
      historyHydratedRef.current = true;
      return;
    }
    saveHistory(history);
  }, [history, storageLoaded]);

  // Close inline dropdowns on outside click or Escape
  useEffect(() => {
    if (!openDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownAreaRef.current && !dropdownAreaRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openDropdown]);

  const handleSessionComplete = useCallback((totalDurationMs: number) => {
    const prefs = preferencesRef.current;
    const days = mandalamDaysRef.current;
    const durationSeconds = Math.max(1, Math.round(totalDurationMs / 1000));
    const ratioLabel = formatRatioLabel(prefs.ratio);

    let targetDay = 48;
    for (let i = 0; i < days.length; i += 1) {
      if (!days[i].completed) {
        targetDay = days[i].day;
        break;
      }
    }

    const completedAt = new Date().toISOString();
    const historyId = `session-${Date.now()}`;

    setMandalamDays((prev) =>
      prev.map((record) =>
        record.day === targetDay
          ? {
              ...record,
              completed: true,
              completedAt,
              rounds: prefs.rounds,
              durationSeconds,
              ratioLabel,
              comfort: 'balanced',
            }
          : record,
      ),
    );

    setHistory((prev) =>
      appendHistoryEntry(prev, {
        id: historyId,
        completedAt,
        rounds: prefs.rounds,
        durationSeconds,
        ratioLabel,
        nostrilMode: prefs.nostrilMode,
        comfort: 'balanced',
        dayNumber: targetDay,
      }),
    );

    setCompletedSummary({
      historyId,
      roundsCompleted: prefs.rounds,
      durationSeconds,
      ratioLabel,
      nostrilMode: prefs.nostrilMode,
      comfort: 'balanced',
      dayNumber: targetDay,
    });
    setZenRevealed(false);
    setScreen('complete');
  }, []);

  const timer = useBreathingTimer({
    preferences,
    enabled: screen === 'timer' && !isCustomizeOpen,
    onSessionComplete: handleSessionComplete,
    onNotice: showToast,
  });

  const { pause: pauseTimer, reset: resetTimer, isRunning: isTimerRunning } = timer;
  const isTimerRunningRef = useRef(isTimerRunning);
  isTimerRunningRef.current = isTimerRunning;

  // Reset Zen peek whenever timer pauses or stops
  useEffect(() => {
    if (!timer.isRunning) {
      setZenRevealed(false);
    }
  }, [timer.isRunning]);

  const completedDaysCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < mandalamDays.length; i += 1) {
      if (mandalamDays[i].completed) count += 1;
    }
    return count;
  }, [mandalamDays]);

  const estimatedTotalSeconds = useMemo(
    () =>
      estimateSessionSeconds(
        preferences.ratio,
        preferences.rounds,
        preferences.matraPace,
        preferences.warmUpLadder,
      ),
    [preferences.ratio, preferences.rounds, preferences.matraPace, preferences.warmUpLadder],
  );

  const roundIndices = useMemo(
    () =>
      preferences.rounds <= 12
        ? Array.from({ length: preferences.rounds }, (_, idx) => idx + 1)
        : null,
    [preferences.rounds],
  );

  const activeVoiceOption = VOICE_LANGUAGE_BY_ID[preferences.voiceLanguage];
  const activeNostrilOption = NOSTRIL_MODE_BY_ID[preferences.nostrilMode];
  const activeSoundscapeOption = SOUNDSCAPE_BY_ID[preferences.soundscape];

  const currentRatioLabel = formatRatioLabel(preferences.ratio);
  const isCustomRatio = !RATIO_PRESET_INDEX_BY_LABEL.has(currentRatioLabel);
  const isZenDimmed = timer.isRunning && preferences.zenMode && !zenRevealed;

  const handleOpenCustomize = useCallback(() => {
    setOpenDropdown(null);
    if (isTimerRunningRef.current) {
      pauseTimer('Practice paused while editing settings');
    }
    setHasOpenedCustomize(true);
    setIsCustomizeOpen(true);
  }, [pauseTimer]);

  const handleCloseCustomize = useCallback(() => {
    setIsCustomizeOpen(false);
  }, []);

  const handleSelectTheme = useCallback(
    (theme: ThemeMode) => {
      setPreferences((prev) => ({ ...prev, theme }));
      const label = THEME_BY_ID[theme]?.label ?? theme;
      showToast(`${label} theme active`);
    },
    [showToast],
  );

  const handleSelectRatioPreset = useCallback(
    (ratio: PracticePreferences['ratio']) => {
      const updated: PracticePreferences = { ...preferencesRef.current, ratio };
      setPreferences(updated);
      if (!isTimerRunningRef.current) {
        resetTimer(updated);
      }
    },
    [resetTimer],
  );

  const handleSelectVoiceLanguage = useCallback((voiceLanguage: VoiceLanguage) => {
    setPreferences((prev) => ({ ...prev, voiceLanguage }));
    setOpenDropdown(null);
  }, []);

  const handleSelectNostrilMode = useCallback((nostrilMode: NostrilMode) => {
    setPreferences((prev) => ({ ...prev, nostrilMode }));
    setOpenDropdown(null);
  }, []);

  const toggleSensory = useCallback((key: keyof SensorySettings) => {
    audioEngine.unlock();
    const nextValue = !preferencesRef.current.sensory[key];
    setPreferences((prev) => ({
      ...prev,
      sensory: {
        ...prev.sensory,
        [key]: nextValue,
      },
    }));

    if (nextValue && !isTimerRunningRef.current) {
      if (key === 'chime') audioEngine.playChime('phase');
      if (key === 'tick') audioEngine.playWoodblock('inhale');
      if (key === 'vibrate') audioEngine.triggerHaptic(22);
    }
  }, []);

  const handleSaveCustomizedSettings = useCallback(
    (updated: PracticePreferences) => {
      setPreferences(updated);
      resetTimer(updated);
      const soundLabel =
        updated.soundscape !== 'none'
          ? ` · ${SOUNDSCAPE_BY_ID[updated.soundscape]?.label ?? ''}`
          : '';
      showToast(
        `Saved · ${formatRatioLabel(updated.ratio)} · ${updated.matraPace.toFixed(1)}s${soundLabel}`,
      );
    },
    [showToast, resetTimer],
  );

  const handleSelectComfort = useCallback((comfort: ComfortLevel) => {
    const summary = completedSummaryRef.current;
    if (!summary) return;
    setCompletedSummary((prev) => (prev ? { ...prev, comfort } : null));
    setMandalamDays((prev) =>
      prev.map((record) =>
        record.day === summary.dayNumber ? { ...record, comfort } : record,
      ),
    );
    setHistory((prev) =>
      prev.map((entry) =>
        entry.id === summary.historyId ? { ...entry, comfort } : entry,
      ),
    );
  }, []);

  const handleToggleMandalamDay = useCallback((day: number) => {
    const prefs = preferencesRef.current;
    setMandalamDays((prev) =>
      prev.map((record) =>
        record.day === day
          ? {
              ...record,
              completed: !record.completed,
              completedAt: !record.completed ? new Date().toISOString() : undefined,
              rounds: !record.completed ? record.rounds ?? prefs.rounds : undefined,
              ratioLabel: !record.completed
                ? record.ratioLabel ?? formatRatioLabel(prefs.ratio)
                : undefined,
            }
          : record,
      ),
    );
  }, []);

  const handleResetMandalamCycle = useCallback(() => {
    setMandalamDays(createEmptyMandalam());
    showToast('Mandalam cycle reset to Day 0');
  }, [showToast]);

  const handleStepDownRatio = useCallback(() => {
    const prefs = preferencesRef.current;
    const label = formatRatioLabel(prefs.ratio);
    const currentIndex = RATIO_PRESET_INDEX_BY_LABEL.get(label) ?? -1;
    const nextRatio =
      currentIndex > 0
        ? RATIO_PRESETS[currentIndex - 1].ratio
        : {
            inhale: Math.max(3, prefs.ratio.inhale - 1),
            hold: Math.max(12, prefs.ratio.inhale * 4 - 4),
            exhale: Math.max(6, prefs.ratio.inhale * 2 - 2),
          };
    const updated = { ...prefs, ratio: nextRatio };
    setPreferences(updated);
    resetTimer(updated);
    setCompletedSummary(null);
    setScreen('timer');
    showToast(`Stepped down to ${formatRatioLabel(nextRatio)}`);
  }, [showToast, resetTimer]);

  const handleDoneComplete = useCallback(() => {
    setCompletedSummary(null);
    resetTimer();
    setScreen('timer');
  }, [resetTimer]);

  if (screen === 'complete') {
    return (
      <main className="min-h-screen w-full bg-deep-midnight text-on-surface">
        <Suspense fallback={<div className="min-h-screen w-full bg-deep-midnight" />}>
          <SessionCompleteMandalam
            summary={completedSummary}
            mandalamDays={mandalamDays}
            history={history}
            onSelectComfort={handleSelectComfort}
            onToggleDay={handleToggleMandalamDay}
            onResetCycle={handleResetMandalamCycle}
            onStepDownRatio={handleStepDownRatio}
            onDone={handleDoneComplete}
          />
        </Suspense>
        <Toast message={toastMessage} />
      </main>
    );
  }

  const ambientClass = AMBIENT_CLASS_BY_PHASE[timer.phase];
  const startButtonLabel = timer.isRunning
    ? 'PAUSE PRACTICE'
    : timer.hasStarted
      ? 'RESUME PRACTICE'
      : 'START PRACTICE';

  return (
    <div
      className={`min-h-screen w-full bg-deep-midnight text-on-surface transition-colors duration-500 ${ambientClass}`}
    >
      <main className="min-h-screen w-full max-w-md lg:max-w-5xl mx-auto flex flex-col justify-between px-5 lg:px-8 py-5 lg:py-8 gap-4 lg:gap-8">
        {/* Top Header */}
        <header
          className={`flex items-center justify-between gap-2 transition-opacity duration-300 ${
            isZenDimmed ? 'opacity-20 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
          }`}
        >
          <h1 className="font-headline-tamil text-[15px] sm:text-[18px] lg:text-[22px] leading-[22px] lg:leading-[28px] font-semibold text-on-surface tracking-tight truncate min-w-0">
            வாசி யோகம் • Vaasi Prana
          </h1>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeSwitcher theme={preferences.theme} onChange={handleSelectTheme} />

            <button
              type="button"
              onMouseEnter={() => void loadCustomizeModal()}
              onFocus={() => void loadCustomizeModal()}
              onClick={handleOpenCustomize}
              aria-label="Customize Breath and Matra settings"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 rounded-full bg-dark-slate text-on-surface-variant border border-outline-variant px-2.5 sm:px-3 py-1.5 font-body text-[12px] font-semibold transition duration-150 hover:text-on-surface hover:bg-surface-container-high active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span className="hidden sm:inline">Customize</span>
            </button>

            <button
              type="button"
              onMouseEnter={() => void loadSessionComplete()}
              onFocus={() => void loadSessionComplete()}
              onClick={() => {
                if (timer.isRunning) {
                  timer.pause();
                }
                setCompletedSummary(null);
                setScreen('complete');
              }}
              aria-label={`${completedDaysCount} of 48 days completed. Open 48-Day Mandalam and history`}
              className="min-h-[38px] inline-flex items-center gap-1 shrink-0 rounded-full bg-temple-gold-container text-on-temple-gold-container border border-temple-gold/40 px-2.5 sm:px-3 py-1.5 font-display text-[11px] sm:text-[12px] leading-[16px] font-semibold tabular-nums transition duration-150 hover:border-temple-gold active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 text-temple-gold fill-temple-gold/80 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{completedDaysCount}/48d</span>
              <ChevronRight className="w-3.5 h-3.5 opacity-80 shrink-0" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Responsive Core Layout: 1-column mobile, balanced 2-column desktop */}
        <div className="flex-1 flex flex-col lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-center justify-between gap-4 lg:gap-12">
          {/* Centerpiece Breathing Visualizer */}
          <section
            aria-label="Breathing timer visualizer"
            className="order-2 lg:order-1 flex-1 flex flex-col items-center justify-center py-1 lg:py-4"
          >
            <BreathingVisualizer
              phase={timer.phase}
              getSecondsLeft={timer.getSecondsLeft}
              subscribeSeconds={timer.subscribeSeconds}
              getProgress={timer.getProgress}
              subscribeProgress={timer.subscribeProgress}
              isRunning={timer.isRunning}
              hasStarted={timer.hasStarted}
              nostrilMode={preferences.nostrilMode}
              round={timer.round}
              isWarmUpRound={timer.effectiveRoundInfo.isWarmUp}
              effectiveRatio={timer.effectiveRoundInfo.ratio}
            />
          </section>

          {/* Right Control Column */}
          <div className="contents lg:flex lg:flex-col lg:gap-6 lg:order-2 lg:rounded-[24px] lg:bg-dark-slate/70 lg:border lg:border-outline-variant/80 lg:p-6">
            {/* Practice Settings Bar (softly dims during active Zen Focus) */}
            <section
              aria-label="Practice settings"
              className={`order-1 flex flex-col gap-3 transition-opacity duration-300 ${
                isZenDimmed
                  ? 'opacity-15 hover:opacity-100 focus-within:opacity-100 pointer-events-none lg:pointer-events-auto'
                  : 'opacity-100'
              }`}
            >
              <div ref={dropdownAreaRef} className="grid grid-cols-2 gap-2">
                {/* Voice Language Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'voice' ? null : 'voice'))
                    }
                    aria-expanded={openDropdown === 'voice'}
                    aria-haspopup="listbox"
                    aria-label={`Voice language: ${activeVoiceOption.chipLabel}`}
                    className="w-full min-h-[42px] flex items-center justify-between gap-1.5 rounded-full bg-dark-slate text-on-surface border border-outline-variant px-3.5 py-2 font-body text-[12px] leading-[16px] font-semibold transition duration-150 hover:bg-surface-container-high active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <span className="truncate">{activeVoiceOption.chipLabel}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ${
                        openDropdown === 'voice' ? 'rotate-180' : ''
                      }`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>

                  {openDropdown === 'voice' && (
                    <div
                      role="listbox"
                      aria-label="Select voice language"
                      className="absolute left-0 right-0 mt-1.5 z-30 rounded-[16px] bg-dark-slate border border-outline-variant p-1.5 shadow-2xl"
                    >
                      {VOICE_LANGUAGE_OPTIONS.map((opt) => {
                        const active = opt.id === preferences.voiceLanguage;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => handleSelectVoiceLanguage(opt.id)}
                            className={`w-full min-h-[38px] flex items-center justify-between gap-2 text-left rounded-[10px] px-3 py-2 font-body text-[12px] font-semibold transition-colors duration-150 ${
                              active
                                ? 'bg-temple-gold-container text-on-temple-gold-container'
                                : 'text-on-surface hover:bg-surface-container-high'
                            }`}
                          >
                            <span className="truncate">{opt.fullLabel}</span>
                            {active && <Check className="w-3.5 h-3.5 text-temple-gold shrink-0" strokeWidth={2.5} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Nostril Mode Inline Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'nostril' ? null : 'nostril'))
                    }
                    aria-expanded={openDropdown === 'nostril'}
                    aria-haspopup="listbox"
                    aria-label={`Breathing mode: ${activeNostrilOption.chipLabel}`}
                    className="w-full min-h-[42px] flex items-center justify-between gap-1.5 rounded-full bg-dark-slate text-on-surface border border-outline-variant px-3.5 py-2 font-body text-[12px] leading-[16px] font-semibold transition duration-150 hover:bg-surface-container-high active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <span className="truncate">{activeNostrilOption.chipLabel}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ${
                        openDropdown === 'nostril' ? 'rotate-180' : ''
                      }`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>

                  {openDropdown === 'nostril' && (
                    <div
                      role="listbox"
                      aria-label="Select breathing mode"
                      className="absolute right-0 left-0 sm:left-auto sm:min-w-[260px] mt-1.5 z-30 rounded-[16px] bg-dark-slate border border-outline-variant p-1.5 shadow-2xl"
                    >
                      {NOSTRIL_MODE_OPTIONS.map((opt) => {
                        const active = opt.id === preferences.nostrilMode;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => handleSelectNostrilMode(opt.id)}
                            className={`w-full min-h-[42px] flex items-center justify-between gap-2 text-left rounded-[10px] px-3 py-2 transition-colors duration-150 ${
                              active
                                ? 'bg-temple-gold-container text-on-temple-gold-container'
                                : 'text-on-surface hover:bg-surface-container-high'
                            }`}
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="font-body text-[12px] font-semibold truncate">
                                {opt.title}
                              </span>
                              {opt.subtitle && (
                                <span className="font-body text-[11px] opacity-75 truncate">
                                  {opt.subtitle}
                                </span>
                              )}
                            </div>
                            {active && <Check className="w-3.5 h-3.5 text-temple-gold shrink-0" strokeWidth={2.5} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* 1:4:2 Ratio Preset Pills */}
              <div
                role="group"
                aria-label="1:4:2 breathing ratio presets"
                className="grid grid-cols-5 gap-1.5"
              >
                {RATIO_PRESETS.map((preset) => {
                  const selected = currentRatioLabel === preset.label;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleSelectRatioPreset(preset.ratio)}
                      className={`min-h-[40px] inline-flex items-center justify-center rounded-full px-1 py-1.5 font-display text-[11px] sm:text-[12px] leading-[16px] font-semibold tracking-tight tabular-nums transition duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap ${
                        selected
                          ? 'bg-temple-gold text-on-temple-gold'
                          : 'bg-dark-slate text-on-surface-variant border border-outline-variant hover:text-on-surface'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {isCustomRatio && (
                <div className="flex items-center justify-between px-1 text-[12px] font-display text-on-surface-variant tabular-nums">
                  <span>Custom Ratio · {currentRatioLabel}</span>
                  <button
                    type="button"
                    onClick={handleOpenCustomize}
                    className="font-body font-semibold text-temple-gold hover:underline"
                  >
                    Adjust
                  </button>
                </div>
              )}
            </section>

            {/* Sensory Controls & Bottom CTA */}
            <section aria-label="Session controls" className="order-3 flex flex-col gap-4">
              <div className="flex flex-col items-center gap-2.5">
                {/* Clean unboxed session telemetry */}
                <div className="flex items-center justify-center flex-wrap gap-x-2 gap-y-0.5 text-[13px] font-body text-on-surface-variant tabular-nums">
                  <span id="round-counter" className="font-semibold text-on-surface">
                    {timer.phase === 'prep'
                      ? 'Preparing'
                      : `Round ${timer.round} of ${preferences.rounds}`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-display text-[12px]">
                    {formatDuration(estimatedTotalSeconds)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-display text-[12px]">
                    {preferences.matraPace.toFixed(1)}s Matra
                  </span>
                  {preferences.soundscape !== 'none' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-temple-gold text-[12px] font-semibold">
                        {activeSoundscapeOption.label}
                      </span>
                    </>
                  )}
                </div>

                {/* Minimal round progress bars */}
                {roundIndices && (
                  <div
                    className="flex items-center justify-center gap-1.5 w-full max-w-[240px]"
                    aria-hidden="true"
                  >
                    {roundIndices.map((roundNum) => {
                      const isDone =
                        timer.hasStarted && timer.phase !== 'prep' && roundNum < timer.round;
                      const isCurrent =
                        timer.hasStarted && timer.phase !== 'prep' && roundNum === timer.round;
                      return (
                        <span
                          key={roundNum}
                          className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                            isDone
                              ? 'bg-temple-gold'
                              : isCurrent
                                ? 'bg-celestial-cyan'
                                : 'bg-outline-variant'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}

                {/* Sensory Feedback Toggles (softly dims in Zen Focus; clickable anytime) */}
                <div
                  role="group"
                  aria-label="Sensory feedback toggles"
                  className={`grid grid-cols-4 gap-2 w-full pt-0.5 transition-opacity duration-300 ${
                    isZenDimmed ? 'opacity-30 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={preferences.sensory.voice}
                    onClick={() => toggleSensory('voice')}
                    className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full border px-2 py-2 font-body text-[12px] leading-[16px] font-semibold transition duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap ${
                      preferences.sensory.voice
                        ? 'text-emerald-sage border-emerald-sage/50 bg-emerald-sage-container/60'
                        : 'bg-dark-slate text-on-surface-variant border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>Voice</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={preferences.sensory.chime}
                    onClick={() => toggleSensory('chime')}
                    className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full border px-2 py-2 font-body text-[12px] leading-[16px] font-semibold transition duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap ${
                      preferences.sensory.chime
                        ? 'text-emerald-sage border-emerald-sage/50 bg-emerald-sage-container/60'
                        : 'bg-dark-slate text-on-surface-variant border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>Chime</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={preferences.sensory.tick}
                    onClick={() => toggleSensory('tick')}
                    className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full border px-2 py-2 font-body text-[12px] leading-[16px] font-semibold transition duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap ${
                      preferences.sensory.tick
                        ? 'text-emerald-sage border-emerald-sage/50 bg-emerald-sage-container/60'
                        : 'bg-dark-slate text-on-surface-variant border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>Tick</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={preferences.sensory.vibrate}
                    onClick={() => toggleSensory('vibrate')}
                    className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full border px-2 py-2 font-body text-[12px] leading-[16px] font-semibold transition duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap ${
                      preferences.sensory.vibrate
                        ? 'text-emerald-sage border-emerald-sage/50 bg-emerald-sage-container/60'
                        : 'bg-dark-slate text-on-surface-variant border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    <Vibrate className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>Vibrate</span>
                  </button>
                </div>
              </div>

              {/* Bottom CTA */}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={timer.startOrToggle}
                  className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-full bg-temple-gold text-on-temple-gold px-6 py-3.5 font-body text-[14px] leading-[18px] font-bold uppercase tracking-wider transition duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold focus-visible:outline-offset-2"
                >
                  {timer.isRunning ? (
                    <Pause className="w-4 h-4 fill-current" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>{startButtonLabel}</span>
                </button>

                {/* Active session secondary bar: Reset + Zen Focus toggle */}
                {timer.hasStarted ? (
                  <div className="flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        timer.reset();
                        showToast('Practice reset');
                      }}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full bg-transparent text-on-surface-variant px-4 py-2 font-body text-[13px] leading-[18px] font-semibold transition-colors duration-150 hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                      <span>Reset</span>
                    </button>

                    {timer.isRunning && preferences.zenMode && (
                      <button
                        type="button"
                        onClick={() => setZenRevealed((v) => !v)}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full bg-transparent text-on-surface-variant px-4 py-2 font-body text-[13px] leading-[18px] font-semibold transition-colors duration-150 hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                      >
                        {zenRevealed ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                            <span>Zen Focus</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                            <span>Show Controls</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="hidden lg:block text-center text-[11px] font-body text-on-surface-variant/80 pt-0.5">
                    Press Space to start · R to reset
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>

        <div className="hidden lg:block h-2" aria-hidden="true" />
      </main>

      {(hasOpenedCustomize || isCustomizeOpen) && (
        <Suspense fallback={null}>
          <CustomizeMatraModal
            isOpen={isCustomizeOpen}
            preferences={preferences}
            onClose={handleCloseCustomize}
            onSave={handleSaveCustomizedSettings}
          />
        </Suspense>
      )}

      <Toast message={toastMessage} />
    </div>
  );
}
