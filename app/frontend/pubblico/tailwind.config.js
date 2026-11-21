import path from 'node:path';
import { fileURLToPath } from 'node:url';

const qui = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');

/**
 * Tema del sito pubblico. I colori sono variabili CSS definite in tema.css, che e
 * l'unico posto dove si cambiano: qui si danno solo i nomi.
 */
const colore = (nome) => `rgb(var(--${nome}-rgb) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: [`${qui}/index.html`, `${qui}/**/*.{ts,tsx}`],
  theme: {
    extend: {
      colors: {
        marchio: {
          DEFAULT: colore('marchio'),
          scuro: colore('marchio-scuro'),
          vivo: colore('marchio-vivo'),
        },
        accento: {
          DEFAULT: colore('accento'),
          chiaro: colore('accento-chiaro'),
        },
        sfondo: colore('sfondo'),
        inchiostro: colore('inchiostro'),
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
