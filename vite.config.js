import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Multi-page site: one HTML entry per page.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        films: resolve(import.meta.dirname, 'films.html'),
        food: resolve(import.meta.dirname, 'food.html'),
        interiors: resolve(import.meta.dirname, 'interiors.html'),
      },
    },
  },
});
