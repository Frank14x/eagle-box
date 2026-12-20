import { motion } from 'framer-motion';
import { Coffee, Dumbbell, Mail, Moon, Sun, type LucideIcon } from 'lucide-react';

interface ActionBarProps {
  sleeping: boolean;
  unread: number;
  onTrain: () => void;
  onChocolate: () => void;
  onToggleSleep: () => void;
  onMail: () => void;
}

export function ActionBar({ sleeping, unread, onTrain, onChocolate, onToggleSleep, onMail }: ActionBarProps) {
  return (
    <div className="grid grid-cols-4 gap-2.5">
      <ActionButton label="Entrenar" icon={Dumbbell} color="#F9B4CD" edge="#D9789E" onClick={onTrain} />
      <ActionButton label="Chocolate" icon={Coffee} color="#E9C29A" edge="#B98457" onClick={onChocolate} />
      {sleeping ? (
        <ActionButton label="Despertar" icon={Sun} color="#FFE7A8" edge="#D9B25C" onClick={onToggleSleep} />
      ) : (
        <ActionButton label="Dormir" icon={Moon} color="#C9C5F2" edge="#8E88CF" onClick={onToggleSleep} />
      )}
      <ActionButton
        label="Buzón"
        icon={Mail}
        color="#BFD6B5"
        edge="#86A97C"
        onClick={onMail}
        badge={unread > 0 ? unread : undefined}
      />
    </div>
  );
}

interface ActionButtonProps {
  label: string;
  icon: LucideIcon;
  color: string;
  edge: string;
  onClick: () => void;
  badge?: number;
}

function ActionButton({ label, icon: Icon, color, edge, onClick, badge }: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex flex-col items-center gap-1 rounded-3xl px-1 pb-2 pt-3 text-[11px] font-extrabold leading-tight text-ink transition active:translate-y-1.5"
      style={{ backgroundColor: color, boxShadow: `0 6px 0 ${edge}` }}
    >
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/70">
        <Icon size={22} strokeWidth={2.4} />
      </span>
      {label}
      {badge !== undefined && (
        <motion.span
          animate={{ scale: [1, 1.2, 1], opacity: [1, 0.6, 1] }}
          transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -right-1 -top-1 grid min-w-[22px] place-items-center rounded-full bg-red-500 px-1.5 py-0.5 text-[11px] font-black text-white ring-2 ring-white"
        >
          {badge}
        </motion.span>
      )}
    </button>
  );
}