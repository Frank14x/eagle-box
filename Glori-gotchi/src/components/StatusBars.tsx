import { motion } from 'framer-motion';
import { Dumbbell, Flame, Heart, Zap, type LucideIcon } from 'lucide-react';
import type { GameState } from '../types/game';

interface Tone {
  chip: string;
  bar: string;
}

const TONES = {
  energy: { chip: 'bg-honey text-amber-700', bar: 'bg-amber-300' },
  strength: { chip: 'bg-sage text-emerald-800', bar: 'bg-sage-deep' },
  love: { chip: 'bg-blush text-petal-deep', bar: 'bg-petal' },
} satisfies Record<string, Tone>;

export function StatusBars({ state }: { state: GameState }) {
  return (
    <div className="rounded-3xl bg-wood-light p-3 ring-2 ring-wood/60 shadow-[inset_0_-3px_0_rgba(139,98,66,0.25)]">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        <StatBar icon={Zap} label="Energía" value={state.energy} tone={TONES.energy} />
        <StatBar icon={Dumbbell} label="Fuerza" value={state.strength} tone={TONES.strength} />
        <StatBar icon={Heart} label="Amor" value={state.love} tone={TONES.love} />
        <div className="flex items-center justify-around rounded-2xl bg-white/70 px-2 py-1.5">
          <span className="flex items-center gap-1 text-xs font-bold text-ink" title="Racha de días">
            <Flame size={16} className="text-orange-400" />
            {state.streak} d
          </span>
          <span className="flex items-center gap-1 text-xs font-bold text-ink" title="Corazones">
            <Heart size={16} className="fill-petal text-petal-deep" />
            {state.hearts}
          </span>
        </div>
      </div>
    </div>
  );
}

interface StatBarProps {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: Tone;
}

function StatBar({ icon: Icon, label, value, tone }: StatBarProps) {
  const percent = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <div className="flex items-center gap-2">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${tone.chip}`}>
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between text-[11px] font-extrabold text-ink">
          <span>{label}</span>
          <span>{percent}</span>
        </div>
        <div className="mt-1 h-3 rounded-full bg-white/80 p-[2px] shadow-inner">
          <motion.div
            className={`h-full rounded-full ${tone.bar}`}
            initial={false}
            animate={{ width: `${percent}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          />
        </div>
      </div>
    </div>
  );
}