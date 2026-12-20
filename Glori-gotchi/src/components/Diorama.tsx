import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';
import { SCENES } from '../data/scenes';
import type { Bubble } from '../hooks/useGlorigotchi';
import type { Burst, Pose, SceneId } from '../types/game';
import { GloriSprite } from './GloriSprite';
import { NightOverlay } from './NightOverlay';
import { SceneBackground } from './SceneBackground';
import { SceneSwitcher } from './SceneSwitcher';
import { SpeechBubble } from './SpeechBubble';

interface DioramaProps {
  scene: SceneId;
  pose: Pose;
  sleeping: boolean;
  bubble: Bubble | null;
  bursts: Burst[];
  onTap: () => void;
  onSceneChange: (scene: SceneId) => void;
}

export function Diorama({ scene, pose, sleeping, bubble, bursts, onTap, onSceneChange }: DioramaProps) {
  return (
    <section className="relative h-full w-full overflow-hidden rounded-[2rem] border-4 border-wood-light bg-wood-light shadow-inner">
      <SceneBackground scene={SCENES[scene]} />
      <NightOverlay visible={sleeping} />

      <div className="absolute inset-x-0 bottom-[4%] z-[2] flex justify-center">
        <GloriSprite pose={pose} onTap={onTap} />
      </div>

      <SpeechBubble bubble={bubble} />

      <AnimatePresence>
        {bursts.map((b) => (
          <motion.span
            key={b.id}
            initial={{ opacity: 1, y: 0, scale: 0.6 }}
            animate={{ opacity: 0, y: -170, scale: 1.2, x: [0, 10, -10, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
            className="pointer-events-none absolute bottom-[40%] z-[4] -translate-x-1/2"
            style={{ left: `${b.left}%` }}
          >
            {b.kind === 'heart' ? (
              <Heart size={28} className="fill-petal text-petal-deep" />
            ) : (
              <Sparkles size={24} className="text-amber-400" />
            )}
          </motion.span>
        ))}
      </AnimatePresence>

      <SceneSwitcher scene={scene} onChange={onSceneChange} />
    </section>
  );
}