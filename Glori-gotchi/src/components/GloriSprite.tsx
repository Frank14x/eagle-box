import { motion, useAnimationControls, type TargetAndTransition } from 'framer-motion';
import { GLORI_SPRITES, POSE_EMOJI } from '../data/assets';
import type { Pose } from '../types/game';
import { SafeImage } from './SafeImage';

const POSE_MOTION: Record<Pose, TargetAndTransition> = {
  idle: { y: [0, -8, 0], scale: [1, 1.03, 1], transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } },
  workout: { y: [0, -14, 0], rotate: [-3, 3, -3], transition: { duration: 0.5, repeat: Infinity, ease: 'easeInOut' } },
  chocolate: { rotate: [0, -4, 4, 0], transition: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } },
  sleeping: { y: [0, 4, 0], transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' } },
  celebrating: {
    y: [0, -42, 0, -24, 0],
    scale: [1, 1.08, 1, 1.04, 1],
    transition: { duration: 1.6, repeat: Infinity, ease: 'easeOut' },
  },
  phone: { y: [0, -3, 0], transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } },
};

interface GloriSpriteProps {
  pose: Pose;
  onTap: () => void;
}

export function GloriSprite({ pose, onTap }: GloriSpriteProps) {
  const squash = useAnimationControls();
  const src = GLORI_SPRITES[pose];

  const handleTap = () => {
    void squash.start({
      scaleX: [1, 1.18, 0.9, 1],
      scaleY: [1, 0.82, 1.1, 1],
      transition: { duration: 0.5, ease: 'easeOut' },
    });
    onTap();
  };

  return (
    <motion.div animate={POSE_MOTION[pose]} className="relative">
      <div className="absolute inset-x-8 -bottom-3 h-6 rounded-[50%] bg-ink/20 blur-md" />
      <motion.button
        type="button"
        onClick={handleTap}
        animate={squash}
        aria-label="Acariciar a Glori"
        style={{ transformOrigin: '50% 100%' }}
        className="relative block h-56 w-56 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-blush"
      >
        <SafeImage
          key={src}
          src={src}
          alt="Glori"
          className="h-full w-full select-none object-contain drop-shadow-lg"
          fallback={<GloriPlaceholder pose={pose} />}
        />
      </motion.button>
    </motion.div>
  );
}

/** Placeholder SVG de Glori (chibi) mientras no existan los sprites. */
function GloriPlaceholder({ pose }: { pose: Pose }) {
  const eyes =
    pose === 'sleeping' ? (
      <>
        <path d="M68 108 Q80 118 92 108" stroke="#2B2320" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M108 108 Q120 118 132 108" stroke="#2B2320" strokeWidth="3" fill="none" strokeLinecap="round" />
      </>
    ) : (
      <>
        <circle cx="80" cy="108" r="6" fill="#2B2320" />
        <circle cx="120" cy="108" r="6" fill="#2B2320" />
      </>
    );

  return (
    <div className="relative h-full w-full">
      <svg viewBox="0 0 200 220" className="h-full w-full drop-shadow-md">
        <path d="M40 95 Q40 28 100 26 Q160 28 160 95 L168 190 Q140 200 132 186 L68 186 Q60 200 32 190 Z" fill="#2B2320" />
        <path d="M62 160 Q100 150 138 160 L146 220 L54 220 Z" fill="#F472B6" />
        <ellipse cx="100" cy="100" rx="52" ry="54" fill="#C98B5E" />
        <path d="M48 92 Q60 50 100 48 Q140 50 152 92 Q120 70 100 72 Q76 70 48 92 Z" fill="#2B2320" />
        {eyes}
        <circle cx="70" cy="124" r="7" fill="#F9B4CD" opacity="0.85" />
        <circle cx="130" cy="124" r="7" fill="#F9B4CD" opacity="0.85" />
        <path d="M90 126 Q100 136 110 126" stroke="#2B2320" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
      <span className="absolute right-1 top-1 text-2xl">{POSE_EMOJI[pose]}</span>
    </div>
  );
}