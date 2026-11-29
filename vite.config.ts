import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Rutas relativas: el mismo build funciona en GitHub Pages (/gamble-cats/) y en itch.io.
  base: './',
  server: {
    port: 8080,
  },
  build: {
    // Phaser minificado pesa ~1.3 MB; es esperado, no hace falta el aviso de "chunk grande".
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
