import source from './plan-data.json';
import clinicDutyRooms from './clinic-duty-rooms.json';
import { inPolygon } from './geometry.js';
import { RESTROOMS } from './restrooms.js';
import { medicalDoorFitouts } from './medical-doors.js';
import { outdoorSurfaces } from './outdoor-access.js';

export const GRID_SPAN = source.gridSpan;
export const LEVELS = [0, 0, 4.5, 9];
export const STOREY = 4.5;
export const EYE = 1.67;
export const MAP_VIEW = [-3.1, -2.75, 70.4, 49.9];

const viewpoint = (name, detail, x, z, lookX, lookZ, kind, pitch = .018) => ({ name, detail, x, z, lookX, lookZ, kind, pitch });
const dutyViews = floor => clinicDutyRooms[floor].map(({ name, view }) =>
  viewpoint(name, '诊室后侧 · 到顶玻璃、值班床与床尾衣柜', ...view, 'duty', .085));

export const DIRECTORY = {
  1: {
    title: '急诊急救 · 急诊医技', caption: '急救大厅 / 影像检查 / 住院部入口',
    source: '建筑 14 · 一层平面图', ceiling: 3.18,
    views: [
      viewpoint('急救大厅', '急诊部 · 预检分诊与挂号候诊', 17.157, 43.0, 17.157, 37.70, 'hall'),
      viewpoint('挂号收费窗口', '一层急救大厅 · C2815 半幅玻璃窗、无障碍低台', 16.72, 38.18, 16.70, 35.40, 'reception'),
      viewpoint('急诊药房取药窗口', '急诊妇科北侧 · 原图2200发药窗、半幅玻璃与双电脑工位', 9.15, 6.92, 4.25, 6.90, 'pharmacy', -.18),
      viewpoint('急诊摆药工作区', '原图双发药桌 · 分类药架、摆药核对台与冷藏柜', 3.85, 4.82, 4.00, 7.10, 'pharmacy', -.12),
      viewpoint('药房北门平台', '北门外水泥平台 · 四级台阶通向室外', 2.5, 2.35, 2.5, -.9, 'pharmacy', -.38),
      viewpoint('急诊综合科', '扩大前室 · FMZ1523 门、封堵墙和走廊', 7.28, 38.36, 4.0, 38.36, 'clinic'),
      viewpoint('急诊创伤科', '扩大前室 · FMZ1523 门、诊桌与后侧值班室', 7.28, 34.36, 3.0, 34.36, 'clinic'),
      viewpoint('抢救室', '急诊部 · 创伤复苏床、独立吊塔与心电监护', 19.73, 26.28, 18.73, 23.87, 'resus'),
      viewpoint('CT 检查室', '急诊医技 · 扫描机与防护观察窗', 26.45, 4.85, 23.66, 2.81, 'ct'),
      viewpoint('DR 检查室', '急诊医技 · 数字化摄影', 36.15, 4.35, 33.68, 2.46, 'dr'),
      viewpoint('心电图室', '转角电脑诊桌 · 心电图机与检查床', 4.77, 14.79, 3.27, 12.73, 'clinic', -.22),
      viewpoint('急诊口腔科', '转角电脑诊桌 · 口腔综合治疗椅', 2.65, 18.30, 3.65, 16.70, 'dental', -.23),
      viewpoint('急诊眼科', '转角电脑诊桌 · 测光、验光与裂隙灯', 5.35, 23.39, 4.24, 25.72, 'clinic', -.229),
      viewpoint('急诊耳鼻喉科', '转角电脑诊桌 · 电子喉镜与检查椅', 3.96, 29.255, 3.55, 27.02, 'clinic', -.24),
      viewpoint('胸痛卒中', '转角电脑诊桌 · 床旁隐私帘', 4.36, 21.89, 3.16, 19.35, 'clinic', -.22),
      viewpoint('超声科', '转角电脑诊桌 · 超声诊断仪与检查床', 16.24, 10.69, 13.80, 10.70, 'clinic', -.22),
      viewpoint('探视门厅', '内科住院部入口 · 导医及病员电梯', 43.7, 27.6, 46.7, 18.8, 'inpatient'),
      viewpoint('住院部入口门廊', '约1.5层高雨篷 · 原图两根连续门廊柱', 42, 35.05, 42, 29.94, 'inpatient', .53),
      viewpoint('急诊至住院入口平台', '急诊东门外 · 连续无障碍平台通向住院入口', 30.4, 37.51, 42, 32.6, 'inpatient', .12),
      viewpoint('住院楼15层外观', '白色塔楼、窗列与折角 · 沿步道可返回住院入口', 42, 51.7, 39, 13, 'inpatient', .66),
      viewpoint('天井侧外立面', '天井返边、塔楼西侧窗列与裙房交接', 12.6, 24, 16.45, 23.5, 'inpatient', 1.04),
      viewpoint('急诊电梯厅', '急诊交通核 · JZ1 / JZ2', 8.0, 9.469, 10.11, 9.469, 'lift', .10),
      viewpoint('病员电梯厅', '内科住院部 · 病员梯组', 40.2, 10.742, 38.11, 10.742, 'lift', .10),
      viewpoint('急诊四联玻璃入口', '两侧固定玻璃 · 中间双扇可开启', 14.70, 46.30, 17.15, 43.799, 'hall'),
      viewpoint('急诊候诊区窗户', '候诊沙发背墙 · 外窗与原墙轴线', 13.95, 41.35, 11.17, 43.6, 'hall'),
      viewpoint('诊室走廊导视', '双面竖向科室牌 · 竖屏叫号 · 实墙分隔', 7.40, 36.85, 6.0, 34.36, 'clinic'),
      viewpoint('抢救大厅入口', 'M1823 双扇门 · 竖排抢救大厅 · 地面引导', 22.47, 37.32, 22.47, 35.399, 'resus'),
      viewpoint('急诊科宣传栏', '急诊科简介与五大救治中心', 25.44, 38.10, 25.44, 35.50, 'resus'),
      viewpoint('医院资质牌', '三块独立金色牌匾 · 预检分诊墙', 22.97, 41.00, 22.97, 43.65, 'hall'),
      viewpoint('急诊大厅综合吊牌', '入口正对 · 诊室/医技、收费、抢救与住院楼单行指引', 17.157, 43.0, 17.157, 37.70, 'hall'),
      viewpoint('急诊大厅左侧门导向', '门前指引 · 急诊诊室、医技与药房', 15.10, 37.56, 8.699, 37.56, 'hall', .15),
      viewpoint('急诊大厅右侧门导向', '经急救平台前往内科住院部与病员电梯', 22.00, 37.51, 27.599, 37.51, 'inpatient', .18),
      viewpoint('CT / DR 控制室双工位', '面向观察窗的双操作台与外窗边独立报告工位', 29.70, 4.65, 29.72, 2.30, 'control'),
      viewpoint('急诊妇科检查床', '横置检查床 · 门侧转角隐私帘', 4.24, 11.53, 2.86, 9.95, 'clinic', -.24),
      viewpoint('急诊通道消火栓', '嵌墙式消防箱 · 玻璃窗及醒目标识', 34.45, 15.05, 33.95, 16.58, 'hall'),
      viewpoint('抢救室谈话间', '医患沟通用房 · 工作台与墙体净空', 10.32, 31.50, 10.82, 30.56, 'clinic', -.12),
      viewpoint('影像科入口导视', 'CT 防护门 · 放射中灯箱 · 科室牌及叫号屏', 23.60, 6.90, 22.05, 5.689, 'ct'),
      viewpoint('综合科洗手池', '图纸原位圆盆 · 感应龙头与手卫生配件', 2.0, 37.40, .906, 39.137, 'clinic', -.32),
      ...dutyViews(1),
    ],
  },
  2: {
    title: '急诊输液 · 检验 · 手术', caption: '成人及儿童输液 / 采样 / DSA',
    source: '建筑 15 · 二层平面图', ceiling: 3.02,
    views: [
      viewpoint('成人输液区', '高靠背软包座椅 · 承托扶手与背置四钩输液架', 25.38, 23.70, 27.40, 20.92, 'infusion', -.17),
      viewpoint('儿童输液区', '低坐面、圆角扶手与脚踏 · 五轮四钩输液架', 23.30, 10.55, 25.00, 12.11, 'infusion', -.18),
      viewpoint('成人输液座椅细节', '分段软包、扶手与腿托 · 实际挂钩、吊袋和滴管', 25.38, 22.10, 26.20, 20.92, 'infusion', -.24),
      viewpoint('儿童输液座椅细节', '柔和彩色、圆角和脚踏 · 较低的输液架与防脱挂钩', 26.85, 13.10, 25.64, 12.11, 'infusion', -.20),
      viewpoint('急诊儿科', '检查床 · 双 L 形诊桌与电脑', 5.60, 20.78, 2.10, 20.65, 'clinic', -.22),
      ...dutyViews(2),
      viewpoint('急诊检验', '检验大厅 · 采样窗口、分析仪与工作台', 39.1, 4.12, 44.0, 1.4, 'lab'),
      viewpoint('急诊检验入口', '检验大厅 · 走廊隔墙与 FMZ1523 门', 47.0, 6.76, 47.0, 4.30, 'lab'),
      viewpoint('急诊手术室', '分段电动床 · 双花瓣LED灯与双回转臂吊塔', 1.45, 30.10, 3.40, 27.40, 'or', .04),
      viewpoint('手术室灯床细节', 'LED透镜、连续关节臂、屏幕支架与分段床垫', 1.45, 28.50, 2.90, 27.70, 'or', .22),
      viewpoint('手术室内嵌设备', '东墙独立中控 · 原加厚墙体内嵌', 4.50, 27.45, 5.68958, 27.36, 'or', .04),
      viewpoint('手术室计时控制', '手术／麻醉计时 · E键或点击暂停与继续', 4.15, 28.25, 5.68958, 28.04, 'or', .04),
      viewpoint('手术室北墙储物', '厚墙玻璃储物 · 墙角与墙顶连续圆弧', 3.65, 26.15, 4.25, 24.98082, 'or', .16),
      viewpoint('手术室南墙护理与保温', '分离的护理电脑、无菌储物及内嵌双区保温柜', 3.78, 28.70, 3.55, 30.70851, 'or', -.03),
      viewpoint('手术室圆弧墙角', '原图R400墙角 · 墙顶与墙地连续圆弧', 1.15, 26.25, .43, 25.13, 'or', .30),
      viewpoint('刷手准备', '原三工位深槽刷手池 · 感应皂液、消毒剂、镜与擦手巾', .30, 23.45, .30, 24.30, 'scrub', -.12),
      viewpoint('DSA', '床尾正面 · 检查床居中、完整吊装C臂与影像屏', 17.90, 42.80, 17.90, 39.00, 'dsa', -.13),
      viewpoint('DSA C臂与吊臂', '侧面查看连续机架、回转关节与吊轨承托', 15.45, 40.65, 17.30, 39.00, 'dsa', .12),
      viewpoint('DSA护理与导管储物', '东墙长导管玻璃柜 · 内嵌原加厚围护', 20.35, 38.35, 20.89143, 38.35, 'dsa', .04),
      viewpoint('DSA北墙护理与储物', '主门右侧护理电脑、玻璃储物及内嵌耗材抽屉', 18.90, 37.85, 18.55, 35.80966, 'dsa', .06),
      viewpoint('DSA南墙储物与保温', '独立中控、无菌储物和双区保温柜', 18.90, 40.35, 17.90, 43.42117, 'dsa', .03),
      viewpoint('DSA圆弧墙角', '原图R300墙角 · 洁净墙顶圆弧过渡', 19.60, 36.65, 20.72, 35.95, 'dsa', .30),
      viewpoint('DSA灯光控制', '术野照明 · E键或点击切换100／65／35%亮度', 19.10, 42.35, 18.96, 43.42117, 'dsa', .04),
      viewpoint('DSA计时控制', '介入手术／麻醉计时 · 暂停或继续', 18.18, 42.35, 18.28, 43.42117, 'dsa', .04),
      viewpoint('DSA麻醉与辅助设备', '麻醉工作站、备用呼吸机、移动吸引及抢救设备', 18.90, 37.10, 17.00, 37.70, 'dsa', -.08),
      viewpoint('DSA 控制室', '双屏操作台 · FHC1814整块防护观察玻璃', 12.55, 37.20, 17.90, 39.00, 'control', -.10),
      viewpoint('男更衣室', '急诊部 · 医护换装与值班区', 54.0, 15.85, 54.9, 16.8, 'staff'),
      viewpoint('急诊值班室', '医护休息 · 普通木床、枕被和工作台', 45.80, 21.60, 45.60, 18.60, 'duty', -.17),
      viewpoint('东侧急诊值班室', '医护休息 · 普通值班床与原斜角围护', 55.40, 13.40, 58.60, 14.30, 'duty', -.16),
      viewpoint('急诊示教会议室', '原图长桌与双侧12席 · 讲台、院徽讲话桌及大屏', 42.50, 21.60, 37.90, 19.50, 'meeting', -.06),
      viewpoint('示教会议室讲台', '西侧大屏 · 斜置讲话桌、电脑与医院院徽', 37.05, 20.35, 35.55, 21.30, 'meeting', -.04),
      viewpoint('手术室入口', '横拉门 · 手动拉手、墙脚脚踏槽与绿色手术中屏', 4.45, 23.05, 2.70, 24.691, 'or', -.12),
      viewpoint('DSA 入口', '防护横拉门 · 手动拉手、墙脚脚踏槽与绿色放射中屏', 17.50, 34.0, 15.95, 35.399, 'dsa', -.16),
      viewpoint('输液区入口导向', '电梯厅出门右转 · 输液、急诊手术与DSA', 40.044, 9.50, 40.044, 14.37, 'infusion', .24),
    ],
  },
  3: {
    title: '急诊病房 · 留观 · EICU', caption: '急诊护理单元 / 病房 / 急诊重症监护',
    source: '建筑 16 · 三层平面图', ceiling: 3.0,
    views: [
      viewpoint('急诊病房走廊', '急诊部 · 护士站与病房', 33.2, 14.85, 30.0, 13.7, 'ward'),
      viewpoint('五人间入口', '急诊病房走廊 · M1521 病房门', 27.60, 15.45, 27.60, 19.20, 'ward'),
      viewpoint('急诊病房 · 五人间', '急诊部 · 住床、床头设备带与围帘', 28.15, 18.0, 29.1, 21.0, 'ward'),
      viewpoint('EICU', '急诊重症监护 · 监护仪与床旁吊臂', 3.37, 22.5, .58, 25.81, 'resus'),
      viewpoint('急诊留观', '急诊部 · 北侧留观病房', 33.4, 6.82, 29.3, 6.88, 'ward'),
      viewpoint('病区入口导向', '电梯厅出门右转 · 急诊病房、护士站与EICU', 40.014, 9.50, 40.014, 14.37, 'ward', .24),
    ],
  },
};

const roomKinds = {
  急诊摆药: 'pharmacy', 急诊妇产科: 'clinic', 急诊妇科: 'clinic', 心电: 'ecg', 心电图室: 'ecg', 口腔科: 'dental', 胸痛卒中: 'clinic',
  眼科: 'clinic', 急诊眼科: 'clinic', 耳鼻喉科: 'clinic', 急诊耳鼻喉科: 'clinic', 清创室: 'treatment', 急诊创伤科: 'clinic', 急诊综合科: 'clinic', 急诊儿科: 'clinic',
  B超: 'ultrasound', 超声科: 'ultrasound', CT: 'ct', DR: 'dr', 控制室: 'control', 探视门厅: 'inpatient', 急救大厅: 'hall',
  抢救观察: 'resus', 抢救室: 'resus', 创伤复苏单元: 'resus', 抢救: 'resus', EICU: 'resus', 隔离: 'resus',
  处置: 'treatment', 处置间: 'treatment', 治疗室: 'treatment', 洗胃: 'treatment', 刷手准备: 'scrub', 刷手: 'scrub',
  病员准备: 'prep', 洗消: 'scrub', 准备: 'prep', 恢复区: 'prep', 预留急诊手术: 'or', DSA: 'dsa',
  急诊检验: 'lab', 检验大厅: 'lab', 采样: 'sampling', 试剂库: 'store', 水处理: 'plant', 清洗: 'scrub',
  成人输液区: 'infusion', 儿童输液区: 'infusion', 雾化: 'infusion', 注射: 'treatment', 穿刺: 'treatment',
  护士站: 'nurse', 预检分诊: 'triage', 挂号收费: 'reception', 导医: 'desk', 工作站: 'nurse', 配餐: 'service',
  更衣室: 'locker', 男更衣室: 'locker', 女更衣室: 'locker', 更值: 'locker',
  首席值班: 'duty', 值班: 'duty', 休息室: 'duty', 医务人员休息室: 'duty', 急诊值班: 'duty',
  '阅片/值班': 'control', 急诊示教会议: 'meeting', 谈话: 'office', 谈话间: 'office', 办公: 'office', 主任: 'office', 医办: 'office',
  卫生间: 'wc', 残厕: 'wc', 盥洗间: 'wash', 卫浴: 'wash', 洁具: 'store', 被服: 'store', 倒便: 'wash',
  污物间: 'store', 污物库: 'store', 污物暂存: 'store', 暂存: 'store', 库房: 'store', 材料库: 'store', 存放: 'store',
  设备间: 'plant', 配电室: 'plant', 新风机房: 'plant', 排烟机房: 'plant', 风机房: 'plant', 汇流排: 'plant',
  器械室: 'store', 工具间: 'store', '器械/仪器': 'store', UPS: 'plant', 弱电间: 'plant', 电井: 'plant',
  开水: 'service', 晾衣: 'service', 晾晒: 'service', 污洗: 'wash', 阳台: 'balcony', 避难间: 'service',
  病员电梯厅: 'lift', 污物电梯厅: 'lift', 前室: 'corridor', 合用前室: 'corridor', 扩大前室: 'corridor',
  候诊: 'waiting', 等候: 'waiting',
};

const manualRooms = {
  1: [ ['内科住院部入口', 'inpatient', 42.2, 29.15], ['医护工作站', 'nurse', 26.25, 22.06],
    ['急诊交通核', 'lift', 8.8, 10.5], ['急救平台', 'hall', 29.0, 34.1] ],
  2: [ ['成人隔离', 'resus', 29.5, 11.5], ['儿童隔离', 'resus', 15.15, 9.58],
    ['大型输液', 'infusion', 17.8, 23.45], ['检验科值班', 'duty', 62.4, 13.01],
    ['检验科办公', 'office', 63.9, 7.75], ['检验科办公', 'office', 64.5, 12.64] ],
  3: [ ['EICU 准备', 'prep', 6.17, 37.8], ['急诊病房走廊', 'corridor', 33, 15],
    ['急诊留观走廊', 'corridor', 30, 6.9], ['EICU', 'resus', 2.3, 32.8], ['EICU', 'resus', 2.3, 22.55] ],
};

function area([ring]) {
  return Math.abs(ring.reduce((sum, [x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    return sum + x * b - z * a;
  }, 0) / 2);
}

function enrich(floor) {
  const displayNames = {
    眼科: '急诊眼科', 耳鼻喉科: '急诊耳鼻喉科', 急诊妇产科: '急诊妇科',
    心电: '心电图室', 口腔科: '急诊口腔科', B超: '超声科', 残厕: '卫生间', 预留急诊手术: '急诊手术室',
  };
  // 建筑16 has a two-line “EICU / 准备” label in the southern preparation
  // room. The reviewed manual label below names that cell once; do not turn
  // the EICU prefix into a second intensive-care district.
  const preparation = floor.id === 3 ? floor.rooms.find(p => inPolygon(p, 6.17, 37.80)) : null;
  const labelled = floor.labels.flatMap(([name, [x, z]]) => {
    if (preparation && ['EICU', '准备'].includes(name) && inPolygon(preparation, x, z)) return [];
    const kind = roomKinds[name] ?? (/^[2345]人间$/.test(name) ? 'ward' : null);
    return kind ? [{ name: displayNames[name] ?? name, sourceLabel: name, kind, x, z }] : [];
  });
  const districts = [...labelled, ...manualRooms[floor.id].map(([name, kind, x, z]) => ({ name, kind, x, z }))];
  const staffRooms = clinicDutyRooms[floor.id] ?? [];
  for (const { name, anchor: [x, z] } of staffRooms) districts.push({ name, kind: 'duty', x, z, clinicDuty: true });
  for (const restroom of RESTROOMS[floor.id]) {
    const [x, z] = restroom.anchor;
    let room = districts.find(p => p.kind === 'wc' && Math.hypot(p.x - x, p.z - z) < .3);
    if (!room) { room = { x, z, kind: 'wc' }; districts.push(room); }
    room.name = restroom.name;
    room.restroom = restroom.id;
  }
  for (const place of districts) {
    const poly = floor.rooms.find(p => inPolygon(p, place.x, place.z));
    if (poly && area(poly) < 280) place.poly = poly;
  }
  return { ...floor, ...DIRECTORY[floor.id], doors: medicalDoorFitouts(floor), y: LEVELS[floor.id], districts, staffRooms };
}

export const FLOORS = source.floors.map(enrich);

export function currentRoom(floor, x, z) {
  if ((floor.exteriorCanopies ?? []).some(canopy => inPolygon(canopy.deck, x, z)))
    return { name: '住院部入口 · 门廊', kind: 'inpatient' };
  const outdoor = outdoorSurfaces(floor).find(p => inPolygon(p.polygon, x, z));
  if (outdoor) return { name: outdoor.name ?? '急诊药房 · 北门外平台与台阶', kind: outdoor.kind ?? 'pharmacy' };
  const pharmacy = floor.windows.find(w => w.type === 'pharmacy');
  if (pharmacy && x > pharmacy.a[0] + .12 && x < pharmacy.a[0] + 1.4
    && z > pharmacy.a[1] && z < pharmacy.b[1]) {
    return { name: '急诊药房 · 取药窗口', kind: 'pharmacy' };
  }
  const ranked = floor.districts.map(p => ({ p, d: Math.hypot(x - p.x, z - p.z) }))
    .sort((a, b) => a.d - b.d);
  const enclosed = ranked.find(({ p, d }) => p.poly && d < 8.0 && inPolygon(p.poly, x, z));
  const fallback = floor.id === 1 && x > 33.8 && x < 49.0 && z > 14.9 && z < 30.2
    ? { name: '探视门厅', kind: 'inpatient' } : { name: '通行走廊', kind: 'corridor' };
  return enclosed?.p ?? (ranked[0]?.d < 3.85 ? ranked[0].p : fallback);
}

export function department(floor, room, x, z) {
  const inLobby = floor === 1 && (room.kind === 'inpatient' || room.name === '病员电梯厅'
    || (x > 34 && x < 49 && z > 14.1 && z < 35) || (x > 38.1 && x < 43.3 && z > 8.2 && z < 14.6));
  return inLobby ? '内科住院部入口' : '急诊部';
}
