import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { TUNING } from '../data/config';
import {
  CHOCOLATE_PHRASES,
  LOW_ENERGY_PHRASES,
  MAILBOX_QUEUE,
  MOTIVATION_PHRASES,
  SLEEP_PHRASES,
  SLEEP_TAP_PHRASES,
  TAP_PHRASES,
  WAKE_PHRASES,
} from '../data/messages';
import { createInitialState, gameReducer, normalizeState } from '../services/gameEngine';
import { gameRepository } from '../services/gameRepository';
import type { Burst, Pose, SceneId } from '../types/game';

export interface Bubble {
  id: number;
  text: string;
}

type BusyPose = Extract<Pose, 'workout' | 'chocolate' | 'celebrating' | 'phone'>;

const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

export function useGlorigotchi() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [busyPose, setBusyPose] = useState<BusyPose | null>(null);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const counter = useRef(0);
  const timers = useRef<number[]>([]);

  const nextId = useCallback(() => {
    counter.current += 1;
    return counter.current;
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const say = useCallback((text: string) => setBubble({ id: nextId(), text }), [nextId]);

  const burst = useCallback(
    (kind: Burst['kind'], count: number) => {
      const created: Burst[] = Array.from({ length: count }, () => ({
        id: nextId(),
        kind,
        left: 25 + Math.random() * 50,
      }));
      setBursts((current) => [...current, ...created]);
      const ids = new Set(created.map((b) => b.id));
      later(() => setBursts((current) => current.filter((b) => !ids.has(b.id))), 1600);
    },
    [later, nextId],
  );

  useEffect(() => {
    if (!bubble) return;
    const timeout = window.setTimeout(() => setBubble(null), TUNING.bubbleMs);
    return () => window.clearTimeout(timeout);
  }, [bubble]);

  useEffect(() => {
    let cancelled = false;
    gameRepository.load().then((saved) => {
      if (cancelled) return;
      const now = Date.now();
      dispatch({ type: 'hydrate', state: normalizeState(saved, now) });
      dispatch({ type: 'tick', now });
      setHydrated(true);
    });
    const interval = window.setInterval(() => dispatch({ type: 'tick', now: Date.now() }), TUNING.tickMs);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (hydrated) void gameRepository.save(state);
  }, [state, hydrated]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const busy = busyPose !== null;

  const pet = useCallback(() => {
    if (state.sleeping) {
      burst('heart', 2);
      say(pick(SLEEP_TAP_PHRASES));
      return;
    }
    burst('heart', 4);
    say(pick(TAP_PHRASES));
    dispatch({ type: 'pet', now: Date.now() });
  }, [state.sleeping, burst, say]);

  const train = useCallback(() => {
    if (busy) return;
    if (state.sleeping) {
      say(pick(SLEEP_TAP_PHRASES));
      return;
    }
    if (state.energy < TUNING.trainMinEnergy) {
      say(pick(LOW_ENERGY_PHRASES));
      return;
    }
    dispatch({ type: 'train', now: Date.now() });
    setBusyPose('workout');
    later(() => {
      setBusyPose('celebrating');
      say(pick(MOTIVATION_PHRASES));
      burst('sparkle', 6);
    }, TUNING.trainMs);
    later(() => setBusyPose(null), TUNING.trainMs + TUNING.celebrateMs);
  }, [busy, state.sleeping, state.energy, say, burst, later]);

  const chocolate = useCallback(() => {
    if (busy) return;
    if (state.sleeping) {
      say(pick(SLEEP_TAP_PHRASES));
      return;
    }
    dispatch({ type: 'chocolate', now: Date.now() });
    setBusyPose('chocolate');
    burst('sparkle', 8);
    say(pick(CHOCOLATE_PHRASES));
    later(() => setBusyPose(null), TUNING.chocolateMs);
  }, [busy, state.sleeping, say, burst, later]);

  const toggleSleep = useCallback(() => {
    if (busy) return;
    if (state.sleeping) {
      dispatch({ type: 'wake', now: Date.now() });
      say(pick(WAKE_PHRASES));
      burst('heart', 4);
      return;
    }
    dispatch({ type: 'sleep', now: Date.now() });
    say(pick(SLEEP_PHRASES));
  }, [busy, state.sleeping, say, burst]);

  const openMailbox = useCallback(() => {
    if (busy) return;
    const unread = state.delivered - state.read;
    setMailboxOpen(true);
    setBusyPose('phone');
    if (unread > 0) {
      burst('heart', 5);
      say('¡Te llegaron cartas nuevas! 💌');
    }
    dispatch({ type: 'readMail', now: Date.now() });
  }, [busy, state.delivered, state.read, burst, say]);

  const closeMailbox = useCallback(() => {
    setMailboxOpen(false);
    setBusyPose(null);
  }, []);

  const setScene = useCallback((scene: SceneId) => dispatch({ type: 'setScene', scene, now: Date.now() }), []);

  const pose: Pose = busyPose ?? (state.sleeping ? 'sleeping' : 'idle');

  return {
    state,
    pose,
    bubble,
    bursts,
    mailboxOpen,
    unread: state.delivered - state.read,
    letters: MAILBOX_QUEUE.slice(0, state.delivered).reverse(),
    actions: { pet, train, chocolate, toggleSleep, openMailbox, closeMailbox, setScene },
  };
}