import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Every *.html in the app root is a page, one per preset: a new preset adds its page and its folder under
// src/, never config.
const root: string = fileURLToPath(new URL('.', import.meta.url));
const pages: Record<string, string> = Object.fromEntries(
  readdirSync(root).filter((f: string): boolean => f.endsWith('.html')).map((f: string): [string, string] => [f.slice(0, -5), root + f]),
);

export default defineConfig({
  plugins: [vue()],
  build: { rollupOptions: { input: pages } },
});
