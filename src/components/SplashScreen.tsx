import React, { useEffect } from 'react';
import { motion } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

const SPLASH_IMAGE_URL = '/assets/aistudio/image_03d335c2.png';

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  durationMs = 3000,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [onComplete, durationMs]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center bg-[#014620] overflow-hidden select-none"
      role="status"
      aria-label="جاري تحميل تطبيق طازج"
    >
      {/* Atmospheric blurred fill visible only on tablets/desktop wider than phone ratio */}
      <img
        src={SPLASH_IMAGE_URL}
        alt=""
        aria-hidden="true"
        className="hidden md:block pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-90"
      />
      <div
        aria-hidden="true"
        className="hidden md:block pointer-events-none absolute inset-0 bg-gradient-to-b from-sky-900/15 via-transparent to-[#01391b]/55"
      />

      {/* Full-bleed edge-to-edge stage on phones (exact object-cover + bottom-anchored math),
          clean centered portrait frame on tablets/desktop. Because the artwork and overlay share
          this exact 852:1846 box, the animated spinner always hides the static one pixel-for-pixel. */}
      <motion.div
        initial={{ opacity: 0.94, scale: 1.015 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 shrink-0 w-[max(100vw,calc(100dvh*852/1846))] md:w-[min(100vw,calc(100dvh*852/1846))] aspect-[852/1846] md:shadow-2xl overflow-hidden"
      >
        <img
          src={SPLASH_IMAGE_URL}
          alt="طازج — نجمع المحلات ... نقرب الخيارات"
          className="w-full h-full object-cover block"
          draggable={false}
        />

        {/* Seamless dark emerald patch hiding the static spinner/text baked into the bottom wave */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[32%] right-[32%] top-[89.2%] bottom-[2.4%] rounded-full bg-gradient-to-b from-[#02642b] via-[#025726] to-[#024d23] blur-[3px]"
        />

        {/* Live animated loading spinner + Arabic status text + 3s progress bar */}
        <div className="absolute left-[20%] right-[20%] top-[89%] bottom-[1.8%] flex flex-col items-center justify-center gap-1.5 pb-[env(safe-area-inset-bottom)]">
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center">
            <svg
              viewBox="0 0 48 48"
              className="w-full h-full animate-spin"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="tazajSplashSpinnerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#A3E635" />
                  <stop offset="100%" stopColor="#166534" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <circle
                cx="24"
                cy="24"
                r="19"
                fill="none"
                stroke="#14532D"
                strokeOpacity="0.55"
                strokeWidth="4"
              />
              <circle
                cx="24"
                cy="24"
                r="19"
                fill="none"
                stroke="url(#tazajSplashSpinnerGrad)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="82 120"
              />
            </svg>
          </div>

          <div
            className="flex items-center justify-center text-sm sm:text-base font-semibold text-white tracking-wide drop-shadow-sm"
            dir="rtl"
          >
            <span>جاري التحميل</span>
            <span className="inline-flex mr-0.5 w-4 justify-start" aria-hidden="true">
              {[0, 0.22, 0.44].map((delay, idx) => (
                <motion.span
                  key={idx}
                  initial={{ opacity: 0.2 }}
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{
                    duration: 1.1,
                    repeat: Infinity,
                    delay,
                    ease: 'easeInOut',
                  }}
                >
                  .
                </motion.span>
              ))}
            </span>
          </div>

          <div className="w-32 max-w-[78%] h-1 rounded-full bg-white/20 overflow-hidden mt-0.5">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: durationMs / 1000, ease: 'linear' }}
              className="h-full w-full origin-right rounded-full bg-gradient-to-l from-white via-lime-300 to-emerald-400"
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
};
