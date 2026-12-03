import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// No Node imports here on purpose: the same file must type-check on a clean
// hosting build where Node type declarations may not be installed.
const srcDir = new URL('./src', import.meta.url).pathname;

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': srcDir } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
