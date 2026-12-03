import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('./frontend', import.meta.url));
const api = process.env.LEADQUEST_API || 'http://127.0.0.1:8000';
export default defineConfig({
  root,
  server: { port: 5173, strictPort: true, proxy: { '/api': api }, fs: { allow: [fileURLToPath(new URL('.', import.meta.url))] } },
  preview: { port: 4173, proxy: { '/api': api } },
  build: { outDir: 'dist', emptyOutDir: true },
});
