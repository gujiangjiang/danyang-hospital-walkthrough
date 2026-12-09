// One right-facing runner and one arrow master; the sign compositor mirrors
// these components for left-facing signs rather than maintaining another path.
const runner = [
  { d: 'M14.65 2.35a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 0 0 0-3.5z' },
  { d: 'M10.15 7h4.5q.4 0 .7.45l2.4 3.35h3.4v2.05H16.6q-.6 0-.95-.5l-1.15-1.5-1.35 3.5 4.8 5.95q.6.75-.15 1.35l-.4.3q-.75.55-1.3-.2l-4.9-6-.95 2.95q-.2.7-1.05.7H4.25q-1.15 0-1.15-1.15t1.15-1.15H8.1l1.4-6.4h-.55l-2.75 3q-.75.75-1.5.05-.7-.65 0-1.45L8.45 7.8q.65-.8 1.7-.8z' },
  { d: 'M16.7 22q.55-.55 1.15-.1l.25.2q.5.45.1 1.1l-.4.65h-2.5z' },
];

export const EMERGENCY_SYMBOLS = Object.freeze({
  // The lower light spill slopes away from the right-facing route arrow.
  'emergency-door': { paths: [{ d: 'M6 1.1h14v19.5L17.1 24H2.9L6 20.6z' }] },
  'emergency-runner': { paths: runner },
  // The outline keeps the trailing leg legible where it crosses the doorway.
  'emergency-runner-outline': {
    paths: runner.map(shape => ({ ...shape, stroke: 'currentColor', strokeWidth: .55 })),
  },
  'emergency-arrow': { paths: [{ d: 'M2 9.7h12L9 5h6l7 7-7 7H9l5-4.7H2z' }] },
});
