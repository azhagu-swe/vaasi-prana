import type {
  ComfortLevel,
  MandalamDayRecord,
  MatraPace,
  NostrilMode,
  PracticeHistoryEntry,
  PracticeHistoryStats,
  PracticePreferences,
  SoundscapeType,
  ThemeMode,
  VoiceLanguage,
} from '@/src/types/vaasi';
import { DEFAULT_PREFERENCES } from '@/src/types/vaasi';

const PREFS_KEY = 'vaasi_prana_preferences_v1';
const MANDALAM_KEY = 'vaasi_prana_mandalam_v1';
const HISTORY_KEY = 'vaasi_prana_history_v1';
const MAX_HISTORY_ENTRIES = 100;

const VALID_THEMES: ReadonlySet<string> = new Set<ThemeMode>([
  'dark',
  'light',
  'abyss',
  'paper',
]);
const VALID_SOUNDSCAPES: ReadonlySet<string> = new Set<SoundscapeType>([
  'none',
  'om',
  'tanpura',
  'rain',
]);
const VALID_PACES: ReadonlySet<number> = new Set<MatraPace>([0.8, 1.0, 1.2]);
const VALID_MODES: ReadonlySet<string> = new Set<NostrilMode>([
  'alternate',
  'thirumandhiram',
  'both',
]);
const VALID_LANGUAGES: ReadonlySet<string> = new Set<VoiceLanguage>([
  'tamil',
  'english',
  'bilingual',
]);
const VALID_COMFORT: ReadonlySet<string> = new Set<ComfortLevel>([
  'easy',
  'balanced',
  'strained',
]);

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function sanitizePreferences(raw: unknown): PracticePreferences {
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFERENCES;
  const candidate = raw as Partial<PracticePreferences>;
  const rawRatio = (candidate.ratio ?? {}) as Partial<PracticePreferences['ratio']>;
  const rawSensory = (candidate.sensory ?? {}) as Partial<PracticePreferences['sensory']>;

  const theme: ThemeMode =
    typeof candidate.theme === 'string' && VALID_THEMES.has(candidate.theme)
      ? (candidate.theme as ThemeMode)
      : DEFAULT_PREFERENCES.theme;

  let soundscape: SoundscapeType = DEFAULT_PREFERENCES.soundscape;
  if (typeof candidate.soundscape === 'string' && VALID_SOUNDSCAPES.has(candidate.soundscape)) {
    soundscape = candidate.soundscape as SoundscapeType;
  } else if (candidate.backgroundOmDrone === true) {
    // Seamless migration from earlier boolean Om Drone flag
    soundscape = 'om';
  }

  const matraPace: MatraPace =
    typeof candidate.matraPace === 'number' && VALID_PACES.has(candidate.matraPace)
      ? (candidate.matraPace as MatraPace)
      : DEFAULT_PREFERENCES.matraPace;

  const nostrilMode: NostrilMode =
    typeof candidate.nostrilMode === 'string' && VALID_MODES.has(candidate.nostrilMode)
      ? (candidate.nostrilMode as NostrilMode)
      : DEFAULT_PREFERENCES.nostrilMode;

  const voiceLanguage: VoiceLanguage =
    typeof candidate.voiceLanguage === 'string' && VALID_LANGUAGES.has(candidate.voiceLanguage)
      ? (candidate.voiceLanguage as VoiceLanguage)
      : DEFAULT_PREFERENCES.voiceLanguage;

  return {
    theme,
    ratio: {
      inhale: clampInt(rawRatio.inhale, DEFAULT_PREFERENCES.ratio.inhale, 1, 120),
      hold: clampInt(rawRatio.hold, DEFAULT_PREFERENCES.ratio.hold, 1, 120),
      exhale: clampInt(rawRatio.exhale, DEFAULT_PREFERENCES.ratio.exhale, 1, 120),
    },
    rounds: clampInt(candidate.rounds, DEFAULT_PREFERENCES.rounds, 1, 108),
    nostrilMode,
    matraPace,
    voiceLanguage,
    sensory: {
      voice:
        typeof rawSensory.voice === 'boolean'
          ? rawSensory.voice
          : DEFAULT_PREFERENCES.sensory.voice,
      chime:
        typeof rawSensory.chime === 'boolean'
          ? rawSensory.chime
          : DEFAULT_PREFERENCES.sensory.chime,
      tick:
        typeof rawSensory.tick === 'boolean'
          ? rawSensory.tick
          : DEFAULT_PREFERENCES.sensory.tick,
      vibrate:
        typeof rawSensory.vibrate === 'boolean'
          ? rawSensory.vibrate
          : DEFAULT_PREFERENCES.sensory.vibrate,
    },
    soundscape,
    warmUpLadder:
      typeof candidate.warmUpLadder === 'boolean'
        ? candidate.warmUpLadder
        : DEFAULT_PREFERENCES.warmUpLadder,
    holdEndingChime:
      typeof candidate.holdEndingChime === 'boolean'
        ? candidate.holdEndingChime
        : DEFAULT_PREFERENCES.holdEndingChime,
    prepCountdown:
      typeof candidate.prepCountdown === 'boolean'
        ? candidate.prepCountdown
        : DEFAULT_PREFERENCES.prepCountdown,
    zenMode:
      typeof candidate.zenMode === 'boolean'
        ? candidate.zenMode
        : DEFAULT_PREFERENCES.zenMode,
  };
}

export function createEmptyMandalam(): MandalamDayRecord[] {
  return Array.from({ length: 48 }, (_, index) => ({
    day: index + 1,
    completed: false,
  }));
}

function createInitialMandalam(): MandalamDayRecord[] {
  return Array.from({ length: 48 }, (_, index) => {
    const day = index + 1;
    if (day <= 14) {
      return {
        day,
        completed: true,
        rounds: 6,
        durationSeconds: 168,
        ratioLabel: '4:16:8',
        comfort: 'balanced' as ComfortLevel,
      };
    }
    return {
      day,
      completed: false,
    };
  });
}

function createInitialHistory(): PracticeHistoryEntry[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  return [
    {
      id: 'seed-day-14',
      completedAt: new Date(now - dayMs).toISOString(),
      rounds: 6,
      durationSeconds: 168,
      ratioLabel: '4:16:8',
      nostrilMode: 'alternate',
      comfort: 'balanced',
      dayNumber: 14,
    },
    {
      id: 'seed-day-13',
      completedAt: new Date(now - dayMs * 2).toISOString(),
      rounds: 6,
      durationSeconds: 168,
      ratioLabel: '4:16:8',
      nostrilMode: 'thirumandhiram',
      comfort: 'easy',
      dayNumber: 13,
    },
    {
      id: 'seed-day-12',
      completedAt: new Date(now - dayMs * 3).toISOString(),
      rounds: 6,
      durationSeconds: 252,
      ratioLabel: '6:24:12',
      nostrilMode: 'alternate',
      comfort: 'balanced',
      dayNumber: 12,
    },
  ];
}

export function sanitizeMandalam(raw: unknown): MandalamDayRecord[] {
  if (!Array.isArray(raw) || raw.length !== 48) {
    return createInitialMandalam();
  }
  return raw.map((item, idx) => {
    const record = (item && typeof item === 'object' ? item : {}) as Partial<MandalamDayRecord>;
    const completed = Boolean(record.completed);
    const comfort: ComfortLevel | undefined =
      typeof record.comfort === 'string' && VALID_COMFORT.has(record.comfort)
        ? (record.comfort as ComfortLevel)
        : undefined;
    return {
      day: idx + 1,
      completed,
      completedAt: typeof record.completedAt === 'string' ? record.completedAt : undefined,
      rounds:
        typeof record.rounds === 'number' && record.rounds > 0
          ? Math.round(record.rounds)
          : undefined,
      durationSeconds:
        typeof record.durationSeconds === 'number' && record.durationSeconds > 0
          ? Math.round(record.durationSeconds)
          : undefined,
      ratioLabel: typeof record.ratioLabel === 'string' ? record.ratioLabel : undefined,
      comfort,
    };
  });
}

export function sanitizeHistory(raw: unknown): PracticeHistoryEntry[] {
  if (!Array.isArray(raw)) return createInitialHistory();
  const result: PracticeHistoryEntry[] = [];
  for (let i = 0; i < raw.length && result.length < MAX_HISTORY_ENTRIES; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const entry = item as Partial<PracticeHistoryEntry>;
    if (
      typeof entry.id === 'string' &&
      typeof entry.completedAt === 'string' &&
      typeof entry.rounds === 'number' &&
      typeof entry.durationSeconds === 'number' &&
      typeof entry.ratioLabel === 'string'
    ) {
      result.push(entry as PracticeHistoryEntry);
    }
  }
  return result;
}

export function appendHistoryEntry(
  history: PracticeHistoryEntry[],
  entry: PracticeHistoryEntry,
): PracticeHistoryEntry[] {
  if (history.length < MAX_HISTORY_ENTRIES) {
    return [entry, ...history];
  }
  return [entry, ...history.slice(0, MAX_HISTORY_ENTRIES - 1)];
}

export function computeHistoryStats(
  history: PracticeHistoryEntry[],
  mandalamDays: MandalamDayRecord[],
): PracticeHistoryStats {
  let totalSeconds = 0;
  for (let i = 0; i < history.length; i += 1) {
    const dur = history[i].durationSeconds;
    if (dur > 0) totalSeconds += dur;
  }

  // Single reverse pass computes both completedCount and current consecutive streak
  let completedCount = 0;
  let streak = 0;
  let streakStarted = false;
  let streakBroken = false;
  for (let i = mandalamDays.length - 1; i >= 0; i -= 1) {
    if (mandalamDays[i].completed) {
      completedCount += 1;
      if (!streakBroken) {
        streakStarted = true;
        streak += 1;
      }
    } else if (streakStarted) {
      streakBroken = true;
    }
  }

  return {
    totalSessions: Math.max(history.length, completedCount),
    totalMinutes: Math.round(totalSeconds / 60),
    currentStreak: streak,
  };
}

export function loadPreferences(): PracticePreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: PracticePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadMandalam(): MandalamDayRecord[] {
  if (typeof window === 'undefined') return createInitialMandalam();
  try {
    const raw = window.localStorage.getItem(MANDALAM_KEY);
    if (!raw) return createInitialMandalam();
    return sanitizeMandalam(JSON.parse(raw));
  } catch {
    return createInitialMandalam();
  }
}

export function saveMandalam(records: MandalamDayRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MANDALAM_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

export function loadHistory(): PracticeHistoryEntry[] {
  if (typeof window === 'undefined') return createInitialHistory();
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return createInitialHistory();
    return sanitizeHistory(JSON.parse(raw));
  } catch {
    return createInitialHistory();
  }
}

export function saveHistory(entries: PracticeHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});
const MAX_DATE_CACHE = 128;
const shortDateCache = new Map<string, string>();

export function formatShortDate(iso: string): string {
  const cached = shortDateCache.get(iso);
  if (cached !== undefined) return cached;

  let formatted = 'Recent';
  try {
    const date = new Date(iso);
    if (!Number.isNaN(date.getTime())) {
      formatted = SHORT_DATE_FORMATTER.format(date);
    }
  } catch {
    formatted = 'Recent';
  }

  if (shortDateCache.size >= MAX_DATE_CACHE) {
    const oldestKey = shortDateCache.keys().next().value;
    if (oldestKey !== undefined) {
      shortDateCache.delete(oldestKey);
    }
  }
  shortDateCache.set(iso, formatted);
  return formatted;
}
