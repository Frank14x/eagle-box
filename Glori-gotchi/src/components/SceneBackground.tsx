import { AnimatePresence, motion } from 'framer-motion';
import type { SceneInfo } from '../types/game';
import { SafeImage } from './SafeImage';

export function SceneBackground({ scene }: { scene: SceneInfo }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <AnimatePresence initial={false}>
        <motion.div
          key={scene.id}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        >
          <SafeImage
            src={scene.image}
            alt={scene.label}
            className="h-full w-full object-cover"
            fallback={<SceneFallback scene={scene} />}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function SceneFallback({ scene }: { scene: SceneInfo }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2" style={{ background: scene.gradient }}>
      <span className="text-6xl drop-shadow-sm">{scene.emoji}</span>
      <span className="rounded-full bg-white/60 px-3 py-1 text-xs font-bold text-ink">
        {scene.label} · falta {scene.image.split('/').pop()}
      </span>
    </div>
  );
}