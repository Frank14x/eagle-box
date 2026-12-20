import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Gift, Send } from 'lucide-react';
import type { MailItem, MailKind } from '../types/game';

const KINDS: { value: MailKind; label: string; emoji: string }[] = [
  { value: 'carta', label: 'Carta', emoji: '💌' },
  { value: 'cupon', label: 'Vale', emoji: '🎟️' },
  { value: 'frase', label: 'Frase', emoji: '✨' },
  { value: 'regalo', label: 'Regalo', emoji: '🎁' },
];

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const KIND_LABEL: Record<MailKind, string> = {
  carta: 'Carta',
  cupon: 'Vale',
  frase: 'Frase',
  regalo: 'Regalo',
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

type Status = { type: 'ok' | 'error'; text: string } | null;

/** Panel para subir cartas, vales, frases y regalos. Solo funciona con `npm run dev`. */
export function AdminPanel() {
  const [kind, setKind] = useState<MailKind>('carta');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [emoji, setEmoji] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [items, setItems] = useState<MailItem[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/mailbox')
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data: MailItem[]) => setItems(data))
      .catch(() =>
        setStatus({ type: 'error', text: 'No hay servidor local. Ejecuta npm run dev para usar este panel.' }),
      );
  }, []);

  const defaultEmoji = KINDS.find((k) => k.value === kind)?.emoji ?? '💌';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (file && file.size > MAX_IMAGE_BYTES) {
      setStatus({ type: 'error', text: 'La imagen pasa de 5 MB. Usa una más pequeña.' });
      return;
    }

    setSaving(true);
    setStatus(null);
    try {
      const image = file ? { dataUrl: await readFileAsDataUrl(file) } : undefined;
      const res = await fetch('/api/mailbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, title, body, emoji: emoji || defaultEmoji, image }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setItems((current) => [...current, data as MailItem]);
      setTitle('');
      setBody('');
      setEmoji('');
      setFile(null);
      setFileKey((key) => key + 1);
      setStatus({ type: 'ok', text: 'Guardado. Llegará en su turno, una por día.' });
    } catch (error) {
      setStatus({ type: 'error', text: error instanceof Error ? error.message : 'No se pudo guardar.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh overflow-y-auto bg-cream px-5 pb-10 pt-6">
      <div className="mx-auto max-w-lg">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-xl font-black text-ink">Buzón · Subir contenido</h1>
          <a
            href="#"
            className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-ink shadow"
          >
            <ArrowLeft size={14} /> Volver al juego
          </a>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-3 rounded-3xl bg-white/80 p-5 shadow-lg ring-4 ring-blush">
          <div className="grid grid-cols-4 gap-2">
            {KINDS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setKind(item.value)}
                className={`rounded-2xl px-2 py-2 text-xs font-extrabold transition ${
                  kind === item.value ? 'bg-petal text-ink shadow' : 'bg-cream text-ink/70'
                }`}
              >
                <span className="block text-lg">{item.emoji}</span>
                {item.label}
              </button>
            ))}
          </div>

          <label className="grid gap-1 text-xs font-bold text-ink">
            Título
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Vale por un masaje"
              className="rounded-xl border border-wood/60 bg-cream px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-petal"
            />
          </label>

          <label className="grid gap-1 text-xs font-bold text-ink">
            Mensaje
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Escribe lo que quieres que lea Glori…"
              className="resize-none rounded-xl border border-wood/60 bg-cream px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-petal"
            />
          </label>

          <div className="grid grid-cols-[1fr_auto] gap-2">
            <label className="grid gap-1 text-xs font-bold text-ink">
              Imagen {kind === 'regalo' ? '(recomendada)' : '(opcional)'}
              <input
                key={fileKey}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="text-xs file:mr-2 file:rounded-full file:border-0 file:bg-sage file:px-3 file:py-1.5 file:font-bold file:text-ink"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-ink">
              Emoji
              <input
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                placeholder={defaultEmoji}
                maxLength={4}
                className="w-16 rounded-xl border border-wood/60 bg-cream px-2 py-2 text-center text-lg outline-none"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-1 flex items-center justify-center gap-2 rounded-2xl bg-petal px-4 py-3 font-black text-ink shadow-[0_5px_0_#D9789E] transition active:translate-y-1 disabled:opacity-60"
          >
            {kind === 'regalo' ? <Gift size={18} /> : <Send size={18} />}
            {saving ? 'Guardando…' : 'Agregar al buzón'}
          </button>

          {status && (
            <p
              className={`rounded-xl px-3 py-2 text-xs font-bold ${
                status.type === 'ok' ? 'bg-sage/50 text-emerald-900' : 'bg-red-100 text-red-700'
              }`}
            >
              {status.text}
            </p>
          )}
        </form>

        <section className="mt-6">
          <h2 className="mb-2 text-sm font-black text-ink">Ya en el buzón ({items.length})</h2>
          <ol className="grid gap-2">
            {items.map((item, index) => (
              <li key={item.id} className="flex gap-3 rounded-2xl bg-white/80 p-3 shadow-sm">
                {item.image ? (
                  <img src={item.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-cream text-2xl">
                    {item.emoji}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-wider text-ink/50">
                    #{index + 1} · {KIND_LABEL[item.kind]}
                  </p>
                  <p className="truncate text-sm font-extrabold text-ink">{item.title}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11px] text-ink/60">
            Los contenidos se guardan en src/data/mailbox.json y las imágenes en public/uploads/. Para que
            aparezcan en Vercel, haz commit de esos archivos.
          </p>
        </section>
      </div>
    </div>
  );
}