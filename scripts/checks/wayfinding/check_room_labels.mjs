// Independent source-name inventory reviewed on 建筑14–16. Any new label or
// a note newly enrolled as a room requires an explicit CAD review here.
export function checkRoomLabels(h, currentRoom) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const roomNames = {
    1: '控制室|DR|更衣室|配电室|抢救室|抢救观察|眼科|卫生间|洗胃|处置|候诊|CT|耳鼻喉科|口腔科|急诊妇产科|器械/仪器|创伤复苏单元|库房|医务人员休息室|首席值班|治疗室|挂号收费|谈话间|病员电梯厅|污物电梯厅|急诊创伤科|急诊综合科|清创室|胸痛卒中|电井|UPS|新风机房|工作站|存放|阅片/值班|弱电间|扩大前室|探视门厅|残厕|预检分诊|B超|心电|急救大厅|急诊摆药|导医',
    2: '急诊儿科|弱电间|女更衣室|急诊值班|库房|清洗|急诊示教会议|办公|值班|男更衣室|治疗室|儿童输液区|成人输液区|抢救室|雾化|卫浴|预留急诊手术|控制室|更值|设备间|谈话|刷手准备|恢复区|病员准备|洗消|刷手|等候|护士站|隔离|盥洗间|卫生间|洁具|处置间|污物库|污物暂存|电井|UPS|新风机房|排烟机房|水处理|试剂库|暂存|检验大厅|急诊检验|穿刺|休息室|注射|病员电梯厅|合用前室|工具间|材料库|DSA|采样|前室',
    3: 'EICU|值班|库房|晾衣|开水|治疗室|护士站|2人间|4人间|3人间|5人间|医办|抢救|污物间|被服|盥洗间|污物暂存|卫生间|主任|抢救室|办公|处置|倒便|隔离|洁具|电井|UPS|风机房|弱电间|器械室|避难间|污洗|晾晒|配餐|汇流排|阳台|病员电梯厅|合用前室|残厕|污物电梯厅|前室',
  };
  // These include notes, symbols, partial labels and area labels already
  // represented by reviewed manual districts. None triggers automatic fitting.
  const otherNames = {
    1: '0.020|DT1|DT2|DT4|DT3|DT5|探视大厅|医护|急救平台|胸痛|应急|急诊|心肺|设备|卒中|住院部入口|(供门诊楼)|存放区|自助|大屏|敞开式坡道|设井|PY|PF|设|井|SF|急诊急救无障碍平台|(范围详总平面图)|缓冲|现状内庭院|W1|JZ1|JZ2|（自地下一层至室外）|（修缮维护）|W2|花坛|LT2|LT3|弱电|无障碍平坡入口',
    2: 'DT1|DT2|DT4|DT3|DT5|自助|PY|JZ1|JZ2|新风|机房|合用|成人|检验科|缓冲|人员入口|耗材入口|污物出口|相关设备仅为示意，以院方采购设备为准|铅防护|儿童|内庭院上空|大型|输液|门厅上空|W4|W3|W5|设|井|LT1|LT2|LT3|弱电|设井|雨棚',
    3: 'DT1|DT2|DT4|DT3|DT5|屋面|新风|机房|【急诊交通核】|设井|PY|设|井|内庭院上空|JZ1|JZ2|合计净避难面积25㎡|弱电|现状采光天窗|W6|W7|W8|W9|W3|本护理单元床位数：55床,含EICU7床|LT1|LT2|LT3|准备',
  };
  const floors = [], rows = [];
  for (const { floor, group } of h.built) {
    const approved = new Set(roomNames[floor.id].split('|'));
    const other = new Set(otherNames[floor.id].split('|'));
    assert(floor.labels.length === [0, 103, 106, 106][floor.id], '原图文字数量发生变化，须重新逐项核对');
    let rooms = 0, notes = 0, compounds = 0;
    for (const [text, [x, z]] of floor.labels) {
      const generated = floor.districts.filter(r => r.sourceLabel === text && Math.hypot(r.x - x, r.z - z) < .002);
      let role;
      if (floor.id === 3 && (text === 'EICU' && Math.hypot(x - 6.172, z - 37.521) < .01
        || text === '准备' && Math.hypot(x - 6.181, z - 38.071) < .01)) {
        assert(!generated.length && currentRoom(floor, x, z).name === 'EICU 准备',
          '南侧EICU／准备必须合并为准备用房，不能当成独立重症区');
        role = '合并为EICU 准备'; compounds++;
      } else if (['设井', '井', '弱电', '电井'].includes(text)) {
        assert(generated.length === 1 && generated[0].kind === 'shaft' && generated[0].poly,
          '井室必须独立识别，不能当作普通房间或说明：' + text);
        role = generated[0].name + ' / shaft'; rooms++;
      } else if (text === '机房') {
        assert(generated.length === 1 && generated[0].kind === 'plant' && generated[0].poly,
          '原图机房必须有独立设备用途');
        role = generated[0].name + ' / plant'; rooms++;
      } else if (approved.has(text)) {
        assert(generated.length === 1, `房间名称丢失或重复：${floor.id}F ${text} ${x},${z}`);
        assert(generated[0].kind !== 'locker' || ['更衣室', '男更衣室', '女更衣室', '更值'].includes(text),
          '更衣陈设只能由原图真实更衣名称触发');
        role = generated[0].name + ' / ' + generated[0].kind; rooms++;
      } else {
        assert(other.has(text), `原图文字未经语义复核：${floor.id}F ${text}`);
        assert(!generated.length && !group.getObjectByName(text + ' · 室内陈设'),
          `图纸说明或编号被当成房间及家具：${text}`);
        role = '说明、图号、分行文字或区域注记；不自动布置'; notes++;
      }
      rows.push({ floor: floor.id, text, x, z, role });
    }
    floors.push({ floor: floor.id, labels: floor.labels.length, rooms, notes, compounds });
  }
  return { total: rows.length, floors, rows };
}
