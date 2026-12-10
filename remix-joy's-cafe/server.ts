import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { verifySessionToken } from './src/lib/security.ts';
import { realtimeHub } from './src/realtime/wsHub.ts';
import { createApiRouter } from './src/server/apiRouter.ts';
import { getDb, persistDb } from './src/server/cafeStore.ts';
import { syncOrdersWithRtdb } from './src/server/rtdbSync.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';
const UPLOADS_DIR = path.resolve(__dirname, '.uploads');

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function verifyAdminBearer(req: Request): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  return Boolean(payload && payload['role'] === 'admin');
}

function resolveConfinedUploadPath(filename: string): string | null {
  if (!/^(?:item-\d+-)?[a-f0-9-]+\.(jpg|png|webp)$/.test(filename)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

async function startServer() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const db = await getDb();
  syncOrdersWithRtdb(db, { force: true, pushLocalMissing: true })
    .then((changed) => (changed ? persistDb(db) : undefined))
    .catch(() => {});

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: "JOY'S CAFE API" });
  });

  // Authenticated admin image upload
  app.post('/api/admin/upload', async (req: Request, res: Response) => {
    try {
      if (!verifyAdminBearer(req)) {
        res.status(401).json({ error: 'Admin authentication required for image uploads.' });
        return;
      }

      const dataUrl = String(req.body?.dataUrl || '');
      const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP image.' });
        return;
      }

      const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const ext = MIME_TO_EXT[mimeType];
      const buf = Buffer.from(match[2], 'base64');
      if (buf.byteLength > 2.5 * 1024 * 1024) {
        res.status(400).json({ error: 'Image size must be 2.5 MB or smaller.' });
        return;
      }

      const rawItemId = Number(req.body?.foodItemId);
      const itemPrefix =
        Number.isInteger(rawItemId) && rawItemId > 0 ? `item-${rawItemId}-` : '';
      const fileName = `${itemPrefix}${crypto.randomUUID()}.${ext}`;
      const targetPath = resolveConfinedUploadPath(fileName);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid upload filename.' });
        return;
      }
      await fs.writeFile(targetPath, buf);
      res.status(201).json({ imageUrl: `/api/media/${fileName}` });
    } catch (error) {
      console.error('Image upload failed:', error);
      res.status(500).json({ error: 'Unable to upload image.' });
    }
  });

  app.delete('/api/admin/upload/:filename', async (req: Request, res: Response) => {
    try {
      if (!verifyAdminBearer(req)) {
        res.status(401).json({ error: 'Admin authentication required.' });
        return;
      }

      const filename = String(req.params['filename'] || '');
      const filePath = resolveConfinedUploadPath(filename);
      if (!filePath) {
        res.status(400).json({ error: 'Invalid media filename.' });
        return;
      }

      await fs.unlink(filePath).catch(() => {});
      res.json({ ok: true });
    } catch (error) {
      console.error('Image deletion failed:', error);
      res.status(500).json({ error: 'Unable to delete image.' });
    }
  });

  app.get('/api/media/:filename', async (req: Request, res: Response) => {
    const filename = String(req.params['filename'] || '');
    const filePath = resolveConfinedUploadPath(filename);
    if (!filePath) {
      res.status(400).send('Invalid media filename');
      return;
    }

    try {
      const buf = await fs.readFile(filePath);
      const ext = filename.split('.').pop() || 'jpg';
      res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(404).send('Not found');
    }
  });

  // Mount full storefront & admin API
  app.use('/api', createApiRouter());

  const server = http.createServer(app);
  realtimeHub.attach(server);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`JOY'S CAFE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
