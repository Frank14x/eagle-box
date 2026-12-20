import { AnimatePresence, motion } from 'framer-motion';

const STARS = [
  { top: '8%', left: '12%', delay: 0 },
  { top: '14%', left: '78%', delay: 0.6 },
  { top: '24%', left: '30%', delay: 1.2 },
  { top: '6%', left: '52%', delay: 0.3 },
  { top: '32%', left: '88%', delay: 1.8 },
  { top: '20%', left: '66%', delay: 0.9 },
  { top: '38%', left: '8%', delay: 2.1 },
  { top: '44%', left: '48%', delay: 1.5 },
  { top: '4%', left: '92%', delay: 2.4 },
  { top: '30%', left: '20%', delay: 0.4 },
];

export function NightOverlay({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="night"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2 }}
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-night/75 via-[#3B3778]/55 to-[#8E6A8F]/35"
        >
          {STARS.map((star, i) => (
            <motion.span
              key={i}
              className="absolute h-1.5 w-1.5 rounded-full bg-honey shadow-[0_0_8px_3px_rgba(255,231,168,0.6)]"
              style={{ top: star.top, left: star.left }}
              animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.2, 0.8] }}
              transition={{ duration: 3 + (i % 3), repeat: Infinity, delay: star.delay, ease: 'easeInOut' }}
            />
          ))}
          <motion.span
            className="absolute right-6 top-16 text-3xl"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            🌙
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}