'use client';

import { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CloudRain,
  Flower2,
  Lock,
  Minus,
  Music,
  Play,
  Plus,
  Square,
  Unlock,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import type {
  MatraPace,
  NostrilMode,
  PracticePreferences,
  SoundscapeType,
} from '@/src/types/vaasi';
import {
  estimateSessionSeconds,
  NOSTRIL_MODE_OPTIONS,
  SOUNDSCAPE_OPTIONS,
} from '@/src/types/vaasi';
import { audioEngine } from '@/src/utils/audioEngine';
import { formatDuration } from '@/src/utils/storage';

interface CustomizeMatraModalProps {
  isOpen: boolean;
  preferences: PracticePreferences;
  onClose: () => void;
  onSave: (updated: PracticePreferences) => void;
}

const MATRA_PACES: MatraPace[] = [0.8, 1.0, 1.2];

function isCanonicalRatio(ratio: PracticePreferences['ratio']): boolean {
  return ratio.hold === ratio.inhale * 4 && ratio.exhale === ratio.inhale * 2;
}

function renderModeIcon(id: NostrilMode, selected: boolean) {
  const cls = `w-5 h-5 shrink-0 ${selected ? 'text-temple-gold' : 'text-on-surface-variant'}`;
  if (id === 'alternate') return <ArrowLeftRight className={cls} strokeWidth={1.75} aria-hidden="true" />;
  if (id === 'thirumandhiram') return <Flower2 className={cls} strokeWidth={1.75} aria-hidden="true" />;
  return <Wind className={cls} strokeWidth={1.75} aria-hidden="true" />;
}

function renderSoundscapeIcon(id: SoundscapeType, active: boolean) {
  const cls = `w-4 h-4 shrink-0 ${active ? 'text-on-temple-gold' : 'text-on-surface-variant'}`;
  if (id === 'none') return <VolumeX className={cls} strokeWidth={2} aria-hidden="true" />;
  if (id === 'om') return <Waves className={cls} strokeWidth={2} aria-hidden="true" />;
  if (id === 'tanpura') return <Music className={cls} strokeWidth={2} aria-hidden="true" />;
  return <CloudRain className={cls} strokeWidth={2} aria-hidden="true" />;
}

export const CustomizeMatraModal = memo(function CustomizeMatraModal({
  isOpen,
  preferences,
  onClose,
  onSave,
}: CustomizeMatraModalProps) {
  const [draft, setDraft] = useState<PracticePreferences>(preferences);
  const [lockRatio, setLockRatio] = useState<boolean>(() => isCanonicalRatio(preferences.ratio));
  const [isPreviewing, setIsPreviewing] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const stopPreview = () => {
    setIsPreviewing(false);
    audioEngine.stopSoundscape();
  };

  useEffect(() => {
    if (isOpen) {
      setDraft(preferences);
      setLockRatio(isCanonicalRatio(preferences.ratio));
      setIsPreviewing(false);
      previousFocusRef.current = document.activeElement as HTMLElement | null;
    } else {
      audioEngine.stopSoundscape();
      setIsPreviewing(false);
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
    }
  }, [isOpen, preferences]);

  // Focus trap + Escape key handling
  useEffect(() => {
    if (!isOpen) return;

    const dialogEl = dialogRef.current;
    const focusables = dialogEl?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusables?.[0]?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopPreview();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogEl) {
        const elements = Array.from(
          dialogEl.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (elements.length === 0) return;
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleRatioLock = () => {
    setLockRatio((prev) => {
      const next = !prev;
      if (next) {
        setDraft((d) => {
          const safeInhale = Math.max(1, Math.min(30, d.ratio.inhale));
          return {
            ...d,
            ratio: {
              inhale: safeInhale,
              hold: safeInhale * 4,
              exhale: safeInhale * 2,
            },
          };
        });
      }
      return next;
    });
  };

  const adjustInhale = (delta: number) => {
    setDraft((prev) => {
      const maxInhale = lockRatio ? 30 : 120;
      const nextInhale = Math.max(1, Math.min(maxInhale, prev.ratio.inhale + delta));
      if (lockRatio) {
        return {
          ...prev,
          ratio: {
            inhale: nextInhale,
            hold: nextInhale * 4,
            exhale: nextInhale * 2,
          },
        };
      }
      return {
        ...prev,
        ratio: { ...prev.ratio, inhale: nextInhale },
      };
    });
  };

  const adjustManualPhase = (key: 'hold' | 'exhale', delta: number) => {
    if (lockRatio) setLockRatio(false);
    setDraft((prev) => ({
      ...prev,
      ratio: {
        ...prev.ratio,
        [key]: Math.max(1, Math.min(120, prev.ratio[key] + delta)),
      },
    }));
  };

  const adjustRounds = (delta: number) => {
    setDraft((prev) => ({
      ...prev,
      rounds: Math.max(1, Math.min(108, prev.rounds + delta)),
    }));
  };

  const setNostrilMode = (mode: NostrilMode) => {
    setDraft((prev) => ({ ...prev, nostrilMode: mode }));
  };

  const setMatraPace = (pace: MatraPace) => {
    setDraft((prev) => ({ ...prev, matraPace: pace }));
  };

  const handleSelectSoundscape = (soundscape: SoundscapeType) => {
    setDraft((prev) => ({ ...prev, soundscape }));
    if (soundscape === 'none') {
      stopPreview();
    } else if (isPreviewing) {
      audioEngine.unlock();
      audioEngine.startSoundscape(soundscape);
    }
  };

  const handleTogglePreview = () => {
    if (draft.soundscape === 'none') return;
    audioEngine.unlock();
    if (isPreviewing) {
      stopPreview();
    } else {
      audioEngine.startSoundscape(draft.soundscape);
      setIsPreviewing(true);
    }
  };

  const toggleOption = (
    key: 'warmUpLadder' | 'holdEndingChime' | 'prepCountdown' | 'zenMode',
  ) => {
    setDraft((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const estimatedSeconds = estimateSessionSeconds(
    draft.ratio,
    draft.rounds,
    draft.matraPace,
    draft.warmUpLadder,
  );

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-matra-title"
      onClick={() => {
        stopPreview();
        onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="animate-sheet-in w-full max-w-lg max-h-[92vh] overflow-y-auto bg-deep-midnight border border-outline-variant rounded-t-[24px] sm:rounded-[24px] px-5 py-5 flex flex-col justify-between gap-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-5">
          <div className="flex justify-center sm:hidden" aria-hidden="true">
            <span className="w-10 h-1 rounded-full bg-outline-variant" />
          </div>

          {/* Header */}
          <header className="flex items-center justify-between gap-2">
            <h2
              id="customize-matra-title"
              className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface"
            >
              Customize Breath &amp; Matra
            </h2>
            <button
              type="button"
              onClick={() => {
                stopPreview();
                onClose();
              }}
              aria-label="Close settings"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-slate text-on-surface-variant border border-outline-variant transition-all duration-150 hover:text-on-surface hover:bg-surface-container-high active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
            >
              <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </header>

          {/* Ergonomic 2x2 Stepper Grid + 1:4:2 Ratio Lock */}
          <section aria-label="Breath ratio and rounds" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-body text-[12px] leading-[16px] font-semibold text-on-surface-variant">
                Breath Counts &amp; Rounds
              </h3>
              <button
                type="button"
                aria-pressed={lockRatio}
                onClick={toggleRatioLock}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-body text-[12px] font-semibold border transition-all duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                  lockRatio
                    ? 'bg-temple-gold-container text-on-temple-gold-container border-temple-gold/45'
                    : 'bg-dark-slate text-on-surface-variant border-outline-variant hover:text-on-surface'
                }`}
              >
                {lockRatio ? (
                  <Lock className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                )}
                <span>{lockRatio ? '1:4:2 Ratio Locked' : 'Custom Ratio'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Inhale (1) */}
              <div className="flex flex-col gap-2.5 rounded-[16px] bg-dark-slate border border-outline-variant p-3">
                <div className="flex items-center justify-between">
                  <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                    Inhale (1)
                  </span>
                  <span className="font-display text-[20px] leading-[24px] font-bold text-temple-gold tabular-nums">
                    {draft.ratio.inhale}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => adjustInhale(-1)}
                    aria-label="Decrease inhale"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Minus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustInhale(1)}
                    aria-label="Increase inhale"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Hold (4) */}
              <div className="flex flex-col gap-2.5 rounded-[16px] bg-dark-slate border border-outline-variant p-3">
                <div className="flex items-center justify-between">
                  <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                    Hold (4)
                  </span>
                  <span className="font-display text-[20px] leading-[24px] font-bold text-celestial-cyan tabular-nums">
                    {draft.ratio.hold}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => adjustManualPhase('hold', -4)}
                    aria-label="Decrease hold"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Minus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustManualPhase('hold', 4)}
                    aria-label="Increase hold"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Exhale (2) */}
              <div className="flex flex-col gap-2.5 rounded-[16px] bg-dark-slate border border-outline-variant p-3">
                <div className="flex items-center justify-between">
                  <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                    Exhale (2)
                  </span>
                  <span className="font-display text-[20px] leading-[24px] font-bold text-emerald-sage tabular-nums">
                    {draft.ratio.exhale}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => adjustManualPhase('exhale', -2)}
                    aria-label="Decrease exhale"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Minus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustManualPhase('exhale', 2)}
                    aria-label="Increase exhale"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Rounds */}
              <div className="flex flex-col gap-2.5 rounded-[16px] bg-dark-slate border border-outline-variant p-3">
                <div className="flex items-center justify-between">
                  <span className="font-body text-[12px] font-semibold text-on-surface-variant">
                    Rounds
                  </span>
                  <span className="font-display text-[20px] leading-[24px] font-bold text-on-surface tabular-nums">
                    {draft.rounds}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => adjustRounds(-1)}
                    aria-label="Decrease rounds"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Minus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustRounds(1)}
                    aria-label="Increase rounds"
                    className="h-11 inline-flex items-center justify-center rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface hover:border-temple-gold active:scale-95 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Nostril Mode Cards */}
          <section aria-label="Nostril breathing mode" className="flex flex-col gap-2">
            <h3 className="font-body text-[12px] leading-[16px] font-semibold text-on-surface-variant">
              Nostril Mode
            </h3>
            <div role="radiogroup" aria-label="Nostril Mode" className="flex flex-col gap-2">
              {NOSTRIL_MODE_OPTIONS.map((option) => {
                const selected = draft.nostrilMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setNostrilMode(option.id)}
                    className={`w-full min-h-[54px] flex items-center justify-between gap-3 rounded-[16px] bg-dark-slate border px-4 py-2.5 text-left transition-all duration-150 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                      selected
                        ? 'border-temple-gold bg-surface-container-high/80'
                        : 'border-outline-variant hover:border-outline'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {renderModeIcon(option.id, selected)}
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-body text-[14px] leading-[20px] font-semibold text-on-surface">
                          {option.title}
                        </span>
                        {option.subtitle && (
                          <span className="font-body text-[12px] leading-[16px] text-on-surface-variant">
                            {option.subtitle}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`w-4 h-4 rounded-full border-2 shrink-0 transition-colors duration-150 ${
                        selected
                          ? 'border-temple-gold bg-temple-gold'
                          : 'border-outline bg-transparent'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Ambient Soundscape Selector */}
          <section aria-label="Ambient soundscape" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-body text-[12px] leading-[16px] font-semibold text-on-surface-variant">
                Ambient Soundscape
              </h3>
              {draft.soundscape !== 'none' && (
                <button
                  type="button"
                  onClick={handleTogglePreview}
                  className="inline-flex items-center gap-1.5 rounded-full bg-dark-slate border border-outline-variant px-3 py-1 text-[12px] font-body font-semibold text-temple-gold hover:border-temple-gold active:scale-95 transition-all"
                >
                  {isPreviewing ? (
                    <>
                      <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Stop Preview</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Preview</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div
              role="radiogroup"
              aria-label="Ambient Soundscape"
              className="grid grid-cols-2 gap-2"
            >
              {SOUNDSCAPE_OPTIONS.map((opt) => {
                const active = draft.soundscape === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectSoundscape(opt.id)}
                    className={`min-h-[54px] flex items-center gap-2.5 rounded-[14px] border px-3 py-2.5 text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                      active
                        ? 'bg-temple-gold text-on-temple-gold border-temple-gold'
                        : 'bg-dark-slate text-on-surface border-outline-variant hover:border-outline'
                    }`}
                  >
                    {renderSoundscapeIcon(opt.id, active)}
                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-[13px] leading-[16px] font-semibold truncate">
                        {opt.label}
                      </span>
                      <span
                        className={`font-body text-[11px] leading-[14px] truncate ${
                          active ? 'text-on-temple-gold/80' : 'text-on-surface-variant'
                        }`}
                      >
                        {opt.subtitle}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Pace & Practice Behavior Toggles */}
          <section aria-label="Pace and practice controls" className="flex flex-col gap-3">
            {/* Matra Pace Segmented Control */}
            <div className="flex items-center justify-between gap-3 rounded-[16px] bg-dark-slate border border-outline-variant px-4 py-3">
              <div className="flex flex-col">
                <span className="font-body text-[14px] leading-[20px] font-semibold text-on-surface">
                  Matra Pace
                </span>
                <span className="font-display text-[11px] text-on-surface-variant tabular-nums">
                  Est. {formatDuration(estimatedSeconds)}
                </span>
              </div>
              <div
                role="group"
                aria-label="Matra Pace"
                className="inline-flex items-center gap-1 rounded-full bg-deep-midnight p-1 border border-outline-variant"
              >
                {MATRA_PACES.map((pace) => {
                  const active = draft.matraPace === pace;
                  return (
                    <button
                      key={pace}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMatraPace(pace)}
                      className={`min-h-[34px] rounded-full px-3 py-1 font-display text-[12px] leading-[16px] font-semibold tabular-nums transition-all duration-150 active:scale-95 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                        active
                          ? 'bg-temple-gold text-on-temple-gold'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {pace.toFixed(1)}s
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toggle Switches Card */}
            <div className="flex flex-col divide-y divide-outline-variant rounded-[16px] bg-dark-slate border border-outline-variant px-4">
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex flex-col">
                  <span className="font-body text-[14px] leading-[20px] text-on-surface">
                    3-2-1 Preparation Countdown
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant">
                    Settle posture and mudra before Round 1
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.prepCountdown}
                  aria-label="3-2-1 Preparation Countdown"
                  onClick={() => toggleOption('prepCountdown')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                    draft.prepCountdown ? 'bg-temple-gold' : 'bg-muted-slate'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full transition-transform duration-150 ${
                      draft.prepCountdown
                        ? 'translate-x-6 bg-on-temple-gold'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex flex-col">
                  <span className="font-body text-[14px] leading-[20px] text-on-surface">
                    Distraction-Free Zen Mode
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant">
                    Softly dims controls while timer is running
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.zenMode}
                  aria-label="Distraction-Free Zen Mode"
                  onClick={() => toggleOption('zenMode')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                    draft.zenMode ? 'bg-temple-gold' : 'bg-muted-slate'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full transition-transform duration-150 ${
                      draft.zenMode
                        ? 'translate-x-6 bg-on-temple-gold'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex flex-col">
                  <span className="font-body text-[14px] leading-[20px] text-on-surface">
                    Progressive Warm-Up Ladder
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant">
                    Eases into ratios ≥ 6:24:12 over early rounds
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.warmUpLadder}
                  aria-label="Progressive Warm-Up Ladder"
                  onClick={() => toggleOption('warmUpLadder')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                    draft.warmUpLadder ? 'bg-temple-gold' : 'bg-muted-slate'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full transition-transform duration-150 ${
                      draft.warmUpLadder
                        ? 'translate-x-6 bg-on-temple-gold'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <span className="font-body text-[14px] leading-[20px] text-on-surface">
                  5-Second Hold Ending Chime
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.holdEndingChime}
                  aria-label="5-Second Hold Ending Chime"
                  onClick={() => toggleOption('holdEndingChime')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                    draft.holdEndingChime ? 'bg-temple-gold' : 'bg-muted-slate'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full transition-transform duration-150 ${
                      draft.holdEndingChime
                        ? 'translate-x-6 bg-on-temple-gold'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom CTA */}
        <button
          type="button"
          onClick={() => {
            stopPreview();
            onSave(draft);
            onClose();
          }}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-temple-gold text-on-temple-gold px-6 py-3.5 font-body text-[14px] leading-[18px] font-bold tracking-[0.5px] transition-all duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold focus-visible:outline-offset-2"
        >
          Save Settings
        </button>
      </div>
    </div>
  );
});
