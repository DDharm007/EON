import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import brainHandler from './backend/api/brain';
import healthHandler from './backend/api/health';

function loadDotEnvNonDestructive(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const key = match[1];
    const value = match[2].trim().replace(/^['"]|['"]$/g, '');
    if (value && !process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function readNodeRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function mountApiMiddleware(
  server: { middlewares: { use: (path: string, fn: (req: IncomingMessage, res: ServerResponse) => Promise<void>) => void } },
  route: string,
  handler: (request: Request) => Promise<Response>,
): void {
  server.middlewares.use(route, async (req: IncomingMessage, res: ServerResponse) => {
    try {
      loadDotEnvNonDestructive();
      const method = req.method ?? 'GET';
      const reqUrl = new URL(req.url ?? '/', 'http://localhost');
      const bodyText =
        method === 'POST' || method === 'PUT' || method === 'PATCH'
          ? await readNodeRequestBody(req)
          : undefined;

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === 'string') headers.set(k, v);
      }

      const webReq = new Request(reqUrl.toString(), {
        method,
        headers,
        body: bodyText,
      });
      const webRes = await handler(webReq);
      res.statusCode = webRes.status;
      webRes.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      res.end(await webRes.text());
    } catch (err: unknown) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Local backend proxy failure',
        }),
      );
    }
  });
}

function localBackendProxyPlugin(): Plugin {
  return {
    name: 'eon-local-backend-proxy',
    configureServer(server) {
      mountApiMiddleware(server, '/api/brain', brainHandler);
      mountApiMiddleware(server, '/api/health', healthHandler);
    },
  };
}

export default defineConfig({
  root: 'frontend',
  envDir: '..',
  plugins: [react(), localBackendProxyPlugin()],
  server: {
    fs: {
      allow: ['..'],
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'esnext',
  },
});
