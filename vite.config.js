import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Relative base: works on YallaHapoel.com and on a GitHub Pages sub-path.
// preview.html: the new home page with every game, to try before it replaces index.html.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        preview: resolve(__dirname, 'preview.html'),
      },
    },
  },
});
