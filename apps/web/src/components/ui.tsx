'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';

/** Custom geometric brand emblem unique to Be Coming (replaces stock sparkles). */
export function BeComingMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="14" width="4.5" height="7" rx="1" fill="currentColor" opacity="0.45" />
      <rect x="9.75" y="9" width="4.5" height="12" rx="1" fill="currentColor" opacity="0.72" />
      <rect x="16.5" y="5" width="4.5" height="16" rx="1" fill="currentColor" />
      <circle cx="18.75" cy="2.5" r="1.35" fill="currentColor" />
    </svg>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`min-w-0 rounded-lg border border-borderSubtle bg-surface p-4 transition-colors sm:p-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function IconBadge({
  children,
}: {
  children: React.ReactNode;
  tone?: 'accent' | 'emerald' | 'cyan' | 'amber';
}) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center text-muted">
      {children}
    </span>
  );
}

export function CompletionRing({
  value,
  size = 76,
  strokeWidth = 6,
  label,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const reduced = useReducedMotion();
  const clamped = Math.min(100, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-elevated"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={reduced ? { strokeDashoffset: offset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduced ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="text-accent"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-en text-sm font-bold text-ink tabular-nums">{clamped}%</span>
        {label && <span className="text-[9px] font-medium text-muted">{label}</span>}
      </div>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  layoutId,
  value,
  onChange,
  options,
}: {
  layoutId: string;
  value: T;
  onChange: (val: T) => void;
  options: Array<{ value: T; label: string; icon?: React.ReactNode }>;
}) {
  const reduced = useReducedMotion();
  return (
    <div
      className="grid gap-1 rounded-md border border-borderSubtle bg-elevated p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative flex min-w-0 items-center justify-center rounded px-1.5 py-2 text-[11px] font-semibold transition-colors sm:px-2 sm:text-xs ${
              active ? 'text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {active && (
              <motion.span
                layoutId={reduced ? undefined : layoutId}
                transition={{ duration: reduced ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 rounded border border-borderSubtle bg-surface"
              />
            )}
            <span className="relative z-10 flex min-w-0 items-center justify-center gap-1">
              {opt.icon && <span className="shrink-0">{opt.icon}</span>}
              <span className="truncate">{opt.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  colorClass = 'bg-accent',
}: {
  value: number;
  max: number;
  colorClass?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded bg-elevated">
      <div
        className={`h-full rounded transition-all duration-300 ease-out ${colorClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'accent' | 'emerald' | 'amber';
}) {
  const styles = {
    neutral: 'bg-elevated text-muted border-borderSubtle',
    accent: 'bg-accent/10 text-accent border-borderSubtle',
    emerald: 'bg-emeraldTech/10 text-emeraldTech border-borderSubtle',
    amber: 'bg-amberTech/10 text-amberTech border-borderSubtle',
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${styles}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
}) {
  const styles = {
    primary: 'bg-accent text-white hover:opacity-90',
    secondary: 'bg-elevated text-ink hover:bg-borderSubtle border border-borderSubtle',
    ghost: 'text-muted hover:text-ink hover:bg-elevated',
    danger:
      'bg-red-500/10 text-red-700 dark:text-red-400 hover:bg-red-500/15 border border-borderSubtle',
  }[variant];

  return (
    <button
      {...props}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Portal modal for overlays & menus (keeps subtle shadow only on overlays).
 */
export function PortalModal({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-lg border border-borderSubtle bg-surface p-5 shadow-xl ${maxWidthClass}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
