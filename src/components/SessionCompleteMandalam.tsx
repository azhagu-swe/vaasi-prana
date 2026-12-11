'use client';

import { memo, useMemo, useState } from 'react';
import { ChevronLeft, Flower2, RotateCcw } from 'lucide-react';
import type {
  ComfortLevel,
  CompletedSessionSummary,
  MandalamDayRecord,
  PracticeHistoryEntry,
} from '@/src/types/vaasi';
import {
  computeHistoryStats,
  formatDuration,
  formatShortDate,
} from '@/src/utils/storage';

interface SessionCompleteMandalamProps {
  summary: CompletedSessionSummary | null;
  mandalamDays: MandalamDayRecord[];
  history: PracticeHistoryEntry[];
  onSelectComfort: (comfort: ComfortLevel) => void;
  onToggleDay: (day: number) => void;
  onResetCycle: () => void;
  onStepDownRatio?: () => void;
  onDone: () => void;
}

const COMFORT_OPTIONS: ReadonlyArray<{ id: ComfortLevel; label: string }> = [
  { id: 'easy', label: '😊 Easy' },
  { id: 'balanced', label: '😌 Balanced' },
  { id: 'strained', label: '😓 Strained' },
];

const COMFORT_DISPLAY: Record<ComfortLevel, string> = {
  easy: 'Easy',
  balanced: 'Balanced',
  strained: 'Strained',
};

const MILESTONE_DAYS = new Set([14, 21, 48]);

export const SessionCompleteMandalam = memo(function SessionCompleteMandalam({
  summary,
  mandalamDays,
  history,
  onSelectComfort,
  onToggleDay,
  onResetCycle,
  onStepDownRatio,
  onDone,
}: SessionCompleteMandalamProps) {
  const [selectedDay, setSelectedDay] = useState<number | null>(
    summary ? summary.dayNumber : null,
  );
  const [confirmingReset, setConfirmingReset] = useState(false);

  const completedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < mandalamDays.length; i += 1) {
      if (mandalamDays[i].completed) count += 1;
    }
    return count;
  }, [mandalamDays]);

  const stats = useMemo(
    () => computeHistoryStats(history, mandalamDays),
    [history, mandalamDays],
  );
  const recentHistory = useMemo(() => history.slice(0, 8), [history]);
  const activeComfort = summary?.comfort ?? 'balanced';
  const inspectedDay =
    selectedDay !== null && selectedDay >= 1 && selectedDay <= mandalamDays.length
      ? mandalamDays[selectedDay - 1]
      : null;

  return (
    <div className="min-h-screen w-full max-w-md lg:max-w-5xl mx-auto flex flex-col justify-center px-5 lg:px-8 py-6 lg:py-10 gap-6 lg:gap-8">
      {/* Subtle Top Back Bar (for standalone view) */}
      {!summary && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onDone}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 -ml-3 rounded-full text-[13px] font-body font-semibold text-on-surface-variant hover:text-on-surface transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>Back to Timer</span>
          </button>
          <span className="font-display text-[12px] text-on-surface-variant tabular-nums">
            {Math.round((completedCount / 48) * 100)}% Complete
          </span>
        </div>
      )}

      {/* Responsive 2-column layout on desktop, clean vertical flow on mobile */}
      <div className="flex flex-col lg:grid lg:grid-cols-[0.86fr_1.14fr] lg:items-start gap-6 lg:gap-10">
        {/* Left Column: Celebration Banner + Stats + Comfort Check-In */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-6">
          <header className="flex flex-col items-center lg:items-start gap-3">
            <div className="emblem-glow flex items-center justify-center w-20 h-20 rounded-full bg-temple-gold-container border border-temple-gold/50">
              <Flower2
                className="w-10 h-10 text-temple-gold"
                strokeWidth={1.65}
                aria-hidden="true"
              />
            </div>

            <div className="flex flex-col items-center lg:items-start gap-1.5">
              <h1 className="font-headline-tamil text-[22px] lg:text-[26px] leading-[30px] lg:leading-[34px] font-semibold text-on-surface text-balance">
                {summary
                  ? 'பயிற்சி நிறைவடைந்தது • Session Complete'
                  : 'மண்டலப் பயிற்சி • 48-Day Mandalam'}
              </h1>
              <p className="font-display text-[12px] leading-[16px] font-semibold text-temple-gold tabular-nums">
                {summary
                  ? `${summary.roundsCompleted} Rounds · ${formatDuration(summary.durationSeconds)} · Ratio ${summary.ratioLabel}`
                  : `${completedCount} of 48 Days Logged · Siddha Pranayama Cycle`}
              </p>
            </div>
          </header>

          {/* Clean Unboxed Practice Summary Metrics Strip */}
          <div className="grid grid-cols-3 gap-4 w-full border-y border-outline-variant/70 py-3.5 text-center lg:text-left">
            <div className="flex flex-col gap-0.5">
              <span className="font-display text-[20px] leading-[24px] font-bold text-on-surface tabular-nums">
                {stats.totalSessions}
              </span>
              <span className="font-body text-[11px] text-on-surface-variant">
                Sessions
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-display text-[20px] leading-[24px] font-bold text-on-surface tabular-nums">
                {stats.totalMinutes}m
              </span>
              <span className="font-body text-[11px] text-on-surface-variant">
                Total Breath
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-display text-[20px] leading-[24px] font-bold text-temple-gold tabular-nums">
                {stats.currentStreak}d
              </span>
              <span className="font-body text-[11px] text-on-surface-variant">
                Streak
              </span>
            </div>
          </div>

          {/* Post-Session Comfort Check-In */}
          {summary ? (
            <section
              aria-label="Post-session comfort check-in"
              className="flex flex-col items-center lg:items-start gap-3 w-full"
            >
              <h2 className="font-body text-[14px] leading-[20px] text-on-surface-variant">
                How did the breath hold feel?
              </h2>
              <div role="group" aria-label="Comfort level" className="grid grid-cols-3 gap-2 w-full">
                {COMFORT_OPTIONS.map((option) => {
                  const selected = activeComfort === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectComfort(option.id)}
                      className={`min-h-[44px] inline-flex items-center justify-center rounded-full px-2 py-2.5 font-body text-[12px] leading-[16px] font-semibold transition-all duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap ${
                        selected
                          ? 'bg-temple-gold text-on-temple-gold'
                          : 'bg-dark-slate text-on-surface-variant border border-outline-variant hover:text-on-surface'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              {activeComfort === 'strained' && onStepDownRatio && (
                <button
                  type="button"
                  onClick={onStepDownRatio}
                  className="text-[12px] font-body font-semibold text-celestial-cyan hover:underline transition-colors pt-1"
                >
                  Step down to a gentler 1:4:2 ratio for next practice →
                </button>
              )}
            </section>
          ) : (
            <p className="font-body text-[14px] leading-[22px] text-on-surface-variant max-w-sm">
              {completedCount === 0
                ? 'Begin Day 1 of your 48-day Siddha Mandalam. Complete a breathing session or tap any orb to track your daily rhythm.'
                : 'A traditional Siddha Mandalam spans 48 consecutive days of steady pranayama. Tap any day orb to inspect or adjust your log.'}
            </p>
          )}

          {/* Desktop CTA anchored cleanly under left summary */}
          <button
            type="button"
            onClick={onDone}
            className="hidden lg:inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-full bg-temple-gold text-on-temple-gold px-6 py-3.5 font-body text-[14px] leading-[18px] font-bold tracking-[0.5px] transition-all duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold focus-visible:outline-offset-2"
          >
            {completedCount === 0 && !summary ? 'Start Day 1 Practice' : 'Done'}
          </button>
        </div>

        {/* Right Column: 48-Day Mandalam Card + Recent Practice History */}
        <div className="flex flex-col gap-5">
          {/* 48-Day Mandalam Tracker Card */}
          <section
            aria-label="48-Day Mandalam Cycle"
            className="rounded-[24px] bg-dark-slate border border-outline-variant p-5 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-body text-[15px] leading-[20px] font-semibold text-on-surface whitespace-nowrap">
                48-Day Mandalam ({completedCount}/48)
              </h2>
              <span className="font-display text-[11px] text-on-surface-variant tabular-nums whitespace-nowrap">
                Milestones: 14 · 21 · 48
              </span>
            </div>

            {/* 8x6 Grid of 48 interactive day orbs */}
            <div
              id="mandalam-grid"
              className="grid grid-cols-8 gap-1 justify-items-center"
              aria-label={`${completedCount} of 48 days completed`}
            >
              {mandalamDays.map((record) => {
                const isSelected = selectedDay === record.day;
                const isMilestone = MILESTONE_DAYS.has(record.day);
                return (
                  <button
                    key={record.day}
                    type="button"
                    title={`Day ${record.day}${isMilestone ? ' (Milestone)' : ''}${record.completed ? ' — Completed' : ''}`}
                    aria-label={`Day ${record.day}${isMilestone ? ', milestone' : ''}${record.completed ? ', completed' : ', not completed'}`}
                    onClick={() => setSelectedDay(record.day)}
                    onDoubleClick={() => onToggleDay(record.day)}
                    className="min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] inline-flex items-center justify-center rounded-full transition-transform duration-150 active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    <span
                      className={`w-6 h-6 rounded-full transition-all duration-150 ${
                        record.completed
                          ? 'dot-gold-glow bg-temple-gold'
                          : isMilestone
                            ? 'bg-muted-slate border border-temple-gold/55 hover:border-temple-gold'
                            : 'bg-muted-slate border border-outline-variant/70 hover:border-temple-gold/50'
                      } ${
                        isSelected
                          ? 'ring-2 ring-celestial-cyan ring-offset-2 ring-offset-dark-slate scale-110'
                          : 'hover:scale-105'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Inspected day detail row + Cycle Reset */}
            <div className="flex flex-col gap-3 pt-2 border-t border-outline-variant/70">
              {inspectedDay ? (
                <div className="flex items-center justify-between gap-2 text-[12px] text-on-surface-variant">
                  <span className="font-display tabular-nums">
                    Day {inspectedDay.day} ·{' '}
                    {inspectedDay.completed
                      ? `${inspectedDay.rounds ?? 6} Rounds · ${inspectedDay.ratioLabel ?? '4:16:8'}`
                      : 'Not logged yet'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleDay(inspectedDay.day)}
                    className="font-body font-semibold text-temple-gold hover:underline whitespace-nowrap shrink-0 px-2 py-1 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold"
                  >
                    {inspectedDay.completed ? 'Unmark Day' : 'Mark Complete'}
                  </button>
                </div>
              ) : (
                <p className="text-[12px] font-body text-on-surface-variant">
                  Tap any day orb to inspect or mark progress.
                </p>
              )}

              {completedCount > 0 && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  {confirmingReset ? (
                    <div className="flex items-center justify-between gap-2 w-full rounded-[12px] bg-deep-midnight/70 border border-outline-variant px-3 py-2">
                      <span className="text-[12px] font-body text-on-surface">
                        Start fresh from Day 0?
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmingReset(false)}
                          className="px-2.5 py-1 text-[12px] font-body font-semibold text-on-surface-variant hover:text-on-surface rounded-full"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onResetCycle();
                            setSelectedDay(null);
                            setConfirmingReset(false);
                          }}
                          className="px-3 py-1 text-[12px] font-body font-semibold bg-temple-gold text-on-temple-gold rounded-full hover:opacity-90 active:scale-95 transition-all"
                        >
                          Confirm Reset
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(true)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-body font-semibold text-on-surface-variant hover:text-on-surface transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold rounded"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Reset 48-Day Cycle</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Practice History Log */}
          <section
            aria-label="Recent practice history"
            className="rounded-[24px] bg-dark-slate border border-outline-variant p-5 sm:p-6 flex flex-col gap-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-body text-[15px] leading-[20px] font-semibold text-on-surface">
                Practice History
              </h2>
              <span className="font-display text-[11px] text-on-surface-variant tabular-nums">
                {history.length} Logged
              </span>
            </div>

            {history.length === 0 ? (
              <p className="font-body text-[13px] text-on-surface-variant py-2">
                Completed sessions will appear here with ratio, duration, and breath-hold comfort.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline-variant/60 max-h-48 overflow-y-auto pr-1">
                {recentHistory.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-[12px]"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-display font-semibold text-on-surface tabular-nums">
                        Day {entry.dayNumber} · Ratio {entry.ratioLabel}
                      </span>
                      <span className="font-body text-[11px] text-on-surface-variant tabular-nums">
                        {formatShortDate(entry.completedAt)} · {entry.rounds} Rounds ·{' '}
                        {formatDuration(entry.durationSeconds)}
                      </span>
                    </div>
                    <span className="font-body text-[12px] font-semibold text-on-surface-variant shrink-0">
                      {COMFORT_DISPLAY[entry.comfort]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Bottom CTA */}
      <button
        type="button"
        onClick={onDone}
        className="lg:hidden w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-temple-gold text-on-temple-gold px-6 py-3.5 font-body text-[14px] leading-[18px] font-bold tracking-[0.5px] transition-all duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold focus-visible:outline-offset-2"
      >
        {completedCount === 0 && !summary ? 'Start Day 1 Practice' : 'Done'}
      </button>
    </div>
  );
});
