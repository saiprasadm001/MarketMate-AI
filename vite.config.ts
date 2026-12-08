import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { adaptNodeResponse, readJsonBody, sendJson, type ApiHandler, type ApiRequest } from './server/http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createApiMiddleware(loader: (modulePath: string) => Promise<{ default?: ApiHandler }>) {
  return async (
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
    next: () => void,
  ) => {
    const rawUrl = req.url ?? '/';
    const [pathname, search] = rawUrl.split('?');
    const cleanPath = pathname.replace(/^\/+/, '').replace(/\/+$/, '');

    if (!cleanPath || cleanPath.includes('..')) {
      return next();
    }

    const modulePath = path.resolve(__dirname, 'api', `${cleanPath}.ts`);
    try {
      const mod = await loader(modulePath);
      if (typeof mod.default !== 'function') {
        return next();
      }

      let body: unknown = undefined;
      if (req.method && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        try {
          body = await readJsonBody(req);
        } catch (err) {
          const apiRes = adaptNodeResponse(res);
          const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
          sendJson(apiRes, code, { error: 'Invalid or oversized request body' });
          return;
        }
      }

      const query: Record<string, string> = {};
      if (search) {
        const params = new URLSearchParams(search);
        params.forEach((value, key) => {
          query[key] = value;
        });
      }

      const apiReq: ApiRequest = {
        method: req.method,
        url: req.url,
        headers: req.headers,
        query,
        body,
        socket: { remoteAddress: req.socket?.remoteAddress },
      };
      const apiRes = adaptNodeResponse(res);
      await mod.default(apiReq, apiRes);
    } catch {
      return next();
    }
  };
}

function localApiPlugin(): Plugin {
  return {
    name: 'marketmate-local-api',
    configureServer(server) {
      server.middlewares.use(
        '/api',
        createApiMiddleware((p) => server.ssrLoadModule(p) as Promise<{ default?: ApiHandler }>),
      );
    },
    configurePreviewServer(server) {
      server.middlewares.use(
        '/api',
        createApiMiddleware((p) => import(p) as Promise<{ default?: ApiHandler }>),
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of [
    'GEMINI_API_KEY',
    'GEMINI_MODEL',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL',
    'FIREBASE_PRIVATE_KEY',
    'ALLOWED_ORIGINS',
  ]) {
    if (env[key]) {
      process.env[key] = env[key];
    }
  }

  return {
    plugins: [react(), tailwindcss(), localApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@shared': path.resolve(__dirname, 'shared'),
        '@server': path.resolve(__dirname, 'server'),
      },
    },
  };
});
