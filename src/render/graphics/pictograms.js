import { EMERGENCY_SYMBOLS } from './emergency-symbols.js';

// Shared 24×24 wayfinding silhouettes for SVG and canvas printing.
// Keep one definition per person; plaques and corridor blades use these names.
export const PICTOGRAMS = Object.freeze({
  ...EMERGENCY_SYMBOLS,
  male: {
    paths: [
      { d: 'M12 1a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 12 1z' },
      { d: 'M8.2 6.5h7.6c1.3 0 2.2 1 2.2 2.3v6.4h-2V9h-.8v14h-2.4v-8h-1.6v8H8.8V9H8v6.2H6V8.8c0-1.3.9-2.3 2.2-2.3z' },
    ],
  },
  female: {
    paths: [
      { d: 'M12 1a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 12 1z' },
      { d: 'M9 6.5h6c1 0 1.6.7 2 1.7l2.2 6.1-1.9.7-2.1-5.7h-.6L18 18h-3.6v5h-2v-5h-.8v5h-2v-5H6l3.4-8.7h-.6L6.7 15l-1.9-.7L7 8.2c.4-1 1-1.7 2-1.7z' },
    ],
  },
  accessible: {
    paths: [
      // Open the large rear wheel's upper-right arc around the seated person.
      { d: 'M6.96 10.72a6 6 0 1 0 8.24 7.03', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2 },
      { d: 'M9.2 1a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 0 0 0-3.8' },
      { d: 'M9.25 5.45c-1.1 0-1.77.94-1.55 2.2l1.1 6.15c.14.8.68 1.2 1.5 1.2h5.3l3.2 6.9c.23.5.79.69 1.3.43l2.5-1.23-.9-1.7-1.3.6-2.8-6.4c-.25-.58-.76-.9-1.4-.9h-5.1l-.3-2.7h4.5a1 1 0 0 0 0-2h-4.85l-.2-1.4c-.1-.77-.43-1.15-1-1.15z' },
    ],
  },
});
