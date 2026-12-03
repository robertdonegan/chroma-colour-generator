import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative base: the build works on GitHub Pages, any sub-path, or a plain file server.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { css: true }, // otherwise Vitest blanks tokens.css, which the defaults are read from
});
