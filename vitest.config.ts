import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  // process.cwd() (not __dirname): vitest always runs from the project root,
  // and __dirname does not exist in an ESM config ("type": "module").
  resolve: { alias: { '@': path.resolve(process.cwd(), './src') } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
