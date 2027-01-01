'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useUiStore } from '@/lib/stores/uiStore';

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);

  return (
    <div
      className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium shadow-xl border backdrop-blur-sm ${
              t.tone === 'danger'
                ? 'bg-[#2C1616]/95 border-[#E36B6B]/45 text-[#FFD9D9]'
                : t.tone === 'success'
                  ? 'bg-[#112F24]/95 border-[#63C996]/45 text-[#D8FBE7]'
                  : 'bg-[#112924]/95 border-[#DFB464]/35 text-[#F4EBDA]'
            }`}
          >
            <span className="leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="opacity-65 hover:opacity-100 shrink-0 transition-opacity"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
