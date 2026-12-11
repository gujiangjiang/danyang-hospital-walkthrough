import { examBed } from '../../models/equipment/medical/beds/exam-bed.js';
import { injectionArmrest } from '../../models/equipment/medical/exam/injection-armrest.js';
import { treatmentCart, TREATMENT_CART_SIZE } from '../../models/equipment/medical/carts/treatment-cart.js';
import { ivPole } from '../../models/equipment/medical/infusion/iv-pole.js';
import { roundStool } from '../../models/furniture/seating/round-stool.js';
import { curtainTrack } from '../../models/fixtures/privacy-curtain-track.js';
import { MAT } from '../../render/materials/palette.js';
import { TURN } from '../../scene/spatial/headings.js';
import { registerCurtainControl } from '../../interaction/actions/curtain-control.js';

export function furnishInjectionRoom(rig, floor) {
  rig.defer('注射室', [11.49, 16.83, 15.58, 19.45], rig => {
    // 建筑15：注射区和治疗室相通。床靠北侧窗台，家具沿斜窗布置，
    // 东侧 M1023 的开扇范围及通往治疗室的连接处保持净空。
    const place = (item, name, x, z, yaw, size) => {
      item.name = `注射室 · ${name}`;
      const placed = rig.place(item, x, z, yaw, size);
      if (item.userData.treatmentCart && !placed) throw new Error(`${item.name}占地受阻`);
    };
    place(examBed({ upholstery: MAT.fabricTeal }), '软包诊疗床', 13.23, 17.23, TURN, [.68, 1.90]);
    place(ivPole({ bag: false }), '输液架', 12.98, 17.93, 0, [.59, .56]);
    place(injectionArmrest(), '注射扶手及托盘', 13.88, 18.24, 0, [.64, .42]);
    place(roundStool(), '注射座凳', 13.93, 18.72, 0, [.35, .35]);
    // 医疗桶移至南侧后，车位向东退让24厘米；推手与整幅床帘也保持分离。
    // 长边沿北墙停放，仍避开东门完整开扇。
    place(treatmentCart(), '蓝色双抽屉治疗车', 14.93, 17.22, 0, TREATMENT_CART_SIZE);
    const curtain = curtainTrack(1.60, { y: floor.ceiling - .12, retracted: .68, opaque: true });
    place(curtain, '床旁隐私帘', 14.28, 17.76, -TURN);
    registerCurtainControl(rig, floor, curtain);
  });
}
