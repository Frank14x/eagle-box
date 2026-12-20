import { AnimatePresence, motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { SCENE_LIST, SCENES } from '../data/scenes';
import type { SceneId } from '../types/game';

interface SceneSwitcherProps {
  scene: SceneId;
  onChange: (scene: SceneId) => void;
}

export function SceneSwitcher({ scene, onChange }: SceneSwitcherProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="absolute right-3 top-3 z-10">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Cambiar escenario"
        className="flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-xs font-bold text-ink shadow-md transition active:scale-95"
      >
        <MapPin size={14} className="text-petal-deep" />
        {SCENES[scene].label}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            className="absolute right-0 mt-2 grid w-44 gap-1 rounded-2xl bg-white p-2 shadow-xl"
          >
            {SCENE_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChange(item.id);
                  setOpen(false);
                }}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold transition ${
                  item.id === scene ? 'bg-blush text-petal-deep' : 'text-ink hover:bg-cream'
                }`}
              >
                <span>{item.emoji}</span>
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}