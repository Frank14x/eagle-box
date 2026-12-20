import { useEffect, useState } from 'react';
import { ActionBar } from './components/ActionBar';
import { AdminPanel } from './components/AdminPanel';
import { Diorama } from './components/Diorama';
import { MailboxModal } from './components/MailboxModal';
import { StatusBars } from './components/StatusBars';
import { useGlorigotchi } from './hooks/useGlorigotchi';

export default function App() {
  const { state, pose, bubble, bursts, mailboxOpen, unread, letters, actions } = useGlorigotchi();
  const [isAdmin, setIsAdmin] = useState(() => window.location.hash === '#admin');

  useEffect(() => {
    const onHashChange = () => setIsAdmin(window.location.hash === '#admin');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (isAdmin) return <AdminPanel />;

  return (
    <div className="flex h-dvh items-center justify-center md:bg-[radial-gradient(circle_at_top,#FCE7F3,#F8EBD5_70%)] md:p-6">
      <main className="relative flex h-full w-full flex-col overflow-hidden bg-cream pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] md:h-[min(860px,92dvh)] md:w-[400px] md:rounded-[3rem] md:border-[12px] md:border-wood md:shadow-2xl">
        <header className="px-5 pb-2 pt-4">
          <h1 className="text-xl font-black tracking-tight text-ink">
            Glori-gotchi <span aria-hidden="true">💗</span>
          </h1>
          <p className="text-[11px] font-semibold text-ink/60">Hecho con amor por Franklin</p>
        </header>

        <div className="px-4">
          <StatusBars state={state} />
        </div>

        <div className="min-h-0 flex-1 px-4 py-3">
          <Diorama
            scene={state.scene}
            pose={pose}
            sleeping={state.sleeping}
            bubble={bubble}
            bursts={bursts}
            onTap={actions.pet}
            onSceneChange={actions.setScene}
          />
        </div>

        <div className="px-4 pb-5">
          <ActionBar
            sleeping={state.sleeping}
            unread={unread}
            onTrain={actions.train}
            onChocolate={actions.chocolate}
            onToggleSleep={actions.toggleSleep}
            onMail={actions.openMailbox}
          />
        </div>

        <MailboxModal open={mailboxOpen} letters={letters} onClose={actions.closeMailbox} />
      </main>
    </div>
  );
}
