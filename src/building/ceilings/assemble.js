import * as THREE from 'three';
import plans from '../../data/generated/ceiling-plans.json';
import { clinicalFinish } from '../clinical/shell.js';
import { finish } from '../../render/materials/finishes.js';
import { inPolygon, polygonEdges } from '../../scene/spatial/polygons.js';
import { verticalFace } from '../../render/geometry/mesh-primitives.js';
import { MAT } from '../../render/materials/palette.js';
import { ceilingSurface } from '../../render/geometry/ceiling-surface.js';
import { fittingOutline } from '../../models/ceiling/fitting-outline.js';
import { chandelier } from '../../models/lighting/crystal-chandelier.js';
import { recessedLight } from '../../models/lighting/recessed-light.js';
import { triageDownlight } from '../../models/lighting/triage-downlight.js';
import { recessedGrille } from '../../models/hvac/ceiling-grille.js';
import { ceilingFittings, ATRIUM_CEILING } from './layout.js';
import { buildStairCeilingJunctions } from '../vertical/stair-ceiling-junctions.js';
import { buildTriageCeilingDetails } from './triage.js';

const plaster = new THREE.MeshStandardMaterial({ color: 0xf6f7f5, roughness: .91 });

function installFitting(group, item, y, taskMaterial, triage) {
  const { kind, x, z } = item;
  if (triage && (kind === 'downlight' || kind.startsWith('wash-'))) {
    triageDownlight(group, item, y);
  } else if (kind === 'chandelier') {
    ceilingSurface(group, [fittingOutline(item)], y, finish.brass);
    chandelier(group, x, y, z);
  } else if (['panel', 'task', 'downlight'].includes(kind)) {
    recessedLight(group, item, y, taskMaterial);
  } else {
    recessedGrille(group, item, y);
  }
}

export function buildCeilingZone(group, zone, y, material, taskMaterial) {
  const fittings = ceilingFittings(zone);
  for (const polygon of zone.polygons) {
    const holes = fittings.filter(({ x, z }) => inPolygon(polygon, x, z)).map(item => fittingOutline(item));
    ceilingSurface(group, [...polygon, ...holes], y, material, zone.grid, zone.angle);
  }
  for (const item of fittings) installFitting(group, item, y, taskMaterial, zone.kind === 'triage');
  return fittings;
}

export function buildCeilingTray(group, polygon, low, high, material, fixtures, grid) {
  for (const [a, b] of polygonEdges(polygon)) verticalFace(group, material, a, b, low, low, high, high);
  buildCeilingZone(group, { polygons: [polygon], grid, fixtures }, low, material);
}

export function buildCeilingInfill(group, polygons, y) {
  for (const polygon of polygons) ceilingSurface(group, polygon, y, plaster);
}

export function* buildFloorCeilings(group, floor, incremental) {
  const plan = plans[floor.id - 1];
  const lights = [];
  let taskPanels;
  buildCeilingInfill(group, plan.infill, floor.ceiling);
  buildStairCeilingJunctions(group, floor, [...plan.infill,
    ...plan.zones.filter(zone => zone.kind !== 'atrium').flatMap(zone => zone.polygons)]);
  for (const [index, zone] of plan.zones.entries()) {
    if (incremental && index % 8 === 0) yield;
    const y = zone.kind === 'atrium' ? ATRIUM_CEILING : floor.ceiling;
    const clinical = zone.kind === 'or' || zone.kind === 'dsa';
    const material = clinical ? clinicalFinish : zone.grid ? MAT.ceiling : plaster;
    const taskMaterial = zone.kind === 'dsa' ? MAT.lightPanel.clone() : undefined;
    const fittings = buildCeilingZone(group, zone, y, material, taskMaterial);
    if (zone.kind === 'triage') {
      buildTriageCeilingDetails(group, zone, y, fittings);
      continue;
    }
    if (taskMaterial) taskPanels = { material: taskMaterial, baseIntensity: taskMaterial.emissiveIntensity,
      locations: fittings.filter(item => item.kind === 'task') };
    for (const { kind, x, z } of fittings) {
      if (kind === 'panel' || kind === 'downlight' || kind === 'chandelier')
        lights.push([x, y - (kind === 'chandelier' ? 1.58 : .16), z, zone]);
    }
  }
  return { lights, taskPanels };
}
