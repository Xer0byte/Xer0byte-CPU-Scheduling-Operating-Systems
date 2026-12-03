import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The project is built on a hosting service that type-checks this file, so it
// deliberately imports nothing from Node. `new URL(...).pathname` gives the same
// absolute path as the Node helpers did, without needing Node type declarations.
const srcDir = new URL('./src', import.meta.url).pathname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
});
