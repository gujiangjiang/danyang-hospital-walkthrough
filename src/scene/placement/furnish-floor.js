import * as THREE from 'three';
import { rectangle } from '../spatial/polygons.js';
import { blocksOpening, openingClearances } from '../spatial/opening-clearance.js';
import { furnishClinics } from '../../spaces/clinics/assemble.js';
import { furnishPharmacy } from '../../spaces/pharmacy/assemble.js';
import { furnishLaboratory } from '../../spaces/laboratory/assemble.js';
import { furnishInpatientLobby } from '../../spaces/public/lobby/assemble.js';
import { areaGateSigns } from '../../spaces/wayfinding/area-gates.js';
import { furnishMeetingRoom } from '../../spaces/staff/meeting-room.js';
import { furnishWardHandrails } from '../../spaces/ward/corridor-handrails.js';
import { furnishServiceShafts } from '../../building/structure/service-shafts.js';
import { furnishEquipmentRooms } from '../../spaces/service/equipment/assemble.js';
import { furnishPrivateRestrooms } from '../../spaces/restrooms/private-fixtures.js';
import { furnishOffices } from '../../spaces/staff/offices/assemble.js';
import { furnishEicuRestroom } from '../../spaces/ward/eicu/restroom.js';
import { furnishServiceRooms } from '../../spaces/service/support/assemble.js';
import { furnishImagingReading } from '../../spaces/imaging/reading/assemble.js';
import { furnishGastricLavage } from '../../spaces/emergency/gastric-lavage.js';
import { furnishTreatmentRooms } from '../../spaces/treatment/assemble.js';
import { furnishDsaSupportRooms } from '../../spaces/surgery/dsa/support-rooms.js';
import { furnishSurgicalRecovery } from '../../spaces/surgery/recovery/assemble.js';
import { furnishChangingRooms } from '../../spaces/staff/changing/assemble.js';
import { furnishChangingBathrooms } from '../../spaces/staff/changing/bathrooms.js';
import { furnishWardCorridorDisplays } from '../../spaces/ward/displays/corridor.js';
import { furnishWardEntranceDisplays } from '../../spaces/ward/displays/entrances.js';
import { furnishWardBathrooms } from '../../spaces/ward/patient-bathroom/assemble.js';
import { furnishBathroomFinishes } from '../../building/finishes/bathroom-wall-tiles.js';
import { furnishingRig } from './furnishing-rig.js';
import { cadWashbasins } from '../../spaces/restrooms/cad-washbasins.js';
import { furnishClinicDutyRooms } from '../../spaces/staff/duty-rooms.js';
import { furnishFeaturedSpaces } from './featured-spaces.js';
import { fitRooms } from '../../spaces/shared/default-fitout.js';
import { furnishPublicRestrooms } from '../../spaces/restrooms/public-fixtures.js';
import { furnishRestroomDrains } from '../../spaces/restrooms/drains.js';
import { furnishFireCabinets } from '../../building/finishes/fire-cabinets.js';
import { cadWorkplaces } from '../../spaces/shared/cad-workplaces.js';
import { emergencyWayfinding } from '../../spaces/wayfinding/emergency-signs.js';
import { furnishWasteBins } from '../../spaces/waste-bins/assemble.js';

export function* furnish(group, floor, collision, signs, { defer = null, taskPanels } = {}) {
  const rig = furnishingRig(group, floor, collision, signs, defer);
  const firstChild = group.children.length;
  cadWashbasins(rig, floor);
  furnishPrivateRestrooms(rig, floor);
  furnishClinicDutyRooms(rig, floor);
  const furnishedClinics = furnishClinics(rig, floor);
  if (defer) yield;
  rig.defer('原图工作台', floor.id === 1 ? [24, 16, 49, 25] : floor.id === 2 ? [0, 16, 22, 23] : [3, 8, 31, 28], r => cadWorkplaces(r, floor));
  if (floor.id === 1) rig.defer('急诊药房', [0, 3, 7, 9], r => furnishPharmacy(r, floor));
  furnishLaboratory(rig, floor);
  furnishInpatientLobby(rig, floor);
  furnishGastricLavage(rig, floor);
  furnishTreatmentRooms(rig, floor);
  furnishDsaSupportRooms(rig, floor);
  furnishChangingRooms(rig, floor);
  furnishChangingBathrooms(rig, floor);
  furnishSurgicalRecovery(rig, floor);
  if (floor.id === 2) rig.defer('示教会议室', [34, 16, 44, 23], r => furnishMeetingRoom(r, floor));
  furnishOffices(rig, floor);
  furnishImagingReading(rig, floor);
  furnishFeaturedSpaces(rig, floor, taskPanels);
  furnishWardBathrooms(rig, floor);
  if (defer) yield;
  yield* areaGateSigns(signs, floor, !!defer);
  fitRooms(rig, floor, furnishedClinics);
  furnishPublicRestrooms(rig, floor);
  furnishRestroomDrains(rig, floor);
  furnishFireCabinets(rig, floor);
  furnishBathroomFinishes(rig, floor);
  if (defer) yield;
  if (floor.id === 3) rig.defer('EICU卫生间', [12, 36, 15, 40], r => furnishEicuRestroom(r, floor));
  furnishServiceRooms(rig, floor);
  furnishServiceShafts(rig, floor);
  furnishEquipmentRooms(rig, floor);
  furnishWardHandrails(rig, floor);
  furnishWardCorridorDisplays(rig, floor);
  furnishWardEntranceDisplays(rig, floor);
  furnishWasteBins(rig, floor);
  emergencyWayfinding(signs, floor, group);
  if (import.meta.env.DEV && !defer) {
    const audit = group.userData.furnitureClearance;
    const placedObjects = rig.placedObjects;
    const clearances = openingClearances(floor);
    audit.attachments = [];
    for (const item of group.children.slice(firstChild)) {
      if (!item.isGroup || placedObjects.has(item)) continue;
      item.traverse(mesh => {
        if (!mesh.isMesh) return;
        const box = new THREE.Box3().setFromObject(mesh);
        if (box.min.y >= 2.1 || box.max.y < .08 || box.isEmpty()) return;
        const polygon = rectangle((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2,
          box.max.x - box.min.x, box.max.z - box.min.z);
        if (blocksOpening(polygon, clearances)) audit.attachments.push({ name: item.name, polygon });
      });
    }
  }
  return rig.exhibits;
}
