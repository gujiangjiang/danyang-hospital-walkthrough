export const STOREY = 4.5;

export const floorElevation = id => (id - 1) * STOREY;

export const floorLabel = id => id === 0 ? 'B1' : `${id}F`;

export const LEVELS = [0, 1, 2, 3].map(floorElevation);

export const EYE = 1.67;

export const MAP_VIEW = [-3.1, -2.75, 70.4, 49.9];
