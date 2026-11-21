import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Sito pubblico (comparatore per il pubblico non esperto).
 *
 * Vive nello stesso pacchetto del comparatore per i consulenti per riusarne tipi,
 * dataset e calcolatori: l'aggiornamento annuale dei dati COVIP resta cosi
 * un'operazione sola. Ha entrata, tema e uscita proprie.
 *
 *   pnpm dev:pubblico     sviluppo locale su http://localhost:3100
 *   pnpm build:pubblico   genera dist-pubblico/
 */
export default defineConfig({
  root: path.resolve(__dirname, 'pubblico'),
  publicDir: path.resolve(__dirname, 'pubblico/public'),
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  server: {
    port: 3100,
    host: '0.0.0.0',
    fs: { allow: [path.resolve(__dirname, '.')] },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist-pubblico'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
});
