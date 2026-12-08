import { createTerrazzoTexture } from './terrazzo.js';
import { createWoodFloorTexture } from './wood-floor.js';
import { createHallStoneTexture } from './hall-stone.js';
import { createEpoxyTexture } from './epoxy.js';
import { createCeramicTileTexture } from './ceramic-tile.js';
import { createAcousticCeilingTexture } from './acoustic-ceiling.js';
import { createWallPaintTexture } from './wall-paint.js';
import { createWoodGrainTexture } from './wood-grain.js';
import { createBrushedSteelTexture } from './brushed-steel.js';
import { createUpholsteryTexture } from './upholstery.js';
import { createCurtainTexture } from './curtain.js';
import { createOutdoorPavingTexture } from './outdoor-paving.js';
import { createBarkTexture, createLeafTexture, createPlantSoilTexture } from './plant-textures.js';

export function createPaletteTextures() {
  return {
    terrazzo: createTerrazzoTexture(),
    woodFloor: createWoodFloorTexture(),
    stone: createHallStoneTexture(),
    epoxy: createEpoxyTexture(),
    tile: createCeramicTileTexture(),
    ceiling: createAcousticCeilingTexture(),
    paint: createWallPaintTexture(),
    wood: createWoodGrainTexture(),
    steel: createBrushedSteelTexture(),
    fabric: createUpholsteryTexture(),
    curtain: createCurtainTexture(),
    paving: createOutdoorPavingTexture(),
    leaves: createLeafTexture(),
    plantSoil: createPlantSoilTexture(),
    bark: createBarkTexture(),
  };
}
