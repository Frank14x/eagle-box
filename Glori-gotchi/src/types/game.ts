/** Escenarios disponibles en el diorama. */
export type SceneId = 'room' | 'gym' | 'beach' | 'terrace';

/** Poses de Glori. Cada una corresponde a un sprite en public/assets. */
export type Pose = 'idle' | 'workout' | 'chocolate' | 'sleeping' | 'celebrating' | 'phone';

/** Estado persistente del juego (lo que se guarda en localStorage). */
export interface GameState {
  energy: number;
  strength: number;
  love: number;
  hearts: number;
  streak: number;
  lastActiveDay: string | null;
  lastLetterDay: string | null;
  delivered: number;
  read: number;
  scene: SceneId;
  sleeping: boolean;
  updatedAt: number;
}

export type MailKind = 'carta' | 'cupon' | 'frase' | 'regalo';

/** Elemento del buzón. Se define en src/data/messages.ts. */
export interface MailItem {
  id: string;
  kind: MailKind;
  title: string;
  body: string;
  emoji: string;
  image?: string;
}

export interface Burst {
  id: number;
  kind: 'heart' | 'sparkle';
  left: number;
}

export interface SceneInfo {
  id: SceneId;
  label: string;
  emoji: string;
  image: string;
  gradient: string;
}