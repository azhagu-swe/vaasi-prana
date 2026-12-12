import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PREFERENCES,
  estimateSessionSeconds,
  formatRatioLabel,
  getEffectiveRoundRatio,
  getNostrilFlowState,
  getPhaseMetadata,
} from '../types/vaasi';
import { getAssetPath } from './assets';
import {
  appendHistoryEntry,
  computeHistoryStats,
  createEmptyMandalam,
  formatDuration,
  sanitizeHistory,
  sanitizeMandalam,
  sanitizePreferences,
} from './storage';

test('getEffectiveRoundRatio scales early rounds for larger ratios when warm-up enabled', () => {
  const target = { inhale: 8, hold: 32, exhale: 16 };

  const r1 = getEffectiveRoundRatio(target, 1, 6, true);
  assert.equal(r1.isWarmUp, true);
  assert.deepEqual(r1.ratio, { inhale: 4, hold: 16, exhale: 8 });

  const r2 = getEffectiveRoundRatio(target, 2, 6, true);
  assert.equal(r2.isWarmUp, true);
  assert.deepEqual(r2.ratio, { inhale: 6, hold: 24, exhale: 12 });

  const r3 = getEffectiveRoundRatio(target, 3, 6, true);
  assert.equal(r3.isWarmUp, false);
  assert.deepEqual(r3.ratio, target);
});

test('getEffectiveRoundRatio does not scale gentle 4:16:8 ratio or when disabled', () => {
  const gentle = { inhale: 4, hold: 16, exhale: 8 };
  assert.equal(getEffectiveRoundRatio(gentle, 1, 6, true).isWarmUp, false);

  const deep = { inhale: 16, hold: 64, exhale: 32 };
  const disabled = getEffectiveRoundRatio(deep, 1, 6, false);
  assert.equal(disabled.isWarmUp, false);
  assert.deepEqual(disabled.ratio, deep);
});

test('estimateSessionSeconds computes accurate total duration across pace and warm-up', () => {
  assert.equal(
    estimateSessionSeconds({ inhale: 4, hold: 16, exhale: 8 }, 6, 1.0, true),
    168,
  );
  assert.equal(
    estimateSessionSeconds({ inhale: 8, hold: 32, exhale: 16 }, 4, 1.0, true),
    182,
  );
  assert.equal(
    estimateSessionSeconds({ inhale: 8, hold: 32, exhale: 16 }, 4, 1.2, true),
    218,
  );
});

test('getNostrilFlowState maps Left/Right channels accurately across modes and phases', () => {
  assert.deepEqual(getNostrilFlowState('prep', 'alternate', 1), {
    left: 'idle',
    right: 'idle',
  });
  assert.deepEqual(getNostrilFlowState('inhale', 'alternate', 1), {
    left: 'inhale',
    right: 'idle',
  });
  assert.deepEqual(getNostrilFlowState('inhale', 'alternate', 2), {
    left: 'idle',
    right: 'inhale',
  });
  assert.deepEqual(getNostrilFlowState('exhale', 'thirumandhiram', 2), {
    left: 'idle',
    right: 'exhale',
  });
  assert.deepEqual(getNostrilFlowState('hold', 'alternate', 1), {
    left: 'hold',
    right: 'hold',
  });
  assert.deepEqual(getNostrilFlowState('inhale', 'both', 1), {
    left: 'inhale',
    right: 'inhale',
  });
});

test('getPhaseMetadata returns clean Tamil/English split labels and prep phase metadata', () => {
  const prep = getPhaseMetadata('prep', 'alternate', 1);
  assert.equal(prep.labelEnglish, 'GET READY');

  const oddInhale = getPhaseMetadata('inhale', 'alternate', 1);
  assert.equal(oddInhale.labelTamil, 'உள்ளிழுக்கவும்');
  assert.equal(oddInhale.labelEnglish, 'INHALE');
  assert.match(oddInhale.nostril, /Left Nostril/);

  const thiruExhale = getPhaseMetadata('exhale', 'thirumandhiram', 2);
  assert.equal(thiruExhale.labelEnglish, 'EXHALE');
  assert.match(thiruExhale.nostril, /பிங்கலை.*Right Nostril/);
});

test('sanitizePreferences validates themes, soundscapes, legacy Om migration, and default every-second tick', () => {
  assert.equal(DEFAULT_PREFERENCES.sensory.tick, true);

  const migrated = sanitizePreferences({
    theme: 'paper',
    backgroundOmDrone: true,
    matraPace: 0,
    rounds: 999,
    nostrilMode: 'invalid_mode',
    voiceLanguage: 'fr',
    ratio: { inhale: -5, hold: Number.NaN, exhale: 500 },
    sensory: { voice: 'yes', chime: false },
  });

  assert.equal(migrated.theme, 'paper');
  assert.equal(migrated.soundscape, 'om');
  assert.equal(migrated.matraPace, DEFAULT_PREFERENCES.matraPace);
  assert.equal(migrated.rounds, 108);
  assert.equal(migrated.nostrilMode, DEFAULT_PREFERENCES.nostrilMode);
  assert.deepEqual(migrated.ratio, { inhale: 1, hold: 16, exhale: 120 });
  assert.equal(migrated.sensory.tick, true);
  assert.equal(migrated.sensory.chime, false);
  assert.equal(formatRatioLabel(migrated.ratio), '1:16:120');

  const badTheme = sanitizePreferences({ theme: 'neon', soundscape: 'ocean' });
  assert.equal(badTheme.theme, 'dark');
  assert.equal(badTheme.soundscape, 'none');
});

test('Practice history & Mandalam stats compute totals and streak accurately', () => {
  const empty = createEmptyMandalam();
  assert.equal(empty.length, 48);

  const fallback = sanitizeMandalam([{ day: 1, completed: true }]);
  assert.equal(fallback.length, 48);

  const history = appendHistoryEntry([], {
    id: 's1',
    completedAt: new Date().toISOString(),
    rounds: 6,
    durationSeconds: 180,
    ratioLabel: '4:16:8',
    nostrilMode: 'alternate',
    comfort: 'balanced',
    dayNumber: 1,
  });

  const oneDayMandalam = empty.map((d) => (d.day === 1 ? { ...d, completed: true } : d));
  const stats = computeHistoryStats(history, oneDayMandalam);
  assert.equal(stats.totalSessions, 1);
  assert.equal(stats.totalMinutes, 3);
  assert.equal(stats.currentStreak, 1);

  assert.equal(formatDuration(45), '45s');
  assert.equal(formatDuration(120), '2m');
  assert.equal(formatDuration(168), '2m 48s');
});

test('O(1) estimateSessionSeconds matches iterative sum across all warm-up and round edge cases', () => {
  const ratios = [
    { inhale: 3, hold: 12, exhale: 6 },
    { inhale: 4, hold: 16, exhale: 8 },
    { inhale: 6, hold: 24, exhale: 12 },
    { inhale: 8, hold: 32, exhale: 16 },
    { inhale: 16, hold: 64, exhale: 32 },
  ];
  const paces = [0.8, 1.0, 1.2] as const;

  for (const ratio of ratios) {
    for (const rounds of [1, 2, 3, 4, 6, 12, 108]) {
      for (const pace of paces) {
        for (const warmUp of [false, true]) {
          let iterativeCounts = 0;
          for (let r = 1; r <= rounds; r += 1) {
            const eff = getEffectiveRoundRatio(ratio, r, rounds, warmUp).ratio;
            iterativeCounts += eff.inhale + eff.hold + eff.exhale;
          }
          const expected = Math.max(1, Math.round(iterativeCounts * pace));
          assert.equal(
            estimateSessionSeconds(ratio, rounds, pace, warmUp),
            expected,
          );
        }
      }
    }
  }
});

test('Single-pass computeHistoryStats handles gaps and trailing uncompleted days identically', () => {
  const days = createEmptyMandalam().map((d) => ({
    ...d,
    // Days 1, 2 completed, gap on day 3, days 4, 5, 6 completed -> streak should be 3, completed 5
    completed: d.day === 1 || d.day === 2 || d.day === 4 || d.day === 5 || d.day === 6,
  }));
  const stats = computeHistoryStats([], days);
  assert.equal(stats.totalSessions, 5);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.totalMinutes, 0);

  // Zero-allocation frozen singleton identity checks
  assert.equal(
    getPhaseMetadata('inhale', 'alternate', 1),
    getPhaseMetadata('inhale', 'alternate', 3),
  );
  assert.equal(
    getNostrilFlowState('exhale', 'alternate', 2),
    getNostrilFlowState('exhale', 'alternate', 4),
  );
});

test('getAssetPath prefixes root-relative paths only in production with NEXT_PUBLIC_BASE_PATH', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevBase = process.env.NEXT_PUBLIC_BASE_PATH;
  const mutableEnv = process.env as Record<string, string | undefined>;
  try {
    mutableEnv.NODE_ENV = 'development';
    mutableEnv.NEXT_PUBLIC_BASE_PATH = 'vaasi-prana';
    assert.equal(getAssetPath('/icon.svg'), '/icon.svg');

    mutableEnv.NODE_ENV = 'production';
    mutableEnv.NEXT_PUBLIC_BASE_PATH = 'vaasi-prana';
    assert.equal(getAssetPath('/icon.svg'), '/vaasi-prana/icon.svg');
    assert.equal(getAssetPath('manifest.webmanifest'), '/vaasi-prana/manifest.webmanifest');

    mutableEnv.NEXT_PUBLIC_BASE_PATH = '';
    assert.equal(getAssetPath('/icon.svg'), '/icon.svg');
  } finally {
    mutableEnv.NODE_ENV = prevEnv;
    mutableEnv.NEXT_PUBLIC_BASE_PATH = prevBase;
  }
});

test('sanitizeHistory and appendHistoryEntry enforce 100-entry cap in single pass', () => {
  const oversized = Array.from({ length: 120 }, (_, idx) => ({
    id: `entry-${idx}`,
    completedAt: '2026-12-01T00:00:00.000Z',
    rounds: 6,
    durationSeconds: 168,
    ratioLabel: '4:16:8',
    nostrilMode: 'alternate' as const,
    comfort: 'balanced' as const,
    dayNumber: 1,
  }));
  // Include an invalid entry at index 0 to ensure invalid entries are skipped before hitting cap
  const withInvalid: unknown[] = [{ id: 123 }, ...oversized];
  const sanitized = sanitizeHistory(withInvalid);
  assert.equal(sanitized.length, 100);
  assert.equal(sanitized[0].id, 'entry-0');
  assert.equal(sanitized[99].id, 'entry-99');

  const appended = appendHistoryEntry(sanitized, {
    id: 'newest',
    completedAt: '2026-12-02T00:00:00.000Z',
    rounds: 6,
    durationSeconds: 168,
    ratioLabel: '4:16:8',
    nostrilMode: 'alternate',
    comfort: 'balanced',
    dayNumber: 2,
  });
  assert.equal(appended.length, 100);
  assert.equal(appended[0].id, 'newest');
  assert.equal(appended[99].id, 'entry-98');
});

