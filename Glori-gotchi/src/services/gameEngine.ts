import { MAX_STAT, TUNING } from '../data/config';
import { MAILBOX_QUEUE } from '../data/messages';
import { SCENES } from '../data/scenes';
import type { GameState, SceneId } from '../types/game';

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

export type GameAction =
  | { type: 'hydrate'; state: GameState }
  | { type: 'tick'; now: number }
  | { type: 'pet'; now: number }
  | { type: 'train'; now: number }
  | { type: 'chocolate'; now: number }
  | { type: 'sleep'; now: number }
  | { type: 'wake'; now: number }
  | { type: 'readMail'; now: number }
  | { type: 'setScene'; scene: SceneId; now: number };

export const clamp = (value: number, min = 0, max = MAX_STAT) => Math.min(max, Math.max(min, value));

export function dayKey(timestamp: number): string {
  const d = new Date(timestamp);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function createInitialState(now = Date.now()): GameState {
  return {
    energy: 80,
    strength: 20,
    love: 60,
    hearts: 0,
    streak: 0,
    lastActiveDay: null,
    lastLetterDay: null,
    delivered: 0,
    read: 0,
    scene: 'room',
    sleeping: false,
    updatedAt: now,
  };
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Completa y valida un estado guardado, para que sobreviva a cambios entre versiones. */
export function normalizeState(saved: Partial<GameState> | null, now = Date.now()): GameState {
  const base = createInitialState(now);
  if (!saved) return base;

  const delivered = clamp(isNumber(saved.delivered) ? Math.floor(saved.delivered) : 0, 0, MAILBOX_QUEUE.length);
  const read = clamp(isNumber(saved.read) ? Math.floor(saved.read) : 0, 0, delivered);

  return {
    energy: clamp(isNumber(saved.energy) ? saved.energy : base.energy),
    strength: clamp(isNumber(saved.strength) ? saved.strength : base.strength),
    love: clamp(isNumber(saved.love) ? saved.love : base.love),
    hearts: isNumber(saved.hearts) ? Math.max(0, saved.hearts) : 0,
    streak: isNumber(saved.streak) ? Math.max(0, Math.floor(saved.streak)) : 0,
    lastActiveDay: typeof saved.lastActiveDay === 'string' ? saved.lastActiveDay : null,
    lastLetterDay: typeof saved.lastLetterDay === 'string' ? saved.lastLetterDay : null,
    delivered,
    read,
    scene: saved.scene && saved.scene in SCENES ? saved.scene : 'room',
    sleeping: saved.sleeping === true,
    updatedAt: isNumber(saved.updatedAt) ? saved.updatedAt : now,
  };
}

function touchDay(state: GameState, now: number): GameState {
  const today = dayKey(now);
  if (state.lastActiveDay === today) return state;
  const continuesStreak = state.lastActiveDay === dayKey(now - DAY_MS);
  return { ...state, streak: continuesStreak ? state.streak + 1 : 1, lastActiveDay: today };
}

/** Aplica el paso del tiempo: decaimiento, recuperación al dormir y llegada de cartas del día. */
function applyElapsed(state: GameState, now: number): GameState {
  const minutes = Math.max(0, now - state.updatedAt) / MIN_MS;
  let next = state;

  if (minutes > 0) {
    next = state.sleeping
      ? { ...state, energy: clamp(state.energy + minutes * TUNING.sleepEnergyPerMin) }
      : {
          ...state,
          energy: clamp(state.energy - minutes * TUNING.energyDecayPerMin),
          love: clamp(state.love - minutes * TUNING.loveDecayPerMin),
        };
  }

  const today = dayKey(now);
  if (next.lastLetterDay !== today && next.delivered < MAILBOX_QUEUE.length) {
    next = { ...next, delivered: next.delivered + 1, lastLetterDay: today };
  }

  return { ...next, updatedAt: now };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === 'hydrate') return action.state;

  const now = action.now;
  const s = applyElapsed(state, now);

  switch (action.type) {
    case 'tick':
      return s;

    case 'pet':
      if (s.sleeping) return s;
      return touchDay(
        { ...s, love: clamp(s.love + TUNING.petLove), hearts: s.hearts + TUNING.petHearts },
        now,
      );

    case 'train':
      if (s.sleeping || s.energy < TUNING.trainMinEnergy) return s;
      return touchDay(
        {
          ...s,
          scene: 'gym',
          energy: clamp(s.energy - TUNING.trainEnergyCost),
          strength: clamp(s.strength + TUNING.trainStrength),
          hearts: s.hearts + TUNING.trainHearts,
        },
        now,
      );

    case 'chocolate':
      if (s.sleeping) return s;
      return touchDay(
        {
          ...s,
          energy: clamp(s.energy + TUNING.chocolateEnergy),
          love: clamp(s.love + TUNING.chocolateLove),
          hearts: s.hearts + TUNING.chocolateHearts,
        },
        now,
      );

    case 'sleep':
      return { ...s, sleeping: true };

    case 'wake':
      if (!s.sleeping) return s;
      return touchDay(
        { ...s, sleeping: false, love: clamp(s.love + TUNING.wakeLove), hearts: s.hearts + TUNING.wakeHearts },
        now,
      );

    case 'readMail': {
      const unread = s.delivered - s.read;
      if (unread <= 0) return s;
      return touchDay(
        {
          ...s,
          read: s.delivered,
          love: clamp(s.love + unread * TUNING.letterLove),
          hearts: s.hearts + unread * TUNING.letterHearts,
        },
        now,
      );
    }

    case 'setScene':
      return { ...s, scene: action.scene };
  }
}