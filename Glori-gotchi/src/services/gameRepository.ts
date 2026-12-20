import type { GameState } from '../types/game';

/**
 * Capa de persistencia desacoplada. Para usar Supabase después,
 * crea otra implementación de GameRepository (con la misma interfaz)
 * y cambia la exportación `gameRepository` de este archivo.
 */
export interface GameRepository {
  load(): Promise<GameState | null>;
  save(state: GameState): Promise<void>;
}

const STORAGE_KEY = 'glori-gotchi:v1';

export const localGameRepository: GameRepository = {
  async load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as GameState) : null;
    } catch {
      return null;
    }
  },
  async save(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Almacenamiento lleno o bloqueado: el juego sigue funcionando en memoria.
    }
  },
};

export const gameRepository: GameRepository = localGameRepository;