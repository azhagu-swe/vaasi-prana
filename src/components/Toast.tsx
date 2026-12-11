'use client';

import { memo } from 'react';
import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export const Toast = memo(function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed top-4 sm:top-auto sm:bottom-6 left-1/2 z-50 flex items-center gap-2 rounded-full bg-surface-container-high/95 backdrop-blur-md border border-temple-gold/40 px-4 py-2.5 text-[12px] font-body font-semibold text-on-surface shadow-2xl pointer-events-none whitespace-nowrap"
    >
      <CheckCircle2 className="w-4 h-4 text-temple-gold shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
});
