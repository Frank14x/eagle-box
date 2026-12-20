import { AnimatePresence, motion } from 'framer-motion';
import type { Bubble } from '../hooks/useGlorigotchi';

export function SpeechBubble({ bubble }: { bubble: Bubble | null }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[14%] z-[3] flex justify-center px-6">
      <AnimatePresence mode="wait">
        {bubble && (
          <motion.div
            key={bubble.id}
            initial={{ opacity: 0, y: 8, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="relative max-w-[85%] rounded-3xl bg-white px-4 py-2.5 text-center text-sm font-bold text-ink shadow-lg"
          >
            {bubble.text}
            <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}