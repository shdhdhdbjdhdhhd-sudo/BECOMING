'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bot, ChevronDown, Pause, Play, X } from 'lucide-react';
import { useLocale } from './providers';

export type CompanionMode = 'treadmill' | 'pushups' | 'workout' | 'diet' | 'coach';

const MODES: CompanionMode[] = ['treadmill', 'pushups', 'workout', 'diet', 'coach'];

const MODE_CONFIG: Record<
  CompanionMode,
  {
    frames: [string, string];
    frameMs: number;
    ar: string;
    en: string;
    tipAr: string;
    tipEn: string;
  }
> = {
  treadmill: {
    frames: ['/avatar/sayed-treadmill-f1.png', '/avatar/sayed-treadmill-f2.png'],
    frameMs: 260,
    ar: 'جري خفيف على المشاية',
    en: 'Treadmill Pace',
    tipAr: 'خطوة ثابتة بتحرق دهون من غير ما تجهد النفس.',
    tipEn: 'Steady pace burns fat without overstraining breath.',
  },
  pushups: {
    frames: ['/avatar/sayed-pushup-f1.png', '/avatar/sayed-pushup-f2.png'],
    frameMs: 550,
    ar: 'تمارين الضغط',
    en: 'Push-ups',
    tipAr: 'انزل ببطء واطلع بثبات — كل عدة بتقوّي صدرك وذراعيك.',
    tipEn: 'Lower slowly and press steady for upper-body strength.',
  },
  workout: {
    frames: ['/avatar/sayed-workout-f1.png', '/avatar/sayed-workout-f2.png'],
    frameMs: 550,
    ar: 'تمارين مقاومة',
    en: 'Strength Training',
    tipAr: 'المقاومة بتحافظ على العضلات وترفع الحرق اليومي.',
    tipEn: 'Resistance training protects muscle and metabolism.',
  },
  diet: {
    frames: ['/avatar/sayed-diet-f1.png', '/avatar/sayed-diet-f2.png'],
    frameMs: 750,
    ar: 'وجبات ومياه',
    en: 'Meals & Hydration',
    tipAr: 'بلاش تجويع — كمل بروتينك واشرب مياه بانتظام.',
    tipEn: 'Avoid extreme restriction — hit your protein and water.',
  },
  coach: {
    frames: ['/avatar/sayed-coach-f1.png', '/avatar/sayed-coach-f2.png'],
    frameMs: 650,
    ar: 'المساعد الشخصي',
    en: 'Personal Coach',
    tipAr: 'اسألني عن سعراتك، أكلك، أو خطة يومك في أي وقت.',
    tipEn: 'Ask anytime to log meals, water, or review progress.',
  },
};

export function BeComingCompanion() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const prefersReduced = useReducedMotion();

  const [modeIndex, setModeIndex] = useState(0);
  const [frameIndex, setFrameIndex] = useState<0 | 1>(0);
  const [minimized, setMinimized] = useState(false);
  const [paused, setPaused] = useState(false);
  const [bubbleOpen, setBubbleOpen] = useState(false);

  const isStatic = paused || Boolean(prefersReduced);

  // Preload 2-frame sprite assets across modes
  useEffect(() => {
    Object.values(MODE_CONFIG).forEach((cfg) => {
      cfg.frames.forEach((src) => {
        const img = new window.Image();
        img.src = src;
      });
    });
  }, []);

  // Sync starting pose to the current page context
  useEffect(() => {
    if (pathname.includes('/nutrition')) setModeIndex(MODES.indexOf('diet'));
    else if (pathname.includes('/workouts')) setModeIndex(MODES.indexOf('pushups'));
    else if (pathname.includes('/health')) setModeIndex(MODES.indexOf('treadmill'));
    else if (pathname.includes('/ai')) setModeIndex(MODES.indexOf('coach'));
  }, [pathname]);

  // Auto-cycle every 10 seconds across poses
  useEffect(() => {
    if (isStatic) return;
    const timer = setInterval(() => {
      setModeIndex((prev) => (prev + 1) % MODES.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [isStatic]);

  const mode = MODES[modeIndex];
  const info = MODE_CONFIG[mode];
  const isAiPage = pathname.includes('/ai');
  const cornerPositionClass = isAiPage
    ? 'bottom-[8.5rem] end-2.5 md:bottom-24 md:end-6'
    : 'bottom-[4.25rem] end-2.5 md:bottom-5 md:end-6';

  // 2-frame sprite alternation for active pose
  useEffect(() => {
    if (isStatic || minimized) return;
    setFrameIndex(0);
    const frameTimer = setInterval(() => {
      setFrameIndex((prev) => (prev === 0 ? 1 : 0));
    }, info.frameMs);
    return () => clearInterval(frameTimer);
  }, [isStatic, minimized, mode, info.frameMs]);

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        aria-label={locale === 'ar' ? 'إظهار شخصية المساعد' : 'Show companion'}
        className={`fixed z-30 flex items-center gap-2 rounded-md border border-borderSubtle bg-surface p-1.5 pe-3 transition-colors hover:bg-elevated ${cornerPositionClass}`}
      >
        <img
          src="/avatar/sayed-bitmoji.jpg"
          alt="Sayed Coach"
          className="h-8 w-8 rounded object-cover"
        />
        <span className="text-xs font-semibold text-ink">
          {locale === 'ar' ? 'شخصيتي' : 'Coach'}
        </span>
      </button>
    );
  }

  return (
    <div
      className={`pointer-events-none fixed z-30 flex flex-col items-end gap-2 ${cornerPositionClass}`}
    >
      {/* Floating Coaching Speech Overlay (shadow allowed for overlay) */}
      <AnimatePresence>
        {bubbleOpen && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-auto w-[calc(100vw-1.5rem)] max-w-[16.5rem] rounded-lg border border-borderSubtle bg-surface p-3.5 shadow-lg"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-bold text-accent">
                {locale === 'ar' ? info.ar : info.en}
              </span>
              <button
                type="button"
                onClick={() => setBubbleOpen(false)}
                className="rounded p-0.5 text-muted hover:text-ink"
                aria-label="Close tip"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-ink">
              {locale === 'ar' ? info.tipAr : info.tipEn}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setModeIndex((i) => (i + 1) % MODES.length)}
                className="rounded-md border border-borderSubtle bg-elevated px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:bg-borderSubtle"
              >
                {locale === 'ar' ? 'تغيير الحركة' : 'Next Pose'}
              </button>
              <Link
                href="/ai"
                onClick={() => setBubbleOpen(false)}
                className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-90"
              >
                <Bot className="h-3 w-3" />
                {locale === 'ar' ? 'اسأل المساعد' : 'Ask AI'}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Character Sticker Stage (clean, solid labels, no blur orbs or emojis) */}
      <div className="pointer-events-auto group relative flex flex-col items-center">
        <div className="absolute -top-2 end-0 z-20 flex gap-1 opacity-85 transition-opacity md:opacity-0 md:group-hover:opacity-100">
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? 'Play animation' : 'Pause animation'}
            className="rounded-md border border-borderSubtle bg-surface p-1 text-muted hover:text-ink"
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label={locale === 'ar' ? 'تصغير الشخصية' : 'Minimize companion'}
            className="rounded-md border border-borderSubtle bg-surface p-1 text-muted hover:text-ink"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setBubbleOpen((v) => !v);
            setModeIndex((i) => (i + 1) % MODES.length);
          }}
          className="relative flex cursor-pointer flex-col items-center"
          title={locale === 'ar' ? 'اضغط للتفاعل مع شخصيتك' : 'Click to interact'}
        >
          <img
            src={info.frames[frameIndex]}
            alt={locale === 'ar' ? info.ar : info.en}
            draggable={false}
            className={`${
              mode === 'pushups' ? 'h-14 sm:h-18 md:h-28' : 'h-16 sm:h-20 md:h-32'
            } w-auto select-none object-contain`}
          />

          <span className="mt-0.5 rounded-md border border-borderSubtle bg-surface px-2 py-0.5 text-[9px] font-semibold text-ink sm:px-2.5 sm:text-[10px]">
            {locale === 'ar' ? info.ar : info.en}
          </span>
        </button>
      </div>
    </div>
  );
}
