/**
 * ============================================================
 *  MENSAJES, VALES Y FRASES DE GLORI-GOTCHI
 * ============================================================
 *  Todo lo que Glori dice o recibe en la app se edita aquí.
 *
 *  MAILBOX_QUEUE
 *    Cartas, vales y frases del buzón. Llega UNA por día
 *    (la primera apenas abres la app).
 *    - Para agregar nuevas desde la app, abre http://localhost:5173/#admin
    - Esas se guardan en src/data/mailbox.json y llegan después de estas.
 *    - Cada `id` debe ser único.
 *    - No cambies el orden de las existentes: las cartas ya
 *      recibidas se cuentan por posición.
 *    - kind: 'carta' | 'cupon' | 'frase'
 *    - emoji: un emoji decorativo para la tarjeta.
 *    Cuando se acaben, el buzón se queda con todo lo recibido.
 *
 *  TAP_PHRASES
 *    Frases que aparecen al tocar a Glori.
 *  SLEEP_TAP_PHRASES
 *    Frases si la tocas mientras duerme.
 *  MOTIVATION_PHRASES
 *    Frases que aparecen al terminar de entrenar.
 *  CHOCOLATE_PHRASES, SLEEP_PHRASES, WAKE_PHRASES, LOW_ENERGY_PHRASES
 *    Frases de cada acción. LOW_ENERGY se muestra si no hay energía para entrenar.
 *
 *  Tip: los emojis (✨💕🍫) le dan ese toque cozy.
 * ============================================================
 */
import type { MailItem } from '../types/game';
import extraMailbox from './mailbox.json';

const BASE_MAILBOX: MailItem[] = [
  {
    id: 'bienvenida',
    kind: 'carta',
    emoji: '💌',
    title: 'Bienvenida, Glori',
    body: 'Hice este pequeño mundo solo para ti. Cada día te va a llegar algo nuevo, así que no te lo pierdas. Te quiero mucho. 💕',
  },
  {
    id: 'vale-masaje',
    kind: 'cupon',
    emoji: '💆‍♀️',
    title: 'Vale por un masaje',
    body: '30 minutos de masaje de hombros y espalda, cuando quieras. Canjeable sin discusión. 🎟️',
  },
  {
    id: 'frase-fuerza',
    kind: 'frase',
    emoji: '💪',
    title: 'Recordatorio',
    body: 'Eres más fuerte de lo que crees. Cada entrenamiento cuenta.',
  },
  {
    id: 'vale-chocolate',
    kind: 'cupon',
    emoji: '🍫',
    title: 'Vale por una cita de chocolate',
    body: 'Tú eliges la chocolatería y yo pago el chocolate caliente con snacks. ☕',
  },
  {
    id: 'carta-sonrisa',
    kind: 'carta',
    emoji: '🌷',
    title: 'Lo que más me gusta',
    body: 'Tu sonrisa cuando algo te emociona. Ya la extrañaba un poquito hoy.',
  },
  {
    id: 'vale-pelicula',
    kind: 'cupon',
    emoji: '🎬',
    title: 'Vale por una noche de película',
    body: 'Tú pones la película, yo pongo las palomitas y un abrazo gratis.',
  },
  {
    id: 'frase-descanso',
    kind: 'frase',
    emoji: '😴',
    title: 'Descansar también cuenta',
    body: 'Si hoy estás cansada, está bien. Descansar también es entrenar.',
  },
  {
    id: 'vale-desayuno',
    kind: 'cupon',
    emoji: '🥐',
    title: 'Vale por un desayuno en la cama',
    body: 'Un domingo entero de consentimiento. Sin levantarte, lo prometo.',
  },
  {
    id: 'carta-secreto',
    kind: 'carta',
    emoji: '🤫',
    title: 'Un secreto',
    body: 'Cada vez que te veo entrenar pienso: esta mujer es increíble.',
  },
  {
    id: 'vale-plan',
    kind: 'cupon',
    emoji: '🗺️',
    title: 'Vale por elegir el plan del sábado',
    body: 'Tú decides a dónde vamos. Yo me encargo del transporte.',
  },
  {
    id: 'frase-hoy',
    kind: 'frase',
    emoji: '✨',
    title: 'Para hoy',
    body: 'Hoy brillas, como siempre. No dejes que nadie te diga lo contrario.',
  },
  {
    id: 'vale-abrazo',
    kind: 'cupon',
    emoji: '🤗',
    title: 'Vale por un abrazo de 5 minutos',
    body: 'Sin soltar, sin prisa y sin pedir permiso para aflojar.',
  },
  {
    id: 'carta-cansada',
    kind: 'carta',
    emoji: '🧸',
    title: 'Para cuando te sientas cansada',
    body: 'Respira, toma chocolate, ponte cómoda. Yo estoy aquí contigo, aunque sea desde el celular.',
  },
  {
    id: 'vale-musica',
    kind: 'cupon',
    emoji: '🎶',
    title: 'Vale por elegir la música del viaje',
    body: 'Tu playlist manda en el carro durante un trayecto completo.',
  },
  {
    id: 'frase-final',
    kind: 'frase',
    emoji: '💗',
    title: 'Recuerda siempre',
    body: 'Eres mi lugar favorito. Te quiero, Glori.',
  },
];

/** Cartas, vales y regalos subidos desde el panel (#admin). */
export const MAILBOX_QUEUE: MailItem[] = [...BASE_MAILBOX, ...(extraMailbox as MailItem[])];

/** Frases al tocar a Glori. Agrega las que quieras. */
export const TAP_PHRASES: string[] = [
  '¡Hola, mi amor! 💕',
  'Te quiero muchísimo 🥰',
  '¡Eso me hace muy feliz! ✨',
  'Eres mi persona favorita 💗',
  'Mimos para la mejor 🧸',
  'Hoy estás hermosa, en serio 🌷',
  'Cosquillitas de amor 🫶',
  'Un abrazo virtual para ti 🤍',
];

/** Frases si la tocas mientras duerme. */
export const SLEEP_TAP_PHRASES: string[] = [
  'Mmm… zzz 💤 (shh, descansa)',
  'Sueños bonitos, mi amor 🌙',
  'Zzz… 😴',
];

/** Frases motivadoras al terminar de entrenar. */
export const MOTIVATION_PHRASES: string[] = [
  '¡Eso es fuerza, Glori! 💪',
  'Cada repetición cuenta 🔥',
  'Eres una máquina, orgullosa de ti 🏆',
  'Hoy te superaste 💖',
  '¡Ahora sí mereces chocolate! 🍫',
];

export const CHOCOLATE_PHRASES: string[] = [
  '¡Mmm, chocolate caliente! 🍫',
  'Con chispitas, como me gusta 🍪',
  'Snack y amor, la combinación perfecta ☕',
];

export const SLEEP_PHRASES: string[] = [
  'Buenas noches, mi amor 🌙',
  'A dormir, que mañana hay día 💤',
];

export const WAKE_PHRASES: string[] = [
  '¡Buenos días, mi amor! ☀️',
  'Ya estoy despierta, gracias por mimarme 🌸',
];

/** Frases si no hay energía suficiente para entrenar. */
export const LOW_ENERGY_PHRASES: string[] = [
  'Estoy muy cansadita… ¿un chocolate primero? 🍫',
  'Necesito descansar un poquito antes de entrenar 😴',
  'Mejor un chocolate y luego entrenamos 💗',
];