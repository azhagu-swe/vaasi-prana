'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Moon, Palette, Sparkles, Sun } from 'lucide-react';
import type { ThemeMode } from '@/src/types/vaasi';
import { THEME_BY_ID, THEME_OPTIONS } from '@/src/types/vaasi';

interface ThemeSwitcherProps {
  theme: ThemeMode;
  onChange: (theme: ThemeMode) => void;
}

function renderThemeIcon(theme: ThemeMode) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  if (theme === 'light') return <Sun className={cls} strokeWidth={2} aria-hidden="true" />;
  if (theme === 'abyss') return <Sparkles className={cls} strokeWidth={2} aria-hidden="true" />;
  if (theme === 'paper') return <BookOpen className={cls} strokeWidth={2} aria-hidden="true" />;
  return <Moon className={cls} strokeWidth={2} aria-hidden="true" />;
}

export const ThemeSwitcher = memo(function ThemeSwitcher({
  theme,
  onChange,
}: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeTheme = THEME_BY_ID[theme] ?? THEME_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Color theme: ${activeTheme.label}. Switch between Dark, Light, Abyss, and Paper`}
        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 rounded-full bg-dark-slate text-on-surface-variant border border-outline-variant px-2.5 sm:px-3 py-1.5 font-body text-[12px] font-semibold transition-all duration-150 hover:text-on-surface hover:bg-surface-container-high active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold whitespace-nowrap"
      >
        {renderThemeIcon(theme)}
        <span className="hidden md:inline">{activeTheme.label}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose color theme"
          className="animate-backdrop-in absolute right-0 mt-2 z-40 w-56 rounded-[18px] bg-dark-slate border border-outline-variant p-1.5 shadow-2xl"
        >
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-body font-semibold text-on-surface-variant">
            <Palette className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Appearance</span>
          </div>

          <div className="flex flex-col gap-0.5">
            {THEME_OPTIONS.map((opt) => {
              const selected = opt.id === theme;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[42px] flex items-center justify-between gap-2.5 rounded-[12px] px-2.5 py-2 text-left transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-temple-gold ${
                    selected
                      ? 'bg-temple-gold-container text-on-temple-gold-container'
                      : 'text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {/* Dual swatch preview */}
                    <span
                      className="relative inline-flex items-center justify-center w-6 h-6 rounded-full border border-outline/60 shrink-0 overflow-hidden"
                      style={{ backgroundColor: opt.canvasSwatch }}
                      aria-hidden="true"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: opt.accentSwatch }}
                      />
                    </span>

                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-[13px] leading-[16px] font-semibold">
                        {opt.label}
                      </span>
                      <span className="font-body text-[11px] leading-[14px] opacity-75 truncate">
                        {opt.subtitle}
                      </span>
                    </div>
                  </div>

                  {selected && (
                    <Check
                      className="w-4 h-4 text-temple-gold shrink-0"
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
