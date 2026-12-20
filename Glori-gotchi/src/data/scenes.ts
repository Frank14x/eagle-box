import type { SceneId, SceneInfo } from '../types/game';

/** Escenarios del diorama. `gradient` se usa si la imagen de fondo aún no existe. */
export const SCENES: Record<SceneId, SceneInfo> = {
  room: {
    id: 'room',
    label: 'Habitación',
    emoji: '🏠',
    image: '/assets/bg-room.png',
    gradient: 'linear-gradient(160deg, #FFF1E6 0%, #F9D9C9 55%, #E7C7A2 100%)',
  },
  gym: {
    id: 'gym',
    label: 'Gym',
    emoji: '🏋️‍♀️',
    image: '/assets/bg-gym.png',
    gradient: 'linear-gradient(160deg, #EEF2F9 0%, #C9D6E8 55%, #A9B8CF 100%)',
  },
  beach: {
    id: 'beach',
    label: 'Playa',
    emoji: '🏖️',
    image: '/assets/bg-beach.png',
    gradient: 'linear-gradient(160deg, #E0F4F7 0%, #FFE9D6 60%, #F6D3B3 100%)',
  },
  terrace: {
    id: 'terrace',
    label: 'Terraza',
    emoji: '🌿',
    image: '/assets/bg-terrace.png',
    gradient: 'linear-gradient(160deg, #E4F0DC 0%, #BFD6B5 55%, #8FAE86 100%)',
  },
};

export const SCENE_LIST = Object.values(SCENES);