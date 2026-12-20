import { AnimatePresence, motion } from 'framer-motion';
import { Mail, X } from 'lucide-react';
import type { MailItem, MailKind } from '../types/game';

const KIND_STYLE: Record<MailKind, string> = {
  carta: 'bg-white/90 border-petal/60',
  cupon: 'bg-blush border-dashed border-petal-deep/70',
  frase: 'bg-sage/40 border-sage-deep/50',
  regalo: 'bg-honey/70 border-amber-300',
};

const KIND_LABEL: Record<MailKind, string> = {
  carta: 'Carta',
  cupon: 'Vale 🎟️',
  frase: 'Frase',
  regalo: 'Regalo 🎁',
};

interface MailboxModalProps {
  open: boolean;
  letters: MailItem[];
  onClose: () => void;
}

export function MailboxModal({ open, letters, onClose }: MailboxModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 z-30 flex items-center justify-center bg-ink/35 p-5 backdrop-blur-sm"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Buzón de Franklin"
            onClick={(event) => event.stopPropagation()}
            initial={{ scale: 0.85, y: 30, rotate: -3 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="relative w-full max-w-sm rounded-[2rem] bg-cream p-5 shadow-2xl ring-8 ring-blush"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-black text-ink">
                <Mail size={20} className="text-petal-deep" />
                Buzón de Franklin
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar buzón"
                className="grid h-9 w-9 place-items-center rounded-full bg-white text-ink shadow"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
              {letters.length === 0 ? (
                <p className="py-10 text-center text-sm font-semibold text-ink/70">
                  Aún no hay cartas… ¡pronto llegará una! 💌
                </p>
              ) : (
                letters.map((item) => (
                  <article key={item.id} className={`rounded-3xl border-2 p-4 ${KIND_STYLE[item.kind]}`}>
                    <div className="mb-1 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-ink/60">
                      <span>{KIND_LABEL[item.kind]}</span>
                      <span className="text-base">{item.emoji}</span>
                    </div>
                    <h3 className="font-extrabold text-ink">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink/85">{item.body}</p>
                    {item.image && <img src={item.image} alt="" className="mt-3 w-full rounded-2xl object-cover" />}
                  </article>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}