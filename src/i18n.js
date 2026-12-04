export const LANGUAGE_KEY = 'danyang-walkthrough:language';

const english = {
  brandSubtitle: 'Internal Medicine Building · Walkthrough',
  floorMap: 'Floor map', settings: 'Settings', help: 'Controls', about: 'About',
  mapLocation: 'Map location', coverEyebrow: 'First-person · Design preview',
  coverSubtitle: 'Emergency Department', inpatient: 'Inpatient Building',
  coverIntro: 'Explore the emergency hall, imaging, infusion, laboratory and emergency care areas in a first-person 3D preview.',
  buildingScene: 'Building the 3D scene', viewMapFirst: 'View the floor map',
  openFloors: 'Open for walkthrough', reservedFloors: 'Inpatient wards · reserved',
  scaleLabel: 'Plan grid scale', viewpoints: 'Viewpoints',
  viewpointsHint: 'Choose a viewpoint or walk and ride the elevator to explore.',
  mapFoot: 'Grid axes ①–⑮ total 65.100 m · 4–15F reserved',
  resetView: 'Return to the emergency hall', elevatorFloors: 'Select a floor',
  openElevatorFloors: '1–3F available', language: 'Language', interfaceLanguage: 'Interface language',
  settingsNote: 'Changes apply immediately. Elevators still require a call and floor selection.',
  aboutProject: 'Danyang People’s Hospital · 3D Walkthrough',
  aboutAuthor: 'Author: Department of Orthopedics, Danyang People’s Hospital — Gu Jiangjiang',
  closeAbout: 'Close About', closeMap: 'Close map', closeElevator: 'Close elevator panel',
  closeSettings: 'Close settings', closeHelp: 'Close controls', closeExhibit: 'Close equipment details',
  guideSource: 'Floor plan', cadCompare: 'CAD overlay',
  mapWall: 'Walls / columns', mapGlass: 'Glass', mapLift: 'Elevator', mapViewpoint: 'Viewpoint',
  viewpointsTitle: 'Viewpoints',
  doorMode: 'Door behavior', autoDoor: 'Open automatically when approached',
  autoDoorHelp: 'Default. Doors open as you approach and close after you leave.',
  manualDoor: 'Press E to open', manualDoorHelp: 'Face the door and press E or select the prompt.',
  movement: 'Move', lookAround: 'Look around', fastWalk: 'Run', releaseMouse: 'Release mouse',
  enterScene: 'Enter 3D walkthrough',
  mouse: 'Mouse', moveHelp: 'Move forward, left, backward or right. Hold Shift to run.',
  mouseHelp: 'Hold the left mouse button and drag to look around; release to stop. Use the left and right arrow keys to turn.',
  actionHelp: 'Call elevators, choose a floor, inspect equipment, or open a door when manual mode is enabled.',
  settingsHelp: 'Doors open automatically by default. Change this in Settings at the top right.',
  mapHelp: 'View floor plans, your location and key viewpoints. On touchscreens, use the direction pad and drag to look around.',
};

const chinese = {
  brandSubtitle: '内科病房楼 · 空间漫游', floorMap: '楼层地图', settings: '漫游设置', help: '操作说明', about: '关于',
  mapLocation: '平面定位', coverEyebrow: '第一人称 · 设计方案预览', coverSubtitle: '急诊部', inpatient: '内科住院部',
  coverIntro: '走进急救大厅、影像检查、输液检验和急诊护理单元，体验从图纸到空间的尺度与动线。',
  buildingScene: '正在构建 3D 场景', viewMapFirst: '先看楼层地图', openFloors: '开放漫游',
  reservedFloors: '内科标准病房 · 电梯预留', scaleLabel: '平面轴网尺度', viewpoints: '观察点',
  viewpointsHint: '选择位置可直接查看；也可在场景中步行、乘梯前往。',
  mapFoot: '①—⑮ 轴总长 65.100 m · 4–15F 预留', resetView: '回到一层急救大厅',
  elevatorFloors: '电梯选层', openElevatorFloors: '1–3F 开放', language: '语言 / Language',
  interfaceLanguage: '界面语言', settingsNote: '更改立即生效。乘电梯仍需呼叫和选层。',
  aboutProject: '丹阳市人民医院 · 3D 空间漫游', aboutAuthor: '作者：丹阳市人民医院 骨科 顾江江',
  closeAbout: '关闭关于', closeMap: '关闭地图', closeElevator: '关闭电梯面板', closeSettings: '关闭设置',
  closeHelp: '关闭操作说明', closeExhibit: '关闭设备说明', cadCompare: 'CAD 对照',
  mapWall: '墙体／柱', mapGlass: '玻璃', mapLift: '电梯', mapViewpoint: '观察点',
  doorMode: '开门方式', autoDoor: '靠近自动开门', autoDoorHelp: '默认。走到门前即开门，离开后自动关闭。',
  manualDoor: '按 E 开门', manualDoorHelp: '面向门，出现提示后按 E 或点击提示。',
  enterScene: '进入三维漫游', mouse: '鼠标', moveHelp: '按前、左、后、右方向行走，按住 Shift 快走。',
  mouseHelp: '按住鼠标左键拖动画面环顾，松开即停止。也可用左右方向键转向。',
  actionHelp: '操作电梯、查看设备，或在「按 E 开门」模式下开门。电梯先呼叫，进轿厢后再按 E 选层。',
  settingsHelp: '默认靠近即开门；可在右上角「漫游设置」切换。',
  mapHelp: '查看楼层平面、当前位置和主要观察点。触屏可用方向按钮移动，拖动视角。',
};

const names = new Map(Object.entries({
  '急诊部': 'Emergency Department', '内科住院部入口': 'Inpatient Entrance',
  '急诊电梯': 'Emergency Elevator', '污物电梯': 'Service Elevator', '病员电梯': 'Passenger Elevator',
  '急救大厅': 'Emergency Hall', '挂号收费窗口': 'Registration & Cashier',
  '急诊摆药': 'Emergency Pharmacy', '急诊药房 · 取药窗口': 'Emergency Pharmacy · Collection',
  '急诊药房取药窗口': 'Emergency Pharmacy Collection Window', '急诊摆药工作区': 'Pharmacy Dispensing Area',
  '急诊妇科北侧 · 原图2200发药窗、半幅玻璃与双电脑工位': 'North of gynecology · CAD 2200 dispensing window, partial glazing and two workstations',
  '原图双发药桌 · 分类药架、摆药核对台与冷藏柜': 'CAD-positioned dispensing desks · medication shelves, checking bench and refrigerator',
  '急诊综合科': 'Emergency General Clinic', '急诊创伤科': 'Emergency Trauma Clinic',
  '创伤科值班室': 'Trauma Staff Room', '抢救室': 'Resuscitation Room',
  '急诊儿科': 'Emergency Pediatrics', '儿科值班室': 'Pediatrics Staff Room',
  '妇产科值班室': 'Obstetrics and Gynecology Staff Room', '心电科值班室': 'ECG Staff Room',
  '口腔科值班室': 'Dentistry Staff Room', '胸痛卒中科值班室': 'Chest Pain and Stroke Staff Room',
  '眼科值班室': 'Ophthalmology Staff Room', '耳鼻喉科值班室': 'ENT Staff Room',
  'CT 检查室': 'CT Room', 'DR 检查室': 'DR Room', '心电': 'ECG Room', '心电图室': 'ECG Room',
  '探视门厅': 'Visitor Lobby', '急诊电梯厅': 'Emergency Elevators', '病员电梯厅': 'Passenger Elevators',
  '污物电梯厅': 'Service Elevator Lobby', '急诊眼科': 'Emergency Ophthalmology',
  '急诊耳鼻喉科': 'Emergency ENT', '急诊妇科': 'Emergency Gynecology',
  '急诊妇科检查床': 'Gynecology Examination Couch', '胸痛卒中': 'Chest Pain and Stroke Clinic',
  '口腔科': 'Emergency Dentistry', '急诊口腔科': 'Emergency Dentistry', 'B超': 'Ultrasound', '超声科': 'Ultrasound',
  '转角电脑诊桌 · 口腔综合治疗椅': 'L-shaped workstation · integrated dental treatment chair',
  '横置检查床 · 门侧转角隐私帘': 'Sideways examination couch · entrance-side privacy curtain',
  '急诊就诊指引': 'Emergency Visit Guide', '急诊科宣传栏': 'Emergency Department Information',
  '预检分诊': 'Triage', '挂号收费': 'Registration & Cashier', '卫生间': 'Restroom',
  'CT': 'CT', 'DR': 'DR', '急诊输液区': 'Emergency Infusion', '成人输液区': 'Adult Infusion',
  '儿童输液区': 'Pediatric Infusion', '急诊检验': 'Emergency Laboratory', '急诊检验入口': 'Laboratory Entrance',
  '急诊手术室': 'Emergency Operating Room', 'DSA': 'DSA', '男更衣室': 'Men’s Changing Room',
  '手术台 · 无影灯与麻醉设备': 'Operating table · surgical lights and anesthesia equipment',
  '急诊手术室 · 拉手开门': 'Emergency Operating Room · Pull handle to open',
  'DSA · 拉手开门': 'DSA · Pull handle to open',
  '急诊手术室 · 脚踩开门': 'Emergency Operating Room · Foot switch', 'DSA · 脚踩开门': 'DSA · Foot switch',
  '横拉门 · 手动拉手、墙脚脚踏槽与绿色手术中屏': 'Sliding door · pull handles, recessed foot switch and green operating display',
  '防护横拉门 · 手动拉手、墙脚脚踏槽与绿色放射中屏': 'Shielded sliding door · pull handles, recessed foot switch and green radiation display',
  '手术室入口': 'Operating Room Entrance', 'DSA 入口': 'DSA Entrance',
  'DSA C臂与吊臂': 'DSA C-arm and Suspension', 'DSA 控制室': 'DSA Control Room',
  '床尾正面 · 检查床居中、完整吊装C臂与影像屏': 'Foot-end view · centered table, ceiling C-arm and imaging display',
  '侧面查看连续机架、回转关节与吊轨承托': 'Side view · connected gantry, swivel joints and ceiling carriage',
  '双屏操作台 · FHC1814整块防护观察玻璃': 'Dual-screen console · continuous FHC1814 shielded viewing pane',
  'EICU 准备': 'EICU Preparation',
  '急诊病房走廊': 'Emergency Ward Corridor', '五人间入口': 'Five-bed Ward Entrance',
  '急诊病房 · 五人间': 'Emergency Five-bed Ward', 'EICU': 'EICU', '急诊留观': 'Emergency Observation',
  '急救大厅': 'Emergency Hall', '急诊四联玻璃入口': 'Four-panel Glass Entrance',
  '急诊候诊区窗户': 'Emergency Waiting Area Window', '诊室走廊导视': 'Clinic Corridor Wayfinding',
  '抢救大厅入口': 'Resuscitation Hall Entrance', '抢救室谈话间': 'Resuscitation Consultation Room',
  '影像科入口导视': 'Imaging Entrance Wayfinding', '综合科洗手池': 'Clinic Hand-wash Basin',
  '抢救与床旁监护': 'Resuscitation & Bedside Monitoring', 'CT 扫描机': 'CT Scanner',
  'DR 数字化摄影': 'Digital Radiography', '急诊检验 · 样本工作台': 'Laboratory Sample Bench',
  'DSA 介入设备': 'DSA Equipment', 'EICU 床旁设备': 'EICU Bedside Equipment',
  '一层': '1F', '二层': '2F', '三层': '3F',
  '急诊部 · 预检分诊与挂号候诊': 'Emergency triage and registration waiting area',
  '一层急救大厅 · C2815 半幅玻璃窗、无障碍低台': 'Ground-floor emergency hall · accessible C2815 cashier window',
  '扩大前室 · FMZ1523 门、封堵墙和走廊': 'Expanded lobby · FMZ1523 door and corridor',
  '扩大前室 · FMZ1523 门、诊桌与后侧值班室': 'Expanded lobby · clinic desk and staff room',
  '检查床 · 双 L 形诊桌与电脑': 'Examination couch · two L-shaped desks with computers',
  '诊室后侧 · 到顶玻璃、值班床与床尾衣柜': 'Behind the clinic · full-height glazing, staff bed and fitted wardrobe',
  '转角电脑诊桌 · 截石位检查床': 'L-shaped workstation · lithotomy examination couch',
  '急诊部 · 创伤复苏床、独立吊塔与心电监护': 'Trauma beds, ceiling pendants and ECG monitoring',
  '急诊医技 · 扫描机与防护观察窗': 'Emergency diagnostics · scanner and shielded viewing window',
  '急诊医技 · 数字化摄影': 'Emergency diagnostics · digital radiography',
  '转角电脑诊桌 · 心电图机与检查床': 'L-shaped workstation · ECG cart and couch',
  '转角电脑诊桌 · 测光、验光与裂隙灯': 'L-shaped workstation · lensmeter, autorefractor and slit lamp',
  '转角电脑诊桌 · 电子喉镜与检查椅': 'L-shaped workstation · video laryngoscope and examination chair',
  '转角电脑诊桌 · 床旁隐私帘': 'L-shaped workstation · examination couch and privacy curtain',
  '转角电脑诊桌 · 超声诊断仪与检查床': 'L-shaped workstation · ultrasound cart and examination couch',
  '内科住院部入口 · 导医及病员电梯': 'Inpatient entrance · reception and passenger elevators',
  '急诊交通核 · JZ1 / JZ2': 'Emergency stairs and elevators · JZ1 / JZ2',
  '内科住院部 · 病员梯组': 'Inpatient building · passenger elevators',
  '两侧固定玻璃 · 中间双扇可开启': 'Fixed glass sidelights · central pair opens',
  '候诊沙发背墙 · 外窗与原墙轴线': 'Waiting-area sofa wall · window on the existing facade line',
  '双面竖向科室牌 · 竖屏叫号 · 实墙分隔': 'Double-sided department sign · queue display · solid partitions',
  'M1823 双扇门 · 竖排抢救大厅 · 地面引导': 'M1823 double doors · resuscitation signs and floor wayfinding',
  '医患沟通用房 · 工作台与墙体净空': 'Consultation room · desk and wall clearance',
  'CT 防护门 · 放射中灯箱 · 科室牌及叫号屏': 'Shielded CT door · radiation sign and queue display',
  '图纸原位圆盆 · 感应龙头与手卫生配件': 'CAD-positioned hand-wash basin and fittings',
}));

const floorTitles = ['Emergency & Diagnostics', 'Infusion · Laboratory · Surgery', 'Emergency Wards · Observation · EICU'];

export function initialLanguage(saved) {
  if (saved === 'zh-CN' || saved === 'en') return saved;
  const preferences = navigator.languages?.length ? navigator.languages : [navigator.language || 'zh-CN'];
  for (const preference of preferences) {
    const language = preference.toLowerCase();
    if (language.startsWith('zh')) return 'zh-CN';
    if (language.startsWith('en')) return 'en';
  }
  return 'en';
}

export function text(key, language) {
  return language === 'en' ? english[key] ?? key : chinese[key] ?? key;
}

export function displayName(value, language) {
  return language === 'en' ? names.get(value) ?? value : value;
}

export function floorTitle(id, language) {
  return language === 'en' ? floorTitles[id - 1] : ['急诊急救 · 急诊医技', '急诊输液 · 检验 · 手术', '急诊病房 · 留观 · EICU'][id - 1];
}
