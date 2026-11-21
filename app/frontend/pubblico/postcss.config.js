import path from 'node:path';
import { fileURLToPath } from 'node:url';

const qui = path.dirname(fileURLToPath(import.meta.url));

// Il sito pubblico usa la propria configurazione Tailwind: quella dell'app dei
// consulenti rimappa tutti i colori standard sulla sua palette.
export default {
  plugins: {
    tailwindcss: { config: path.join(qui, 'tailwind.config.js') },
    autoprefixer: {},
  },
};
