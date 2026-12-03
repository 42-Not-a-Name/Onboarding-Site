import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { localBackendPlugin } from './src/server/localBackendPlugin.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number(env.VITE_PORT || env.APP_PORT) || 5173;

  return {
    plugins: [react(), localBackendPlugin(env)],
    server: {
      port,
      host: true,
    },
  };
});
