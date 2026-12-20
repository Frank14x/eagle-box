import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MAILBOX_FILE = path.join(here, 'src/data/mailbox.json');
const UPLOADS_DIR = path.join(here, 'public/uploads');
const KINDS = ['carta', 'cupon', 'frase', 'regalo'];
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function readMailbox(): unknown[] {
  try {
    return JSON.parse(fs.readFileSync(MAILBOX_FILE, 'utf8'));
  } catch {
    return [];
  }
}

/** Solo en desarrollo: guarda cartas, vales, frases y regalos en src/data/mailbox.json. */
function mailboxAdmin(): Plugin {
  return {
    name: 'glori-mailbox-admin',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/mailbox', (req, res) => {
        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'GET') {
          res.end(JSON.stringify(readMailbox()));
          return;
        }

        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Método no permitido' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          try {
            const input = JSON.parse(body);
            const kind = String(input.kind ?? '');
            const title = String(input.title ?? '').trim();
            const text = String(input.body ?? '').trim();
            if (!KINDS.includes(kind) || !title || !text) {
              throw new Error('Faltan campos: tipo, título o mensaje.');
            }

            const id = `${kind}-${Date.now().toString(36)}`;
            let image: string | undefined;
            if (input.image?.dataUrl) {
              const match = /^data:(image\/[a-z]+);base64,(.+)$/.exec(input.image.dataUrl);
              const ext = match ? EXTENSIONS[match[1]] : undefined;
              if (!match || !ext) throw new Error('Imagen no válida (usa JPG, PNG, WEBP o GIF).');
              fs.mkdirSync(UPLOADS_DIR, { recursive: true });
              fs.writeFileSync(path.join(UPLOADS_DIR, `${id}.${ext}`), Buffer.from(match[2], 'base64'));
              image = `/uploads/${id}.${ext}`;
            }

            const item = {
              id,
              kind,
              emoji: String(input.emoji || '💌'),
              title,
              body: text,
              ...(image ? { image } : {}),
            };
            const items = readMailbox();
            items.push(item);
            fs.writeFileSync(MAILBOX_FILE, JSON.stringify(items, null, 2) + '\n');
            res.end(JSON.stringify(item));
          } catch (error) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Error al guardar' }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), mailboxAdmin()],
});