import React, { useEffect } from 'react';
import { motion } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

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
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-emerald-950 text-white px-6 py-12 overflow-hidden"
      role="status"
      aria-label="جاري تحميل تطبيق طازج"
    >
      {/* Subtle architectural radial lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(16,185,129,0.22),transparent_62%)]"
      />

      <div className="h-8" />

      {/* Center Brand Mark */}
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <div className="w-24 h-24 rounded-3xl bg-white/10 border border-white/15 backdrop-blur-md flex items-center justify-center shadow-2xl mb-6">
          <svg
            viewBox="0 0 64 64"
            fill="none"
            className="w-12 h-12 text-emerald-300"
            aria-hidden="true"
          >
            <path
              d="M32 10C21.5 10 13 18.5 13 29C13 38.2 19.6 45.9 28.4 47.6C29.6 47.8 30.8 48 32 48C42.5 48 51 39.5 51 29C51 23.4 48.6 18.4 44.7 14.9"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M32 54V30M32 30C32 23.4 37.4 18 44 18C44 24.6 38.6 30 32 30ZM32 35C27 35 23 31 23 26C28 26 32 30 32 35Z"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
          طازج
        </h1>
        <p className="text-base sm:text-lg text-emerald-100/90 mt-2.5 font-medium tracking-wide">
          نقرب الجودة إليك
        </p>
      </motion.div>

      {/* Bottom 3-Second Progress Indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="relative z-10 w-full max-w-[220px] flex flex-col items-center gap-3 pb-safe"
      >
        <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: durationMs / 1000, ease: 'linear' }}
            style={{ transformOrigin: 'right center' }}
            className="h-full w-full bg-emerald-400 rounded-full"
          />
        </div>
        <span className="text-xs text-emerald-200/75">
          سوق الدواجن الطازجة الأول
        </span>
      </motion.div>
    </div>
  );
};
