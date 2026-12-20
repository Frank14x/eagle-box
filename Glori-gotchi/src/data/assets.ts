import type { Pose } from '../types/game';

/** Sprites de Glori. Si el archivo no existe, se muestra un placeholder SVG. */
export const GLORI_SPRITES: Record<Pose, string> = {
  idle: '/assets/glori-idle.png',
  workout: '/assets/glori-workout.png',
  chocolate: '/assets/glori-chocolate.png',
  sleeping: '/assets/glori-sleeping.png',
  celebrating: '/assets/glori-celebrating.png',
  phone: '/assets/glori-phone.png',
};

/** Emoji decorativo para el placeholder de cada pose. */
export const POSE_EMOJI: Record<Pose, string> = {
  idle: '✨',
  workout: '🏋️‍♀️',
  chocolate: '🍫',
  sleeping: '😴',
  celebrating: '🎉',
  phone: '💌',
};