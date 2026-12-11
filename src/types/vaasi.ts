export type BreathPhase = 'inhale' | 'hold' | 'exhale';

export type ActivePhase = 'prep' | BreathPhase;

export type ThemeMode = 'dark' | 'light' | 'abyss' | 'paper';

export type SoundscapeType = 'none' | 'om' | 'tanpura' | 'rain';

export type VoiceLanguage = 'tamil' | 'english' | 'bilingual';

export type NostrilMode = 'alternate' | 'thirumandhiram' | 'both';

export type MatraPace = 0.8 | 1.0 | 1.2;

export type ComfortLevel = 'easy' | 'balanced' | 'strained';

export type ChannelFlow = 'inhale' | 'exhale' | 'hold' | 'idle';

export interface NostrilFlowState {
  readonly left: ChannelFlow;
  readonly right: ChannelFlow;
}

export interface PhaseMetadata {
  readonly label: string;
  readonly labelTamil: string;
  readonly labelEnglish: string;
  readonly nostril: string;
  readonly speechTamil: string;
  readonly speechEnglish: string;
}

export interface BreathRatio {
  inhale: number;
  hold: number;
  exhale: number;
}

export interface SensorySettings {
  voice: boolean;
  chime: boolean;
  tick: boolean;
  vibrate: boolean;
}

export interface PracticePreferences {
  theme: ThemeMode;
  ratio: BreathRatio;
  rounds: number;
  nostrilMode: NostrilMode;
  matraPace: MatraPace;
  voiceLanguage: VoiceLanguage;
  sensory: SensorySettings;
  soundscape: SoundscapeType;
  warmUpLadder: boolean;
  holdEndingChime: boolean;
  prepCountdown: boolean;
  zenMode: boolean;
  /** @deprecated Migrated to soundscape === 'om' */
  backgroundOmDrone?: boolean;
}

export interface MandalamDayRecord {
  day: number; // 1..48
  completed: boolean;
  completedAt?: string;
  rounds?: number;
  durationSeconds?: number;
  ratioLabel?: string;
  comfort?: ComfortLevel;
}

export interface PracticeHistoryEntry {
  id: string;
  completedAt: string;
  rounds: number;
  durationSeconds: number;
  ratioLabel: string;
  nostrilMode: NostrilMode;
  comfort: ComfortLevel;
  dayNumber: number;
}

export interface PracticeHistoryStats {
  totalSessions: number;
  totalMinutes: number;
  currentStreak: number;
}

export interface CompletedSessionSummary {
  historyId: string;
  roundsCompleted: number;
  durationSeconds: number;
  ratioLabel: string;
  nostrilMode: NostrilMode;
  comfort: ComfortLevel;
  dayNumber: number;
}

export const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  subtitle: string;
  canvasSwatch: string;
  accentSwatch: string;
}> = [
  {
    id: 'dark',
    label: 'Dark',
    subtitle: 'Temple Midnight',
    canvasSwatch: '#090D16',
    accentSwatch: '#FBBF24',
  },
  {
    id: 'light',
    label: 'Light',
    subtitle: 'Morning Sandstone',
    canvasSwatch: '#F8FAFC',
    accentSwatch: '#B45309',
  },
  {
    id: 'abyss',
    label: 'Abyss',
    subtitle: 'True OLED Void',
    canvasSwatch: '#000000',
    accentSwatch: '#EAB308',
  },
  {
    id: 'paper',
    label: 'Paper',
    subtitle: 'Palm-Leaf Manuscript',
    canvasSwatch: '#F4EDE1',
    accentSwatch: '#9A5B13',
  },
];

export const SOUNDSCAPE_OPTIONS: ReadonlyArray<{
  id: SoundscapeType;
  label: string;
  subtitle: string;
}> = [
  { id: 'none', label: 'Off', subtitle: 'Pure silence between beats' },
  { id: 'om', label: 'Om Drone', subtitle: '136.1 Hz cosmic resonance' },
  { id: 'tanpura', label: 'Tanpura', subtitle: 'Warm Sa-Pa harmonic drone' },
  { id: 'rain', label: 'Soft Rain', subtitle: 'Gentle monsoon hush' },
];

export const RATIO_PRESETS: ReadonlyArray<{ label: string; ratio: BreathRatio }> = [
  { label: '3:12:6', ratio: { inhale: 3, hold: 12, exhale: 6 } },
  { label: '4:16:8', ratio: { inhale: 4, hold: 16, exhale: 8 } },
  { label: '6:24:12', ratio: { inhale: 6, hold: 24, exhale: 12 } },
  { label: '8:32:16', ratio: { inhale: 8, hold: 32, exhale: 16 } },
  { label: '16:64:32', ratio: { inhale: 16, hold: 64, exhale: 32 } },
];

export const VOICE_LANGUAGE_OPTIONS: ReadonlyArray<{
  id: VoiceLanguage;
  chipLabel: string;
  fullLabel: string;
}> = [
  { id: 'tamil', chipLabel: 'தமிழ் குரல் (Tamil)', fullLabel: 'தமிழ் குரல் (Tamil)' },
  { id: 'english', chipLabel: 'English Voice', fullLabel: 'English Voice' },
  { id: 'bilingual', chipLabel: 'தமிழ் + English', fullLabel: 'Bilingual (Tamil & English)' },
];

export const NOSTRIL_MODE_OPTIONS: ReadonlyArray<{
  id: NostrilMode;
  chipLabel: string;
  title: string;
  subtitle?: string;
}> = [
  {
    id: 'alternate',
    chipLabel: 'Alternate Nostril',
    title: 'Alternate Nostril (Nadi Shodhana)',
    subtitle: 'Left to Right & Right to Left',
  },
  {
    id: 'thirumandhiram',
    chipLabel: 'Thirumandhiram 568',
    title: 'Thirumandhiram 568',
    subtitle: 'Left Inhale (Vaamam) to Right Exhale (Pingalai)',
  },
  {
    id: 'both',
    chipLabel: 'Both Nostrils',
    title: 'Both Nostrils (Sama Vritti)',
  },
];

// O(1) pre-indexed lookup tables replacing repeated linear .find()/.some()/.findIndex() scans
export const THEME_BY_ID: Readonly<Record<ThemeMode, (typeof THEME_OPTIONS)[number]>> = {
  dark: THEME_OPTIONS[0],
  light: THEME_OPTIONS[1],
  abyss: THEME_OPTIONS[2],
  paper: THEME_OPTIONS[3],
};

export const SOUNDSCAPE_BY_ID: Readonly<
  Record<SoundscapeType, (typeof SOUNDSCAPE_OPTIONS)[number]>
> = {
  none: SOUNDSCAPE_OPTIONS[0],
  om: SOUNDSCAPE_OPTIONS[1],
  tanpura: SOUNDSCAPE_OPTIONS[2],
  rain: SOUNDSCAPE_OPTIONS[3],
};

export const VOICE_LANGUAGE_BY_ID: Readonly<
  Record<VoiceLanguage, (typeof VOICE_LANGUAGE_OPTIONS)[number]>
> = {
  tamil: VOICE_LANGUAGE_OPTIONS[0],
  english: VOICE_LANGUAGE_OPTIONS[1],
  bilingual: VOICE_LANGUAGE_OPTIONS[2],
};

export const NOSTRIL_MODE_BY_ID: Readonly<
  Record<NostrilMode, (typeof NOSTRIL_MODE_OPTIONS)[number]>
> = {
  alternate: NOSTRIL_MODE_OPTIONS[0],
  thirumandhiram: NOSTRIL_MODE_OPTIONS[1],
  both: NOSTRIL_MODE_OPTIONS[2],
};

export const RATIO_PRESET_INDEX_BY_LABEL: ReadonlyMap<string, number> = new Map(
  RATIO_PRESETS.map((preset, index) => [preset.label, index]),
);

export const DEFAULT_PREFERENCES: PracticePreferences = {
  theme: 'dark',
  ratio: { inhale: 4, hold: 16, exhale: 8 },
  rounds: 6,
  nostrilMode: 'alternate',
  matraPace: 1.0,
  voiceLanguage: 'tamil',
  sensory: {
    voice: true,
    chime: true,
    tick: true, // Every-second phase-tinted woodblock enabled by default
    vibrate: false,
  },
  soundscape: 'none',
  warmUpLadder: true,
  holdEndingChime: true,
  prepCountdown: true,
  zenMode: true,
};

export function formatRatioLabel(ratio: BreathRatio): string {
  return `${ratio.inhale}:${ratio.hold}:${ratio.exhale}`;
}

/**
 * Computes the effective ratio for a given round when Progressive Warm-Up Ladder is enabled.
 */
export function getEffectiveRoundRatio(
  target: BreathRatio,
  round: number,
  totalRounds: number,
  warmUpEnabled: boolean,
): { ratio: BreathRatio; isWarmUp: boolean } {
  if (!warmUpEnabled || totalRounds < 2 || target.inhale <= 4) {
    return { ratio: target, isWarmUp: false };
  }

  const warmUpRounds = totalRounds >= 4 ? 2 : 1;
  if (round > warmUpRounds) {
    return { ratio: target, isWarmUp: false };
  }

  const factor = round === 1 ? 0.5 : 0.75;
  const inhale = Math.max(3, Math.round(target.inhale * factor));
  const hold = Math.max(4, Math.round(target.hold * factor));
  const exhale = Math.max(4, Math.round(target.exhale * factor));

  return {
    ratio: { inhale, hold, exhale },
    isWarmUp: inhale !== target.inhale || hold !== target.hold || exhale !== target.exhale,
  };
}

/**
 * O(1) closed-form equivalent of summing getEffectiveRoundRatio across 1..totalRounds.
 */
export function estimateSessionSeconds(
  target: BreathRatio,
  totalRounds: number,
  matraPace: MatraPace,
  warmUpEnabled: boolean,
): number {
  if (totalRounds <= 0) return 1;

  const targetSum = target.inhale + target.hold + target.exhale;
  let totalCounts: number;

  if (!warmUpEnabled || totalRounds < 2 || target.inhale <= 4) {
    totalCounts = targetSum * totalRounds;
  } else {
    const warmUpRounds = totalRounds >= 4 ? 2 : 1;
    const r1Sum =
      Math.max(3, Math.round(target.inhale * 0.5)) +
      Math.max(4, Math.round(target.hold * 0.5)) +
      Math.max(4, Math.round(target.exhale * 0.5));
    const r2Sum =
      warmUpRounds === 2
        ? Math.max(3, Math.round(target.inhale * 0.75)) +
          Math.max(4, Math.round(target.hold * 0.75)) +
          Math.max(4, Math.round(target.exhale * 0.75))
        : 0;
    totalCounts = r1Sum + r2Sum + (totalRounds - warmUpRounds) * targetSum;
  }

  return Math.max(1, Math.round(totalCounts * matraPace));
}

// Frozen zero-allocation singletons for all 8 nostril flow states
const FLOW_IDLE: NostrilFlowState = Object.freeze({ left: 'idle', right: 'idle' });
const FLOW_HOLD: NostrilFlowState = Object.freeze({ left: 'hold', right: 'hold' });
const FLOW_BOTH_INHALE: NostrilFlowState = Object.freeze({ left: 'inhale', right: 'inhale' });
const FLOW_BOTH_EXHALE: NostrilFlowState = Object.freeze({ left: 'exhale', right: 'exhale' });
const FLOW_LEFT_INHALE: NostrilFlowState = Object.freeze({ left: 'inhale', right: 'idle' });
const FLOW_RIGHT_INHALE: NostrilFlowState = Object.freeze({ left: 'idle', right: 'inhale' });
const FLOW_LEFT_EXHALE: NostrilFlowState = Object.freeze({ left: 'exhale', right: 'idle' });
const FLOW_RIGHT_EXHALE: NostrilFlowState = Object.freeze({ left: 'idle', right: 'exhale' });

export function getNostrilFlowState(
  phase: ActivePhase,
  nostrilMode: NostrilMode,
  round: number,
): NostrilFlowState {
  if (phase === 'prep') return FLOW_IDLE;
  if (phase === 'hold') return FLOW_HOLD;
  if (nostrilMode === 'both') {
    return phase === 'inhale' ? FLOW_BOTH_INHALE : FLOW_BOTH_EXHALE;
  }
  if (nostrilMode === 'thirumandhiram') {
    return phase === 'inhale' ? FLOW_LEFT_INHALE : FLOW_RIGHT_EXHALE;
  }
  // alternate (Nadi Shodhana)
  const isEvenRound = (round & 1) === 0;
  if (phase === 'inhale') {
    return isEvenRound ? FLOW_RIGHT_INHALE : FLOW_LEFT_INHALE;
  }
  return isEvenRound ? FLOW_LEFT_EXHALE : FLOW_RIGHT_EXHALE;
}

// Frozen zero-allocation singletons for all 11 immutable phase metadata states
const META_PREP: PhaseMetadata = Object.freeze({
  label: 'தயாராகவும் • GET READY',
  labelTamil: 'தயாராகவும்',
  labelEnglish: 'GET READY',
  nostril: 'Settle posture & mudra',
  speechTamil: 'தயாராகவும்',
  speechEnglish: 'Get ready',
});

const META_INHALE_ALT_RIGHT: PhaseMetadata = Object.freeze({
  label: 'உள்ளிழுக்கவும் • INHALE',
  labelTamil: 'உள்ளிழுக்கவும்',
  labelEnglish: 'INHALE',
  nostril: 'வலது நாசி (Right Nostril)',
  speechTamil: 'வலது நாசியில் உள்ளிழுக்கவும்',
  speechEnglish: 'Inhale through right nostril',
});

const META_INHALE_ALT_LEFT: PhaseMetadata = Object.freeze({
  label: 'உள்ளிழுக்கவும் • INHALE',
  labelTamil: 'உள்ளிழுக்கவும்',
  labelEnglish: 'INHALE',
  nostril: 'இடது நாசி (Left Nostril)',
  speechTamil: 'இடது நாசியில் உள்ளிழுக்கவும்',
  speechEnglish: 'Inhale through left nostril',
});

const META_INHALE_THIRU: PhaseMetadata = Object.freeze({
  label: 'உள்ளிழுக்கவும் • INHALE',
  labelTamil: 'உள்ளிழுக்கவும்',
  labelEnglish: 'INHALE',
  nostril: 'வாமம் • Left Nostril',
  speechTamil: 'வாமம், இடது நாசியில் உள்ளிழுக்கவும்',
  speechEnglish: 'Inhale left nostril, Vaamam',
});

const META_INHALE_BOTH: PhaseMetadata = Object.freeze({
  label: 'உள்ளிழுக்கவும் • INHALE',
  labelTamil: 'உள்ளிழுக்கவும்',
  labelEnglish: 'INHALE',
  nostril: 'இரு நாசி (Both Nostrils)',
  speechTamil: 'இரு நாசியிலும் உள்ளிழுக்கவும்',
  speechEnglish: 'Inhale gently through both nostrils',
});

const META_HOLD_THIRU: PhaseMetadata = Object.freeze({
  label: 'நிறுத்தவும் • HOLD',
  labelTamil: 'நிறுத்தவும்',
  labelEnglish: 'HOLD',
  nostril: 'கும்பகம் • Retention',
  speechTamil: 'நிறுத்தவும், கும்பகம்',
  speechEnglish: 'Hold the breath',
});

const META_HOLD_STD: PhaseMetadata = Object.freeze({
  label: 'நிறுத்தவும் • HOLD',
  labelTamil: 'நிறுத்தவும்',
  labelEnglish: 'HOLD',
  nostril: 'உள் கும்பகம் (Retention)',
  speechTamil: 'நிறுத்தவும், கும்பகம்',
  speechEnglish: 'Hold the breath',
});

const META_EXHALE_ALT_LEFT: PhaseMetadata = Object.freeze({
  label: 'வெளிவிடவும் • EXHALE',
  labelTamil: 'வெளிவிடவும்',
  labelEnglish: 'EXHALE',
  nostril: 'இடது நாசி (Left Nostril)',
  speechTamil: 'இடது நாசியில் வெளிவிடவும்',
  speechEnglish: 'Exhale through left nostril',
});

const META_EXHALE_ALT_RIGHT: PhaseMetadata = Object.freeze({
  label: 'வெளிவிடவும் • EXHALE',
  labelTamil: 'வெளிவிடவும்',
  labelEnglish: 'EXHALE',
  nostril: 'வலது நாசி (Right Nostril)',
  speechTamil: 'வலது நாசியில் வெளிவிடவும்',
  speechEnglish: 'Exhale through right nostril',
});

const META_EXHALE_THIRU: PhaseMetadata = Object.freeze({
  label: 'வெளிவிடவும் • EXHALE',
  labelTamil: 'வெளிவிடவும்',
  labelEnglish: 'EXHALE',
  nostril: 'பிங்கலை • Right Nostril',
  speechTamil: 'பிங்கலை, வலது நாசியில் வெளிவிடவும்',
  speechEnglish: 'Exhale right nostril, Pingalai',
});

const META_EXHALE_BOTH: PhaseMetadata = Object.freeze({
  label: 'வெளிவிடவும் • EXHALE',
  labelTamil: 'வெளிவிடவும்',
  labelEnglish: 'EXHALE',
  nostril: 'இரு நாசி (Both Nostrils)',
  speechTamil: 'இரு நாசியிலும் வெளிவிடவும்',
  speechEnglish: 'Exhale smoothly through both nostrils',
});

export function getPhaseMetadata(
  phase: ActivePhase,
  nostrilMode: NostrilMode,
  round: number,
): PhaseMetadata {
  if (phase === 'prep') return META_PREP;
  if (phase === 'hold') {
    return nostrilMode === 'thirumandhiram' ? META_HOLD_THIRU : META_HOLD_STD;
  }

  const isEvenRound = (round & 1) === 0;

  if (phase === 'inhale') {
    if (nostrilMode === 'alternate') {
      return isEvenRound ? META_INHALE_ALT_RIGHT : META_INHALE_ALT_LEFT;
    }
    return nostrilMode === 'thirumandhiram' ? META_INHALE_THIRU : META_INHALE_BOTH;
  }

  // exhale
  if (nostrilMode === 'alternate') {
    return isEvenRound ? META_EXHALE_ALT_LEFT : META_EXHALE_ALT_RIGHT;
  }
  return nostrilMode === 'thirumandhiram' ? META_EXHALE_THIRU : META_EXHALE_BOTH;
}
