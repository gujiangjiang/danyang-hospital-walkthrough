// Shared 24×24 wayfinding silhouettes for SVG and canvas printing.
// Keep one definition per person; plaques and corridor blades use these names.
export const PICTOGRAMS = Object.freeze({
  'emergency-exit': {
    paths: [
      { d: 'M18 2h4v20h-2V4h-2z' },
      { d: 'M8.2 2.1a2.25 2.25 0 1 0 0 4.5a2.25 2.25 0 0 0 0-4.5z' },
      { d: 'M7.2 7.4c1.1-.6 2.2-.5 3.1.2l3.1 2.5 3.4.2c1.2.1 1.8 1.5.9 2.3l-1.1 1-3.6-.3-2.1-1.4-.9 2.3 3.7 2.2 1.8 5.1-2 .7-1.8-4.2-4.8-2.8c-.9-.5-1.2-1.4-.8-2.4l1.4-3.4-2.1 1.1-2 2.7-1.7-1.2 2.3-3.3z' },
      { d: 'M2 15h9v2H2z' },
      { d: 'm8 12 4 4-4 4-1.4-1.4 1.6-1.6H4v-2h4.2l-1.6-1.6z' },
    ],
  },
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
