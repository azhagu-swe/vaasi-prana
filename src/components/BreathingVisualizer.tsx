'use client';

import { memo, useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Circle } from 'lucide-react';
import type { ProgressListener, SecondsListener } from '@/src/hooks/useBreathingTimer';
import type {
  ActivePhase,
  BreathRatio,
  ChannelFlow,
  NostrilMode,
} from '@/src/types/vaasi';
import {
  formatRatioLabel,
  getNostrilFlowState,
  getPhaseMetadata,
} from '@/src/types/vaasi';

interface BreathingVisualizerProps {
  phase: ActivePhase;
  getSecondsLeft: () => number;
  subscribeSeconds: (listener: SecondsListener) => () => void;
  getProgress: () => number;
  subscribeProgress: (listener: ProgressListener) => () => void;
  isRunning: boolean;
  hasStarted: boolean;
  nostrilMode: NostrilMode;
  round: number;
  isWarmUpRound: boolean;
  effectiveRatio: BreathRatio;
}

const RADIUS = 109;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const PHASE_VISUALS: Readonly<
  Record<
    ActivePhase,
    {
      border: string;
      outerRing: string;
      middleRing: string;
      tagColor: string;
      auraGlow: string;
      strokeColor: string;
    }
  >
> = {
  inhale: {
    border: 'border-celestial-cyan/75',
    outerRing: 'border-celestial-cyan/22 bg-celestial-cyan/5',
    middleRing: 'border-celestial-cyan/30',
    tagColor: 'text-celestial-cyan',
    auraGlow: 'aura-core-inhale',
    strokeColor: 'var(--vp-cyan)',
  },
  hold: {
    border: 'border-temple-gold/80',
    outerRing: 'border-temple-gold/22 bg-temple-gold/6',
    middleRing: 'border-temple-gold/30',
    tagColor: 'text-temple-gold',
    auraGlow: 'aura-core-hold',
    strokeColor: 'var(--vp-gold)',
  },
  prep: {
    border: 'border-temple-gold/80',
    outerRing: 'border-temple-gold/22 bg-temple-gold/6',
    middleRing: 'border-temple-gold/30',
    tagColor: 'text-temple-gold',
    auraGlow: 'aura-core-prep',
    strokeColor: 'var(--vp-gold)',
  },
  exhale: {
    border: 'border-emerald-sage/75',
    outerRing: 'border-emerald-sage/22 bg-emerald-sage/5',
    middleRing: 'border-emerald-sage/30',
    tagColor: 'text-emerald-sage',
    auraGlow: 'aura-core-exhale',
    strokeColor: 'var(--vp-sage)',
  },
};

const CHANNEL_TONE: Readonly<Record<ChannelFlow, string>> = {
  inhale: 'bg-celestial-cyan-container/80 text-celestial-cyan border-celestial-cyan/60',
  hold: 'bg-temple-gold-container/80 text-temple-gold border-temple-gold/60',
  exhale: 'bg-emerald-sage-container/80 text-emerald-sage border-emerald-sage/60',
  idle: 'bg-dark-slate/70 text-on-surface-variant/65 border-outline-variant/60',
};

const ChannelBadge = memo(function ChannelBadge({
  side,
  tamilLabel,
  flow,
}: {
  side: 'L' | 'R';
  tamilLabel: string;
  flow: ChannelFlow;
}) {
  const isActive = flow !== 'idle';
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-display font-semibold transition duration-300 ${CHANNEL_TONE[flow]} ${
        isActive ? 'scale-105 shadow-sm' : 'opacity-60'
      }`}
    >
      <span>{side}</span>
      <span className="font-body text-[10px] opacity-85">{tamilLabel}</span>
      {flow === 'inhale' && <ArrowUp className="w-3 h-3" strokeWidth={2.4} aria-hidden="true" />}
      {flow === 'exhale' && <ArrowDown className="w-3 h-3" strokeWidth={2.4} aria-hidden="true" />}
      {flow === 'hold' && <Circle className="w-2.5 h-2.5 fill-current" aria-hidden="true" />}
    </div>
  );
});

function computeRingScales(
  hasStarted: boolean,
  phase: ActivePhase,
  progress: number,
): { core: number; middle: number; outer: number } {
  if (!hasStarted) {
    return { core: 1, middle: 1, outer: 1 };
  }
  if (phase === 'prep') {
    return { core: 0.96, middle: 0.96, outer: 0.96 };
  }
  if (phase === 'inhale') {
    return {
      core: 0.93 + progress * 0.11,
      middle: 0.95 + progress * 0.09,
      outer: 0.94 + progress * 0.1,
    };
  }
  if (phase === 'hold') {
    return { core: 1.04, middle: 1.04, outer: 1.04 };
  }
  return {
    core: 1.04 - progress * 0.11,
    middle: 1.04 - progress * 0.09,
    outer: 1.04 - progress * 0.1,
  };
}

function formatCountdown(seconds: number): string {
  const clamped = seconds > 0 ? seconds : 0;
  return clamped < 10 ? `0${clamped}` : String(clamped);
}

export const BreathingVisualizer = memo(function BreathingVisualizer({
  phase,
  getSecondsLeft,
  subscribeSeconds,
  getProgress,
  subscribeProgress,
  isRunning,
  hasStarted,
  nostrilMode,
  round,
  isWarmUpRound,
  effectiveRatio,
}: BreathingVisualizerProps) {
  const outerRingRef = useRef<HTMLDivElement | null>(null);
  const middleRingRef = useRef<HTMLDivElement | null>(null);
  const coreRingRef = useRef<HTMLDivElement | null>(null);
  const progressCircleRef = useRef<SVGCircleElement | null>(null);
  const countdownRef = useRef<HTMLSpanElement | null>(null);
  const lastDashIntRef = useRef(-1);
  const lastScaleModeRef = useRef<'idle' | 'prep' | 'hold' | 'dyn'>('idle');
  const lastDynamicIntRef = useRef(-1);

  const meta = getPhaseMetadata(phase, nostrilMode, round);
  const flow = getNostrilFlowState(phase, nostrilMode, round);
  const visuals = PHASE_VISUALS[phase];

  // Direct DOM text mutation for per-second countdown (0 React re-renders per beat)
  useEffect(() => {
    const updateCountdown = (seconds: number) => {
      const el = countdownRef.current;
      if (!el) return;
      el.textContent = formatCountdown(seconds);
    };
    updateCountdown(getSecondsLeft());
    return subscribeSeconds(updateCountdown);
  }, [getSecondsLeft, subscribeSeconds]);

  // Apply continuous 60fps ring scaling + SVG arc offset directly to DOM nodes (0 React re-renders/frame)
  useEffect(() => {
    const applyVisualProgress = (progress: number, currentPhase: ActivePhase) => {
      const clamped = progress < 0 ? 0 : progress > 1 ? 1 : progress;

      const circleEl = progressCircleRef.current;
      if (circleEl) {
        const dashOffset = hasStarted ? CIRCUMFERENCE * (1 - clamped) : CIRCUMFERENCE;
        const dashInt = Math.round(dashOffset * 100);
        if (dashInt !== lastDashIntRef.current) {
          lastDashIntRef.current = dashInt;
          circleEl.style.strokeDashoffset = (dashInt / 100).toFixed(2);
        }
      }

      const outerEl = outerRingRef.current;
      const middleEl = middleRingRef.current;
      const coreEl = coreRingRef.current;

      if (!hasStarted) {
        if (lastScaleModeRef.current !== 'idle') {
          lastScaleModeRef.current = 'idle';
          lastDynamicIntRef.current = -1;
          if (outerEl) outerEl.style.transform = '';
          if (middleEl) middleEl.style.transform = '';
          if (coreEl) coreEl.style.transform = 'scale(1)';
        }
        return;
      }

      if (currentPhase === 'prep') {
        if (lastScaleModeRef.current !== 'prep') {
          lastScaleModeRef.current = 'prep';
          lastDynamicIntRef.current = -1;
          if (outerEl) outerEl.style.transform = 'scale(0.9600)';
          if (middleEl) middleEl.style.transform = 'scale(0.9600)';
          if (coreEl) coreEl.style.transform = 'scale(0.9600)';
        }
        return;
      }

      if (currentPhase === 'hold') {
        if (lastScaleModeRef.current !== 'hold') {
          lastScaleModeRef.current = 'hold';
          lastDynamicIntRef.current = -1;
          if (outerEl) outerEl.style.transform = 'scale(1.0400)';
          if (middleEl) middleEl.style.transform = 'scale(1.0400)';
          if (coreEl) coreEl.style.transform = 'scale(1.0400)';
        }
        return;
      }

      // Dynamic inhale / exhale scaling: quantize once to eliminate per-frame object + multi-string allocations
      const progressInt = Math.round(clamped * 10000);
      const combinedKey = (currentPhase === 'inhale' ? 100000 : 200000) + progressInt;
      if (lastScaleModeRef.current === 'dyn' && combinedKey === lastDynamicIntRef.current) {
        return;
      }
      lastScaleModeRef.current = 'dyn';
      lastDynamicIntRef.current = combinedKey;

      const q = progressInt / 10000;
      const core = currentPhase === 'inhale' ? 0.93 + q * 0.11 : 1.04 - q * 0.11;
      const middle = currentPhase === 'inhale' ? 0.95 + q * 0.09 : 1.04 - q * 0.09;
      const outer = currentPhase === 'inhale' ? 0.94 + q * 0.1 : 1.04 - q * 0.1;

      if (outerEl) outerEl.style.transform = `scale(${outer.toFixed(4)})`;
      if (middleEl) middleEl.style.transform = `scale(${middle.toFixed(4)})`;
      if (coreEl) coreEl.style.transform = `scale(${core.toFixed(4)})`;
    };

    applyVisualProgress(getProgress(), phase);
    return subscribeProgress(applyVisualProgress);
  }, [getProgress, hasStarted, phase, subscribeProgress]);

  const initialProgress = hasStarted ? getProgress() : 0;
  const initialScales = computeRingScales(hasStarted, phase, initialProgress);
  const initialDashOffset = hasStarted
    ? CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, initialProgress)))
    : CIRCUMFERENCE;
  const initialCountdown = formatCountdown(getSecondsLeft());

  return (
    <div className="breathing-stage relative flex flex-col items-center justify-center gap-3">
      {/* Visual Left (Ida) / Right (Pingala) Nostril Flow Indicator */}
      <div
        aria-label={`Nostril flow: Left ${flow.left}, Right ${flow.right}`}
        className="flex items-center justify-center gap-2.5"
      >
        <ChannelBadge side="L" tamilLabel="இடது" flow={flow.left} />
        <span className="text-[11px] font-display text-on-surface-variant/60" aria-hidden="true">
          ••
        </span>
        <ChannelBadge side="R" tamilLabel="வலது" flow={flow.right} />
      </div>

      <div className="relative flex items-center justify-center w-72 h-72 sm:w-80 sm:h-80 lg:w-[356px] lg:h-[356px]">
        {/* Outer concentric ripple */}
        <div
          ref={outerRingRef}
          style={hasStarted ? { transform: `scale(${initialScales.outer.toFixed(4)})` } : undefined}
          className={`breathing-ring-gpu absolute inset-0 rounded-full border pointer-events-none transition-[border-color,background-color] duration-300 ease-out ${visuals.outerRing} ${!hasStarted ? 'animate-breath' : ''}`}
          aria-hidden="true"
        />

        {/* Middle concentric ripple */}
        <div
          ref={middleRingRef}
          style={hasStarted ? { transform: `scale(${initialScales.middle.toFixed(4)})` } : undefined}
          className={`breathing-ring-gpu aura-ripple-1 absolute inset-4 sm:inset-5 rounded-full border bg-dark-slate/45 pointer-events-none transition-[border-color] duration-300 ease-out ${visuals.middleRing}`}
          aria-hidden="true"
        />

        {/* Inner glowing aura ring with smooth phase scale */}
        <div
          ref={coreRingRef}
          style={{ transform: `scale(${initialScales.core.toFixed(4)})` }}
          className={`breathing-ring-gpu relative flex flex-col items-center justify-center w-56 h-56 sm:w-64 sm:h-64 lg:w-72 lg:h-72 rounded-full border-2 bg-dark-slate/95 px-4 text-center transition-[border-color,box-shadow,background-color] duration-300 ease-out ${visuals.border} ${visuals.auraGlow}`}
        >
          {/* SVG circular progress arc */}
          <svg
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            viewBox="0 0 224 224"
            aria-hidden="true"
          >
            <circle
              ref={progressCircleRef}
              cx="112"
              cy="112"
              r={RADIUS}
              fill="none"
              stroke={visuals.strokeColor}
              strokeOpacity="0.92"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              style={{ strokeDashoffset: initialDashOffset }}
              className="transition-[stroke] duration-300"
            />
          </svg>

          {/* Clean two-tier Tamil + English phase stack */}
          <div className="flex flex-col items-center gap-0.5">
            <span className="font-body text-[15px] lg:text-[16px] leading-[20px] font-bold text-on-surface">
              {meta.labelTamil}
            </span>
            <span
              className={`font-display text-[11px] leading-[14px] font-bold tracking-[0.2em] ${visuals.tagColor}`}
            >
              {meta.labelEnglish}
            </span>
          </div>

          <span className="font-body text-[12px] leading-[16px] font-semibold text-temple-gold mt-1.5 max-w-[196px] truncate">
            {meta.nostril}
          </span>

          <span
            ref={countdownRef}
            aria-live="off"
            className="font-display text-[56px] lg:text-[64px] leading-[60px] lg:leading-[68px] tracking-[-1.5px] font-bold text-on-surface tabular-nums mt-1"
          >
            {initialCountdown}
          </span>

          {hasStarted && !isRunning ? (
            <span className="font-display text-[11px] leading-[14px] tracking-wider uppercase text-on-surface-variant mt-1">
              Paused
            </span>
          ) : phase !== 'prep' && isWarmUpRound ? (
            <span className="font-display text-[11px] leading-[14px] text-celestial-cyan tabular-nums mt-1">
              Warm-up {formatRatioLabel(effectiveRatio)}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
});
