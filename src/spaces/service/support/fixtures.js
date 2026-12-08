import { hotWaterStation } from '../../../models/equipment/service/pantry/hot-water-station.js';
import { cupCabinet } from '../../../models/equipment/service/pantry/cup-cabinet.js';
import { ceilingDryingRails } from '../../../models/equipment/service/laundry/ceiling-drying-rails.js';
import { dryingRack } from '../../../models/equipment/service/laundry/drying-rack.js';
import { washTrough } from '../../../models/equipment/service/laundry/wash-trough.js';
import { pantryCounter } from '../../../models/equipment/service/pantry/pantry-counter.js';
import { pantrySink } from '../../../models/equipment/service/pantry/pantry-sink.js';
import { mealCart } from '../../../models/equipment/service/pantry/meal-cart.js';
import { linenCabinet } from '../../../models/equipment/service/linen/linen-cabinet.js';
import { cleanLinenCart } from '../../../models/equipment/service/linen/clean-linen-cart.js';
import { janitorStation } from '../../../models/equipment/service/sanitation/janitor-station.js';
import { soiledBin } from '../../../models/equipment/service/sanitation/soiled-bin.js';
import { soiledCart } from '../../../models/equipment/service/sanitation/soiled-cart.js';
import { utilitySink } from '../../../models/equipment/service/sanitation/utility-sink.js';

export const supportSizes = { hotWater: [.90, .64], cupCabinet: [.72, .56],
  ceilingRails: [2.24, .65], dryingRack: [1.28, .66], washTrough: [1.24, .66],
  pantryCounter: [1.60, .66], pantrySink: [.90, .65], mealCart: [.92, .78],
  linenCabinet: [1.32, .58], cleanLinenCart: [.86, .80], janitorStation: [1.22, .64],
  soiledBin: [.44, .52], soiledCart: [.84, .70], utilitySink: [.60, .64] };

export const supportFactories = { hotWater: hotWaterStation, cupCabinet,
  ceilingRails: ceilingDryingRails, dryingRack, washTrough, pantryCounter, pantrySink, mealCart,
  linenCabinet, cleanLinenCart, janitorStation, soiledBin, soiledCart, utilitySink };
