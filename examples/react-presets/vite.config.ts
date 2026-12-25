import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Every *.html in the app root is a page, one per preset: a new preset adds its page and its folder under
// src/, never config.
const root: string = fileURLToPath(new URL('.', import.meta.url));
const pages: Record<string, string> = Object.fromEntries(
  readdirSync(root).filter((f: string): boolean => f.endsWith('.html')).map((f: string): [string, string] => [f.slice(0, -5), root + f]),
);

export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: pages } },
});
