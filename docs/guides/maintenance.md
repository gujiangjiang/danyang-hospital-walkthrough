# 开发维护指南

[返回项目首页](../../README.md) · [版本变更记录](../../changelog.md) · [项目协作约定](../../AGENTS.md)

## 找到要修改的文件

| 要修改的内容 | 入口 |
| --- | --- |
| 家具、洁具、医用设备、办公设备、标牌 | [`src/models/`](../../src/models)，按品类和单件查找 |
| 房间布局、科室文案、陈设组合 | [`src/spaces/`](../../src/spaces)，按用途或科室查找。逐房坐标放在对应的 `layout`／`layouts` 文件 |
| 墙柱、楼板、门窗、饰面和吊顶 | [`src/building/`](../../src/building)；通用材质及纹理在 [`src/render/materials/`](../../src/render/materials) |
| 楼层装配、净空与碰撞、按需加载 | [`src/scene/`](../../src/scene)，分别在 `floors/`、`placement/`、`spatial/` 和 `streaming/` |
| 屏幕画面、灯光、渲染与资源 | [`src/render/`](../../src/render)，包括画布纹理、设备画面、视口、合批和资源回收 |
| 开门、电梯、漫游输入和界面 | [`src/interaction/`](../../src/interaction) 和 [`src/ui/`](../../src/ui)。地图观察点在 [`src/data/room-directory.js`](../../src/data/room-directory.js) |
| 图纸与生成数据 | [`docs/cad/source/`](../../docs/cad/source) 保存原始图纸，[`src/data/generated/`](../../src/data/generated) 保存提取的平面、塔楼及吊顶方案 |
| 维护工具 | [`scripts/cad/`](../../scripts/cad) 提取并核对图纸；[`scripts/ceilings/`](../../scripts/ceilings) 计算吊顶；[`scripts/checks/`](../../scripts/checks) 验收建筑、各空间、导视和漫游 |

### 常见修改

- **地面铺装**：[`room-floor-finishes.js`](../../src/building/finishes/room-floor-finishes.js) 使用按实际墙柱、门窗及玻璃框接头提取的 `finishRooms`；大厅按所在饰面连通块选区，收费低位台柜退让与窗口模型共用参数。调整后运行 `node scripts/checks/building/surfaces/check_floor_finishes_browser.mjs`，覆盖桌面完整场景及触屏按需场景；依据与漏边排查见[铺装复核](../building/finishes/room-floor-finishes-review.md)。
- **病房卫浴**：[`seated-toilet.js`](../../src/models/sanitary/seated-toilet.js)、[`toilet-grab-rails.js`](../../src/models/sanitary/toilet-grab-rails.js) 和 [`floor-drain.js`](../../src/models/sanitary/floor-drain.js) 是独立物件，病房选择与摆位在 [`patient-bathroom/`](../../src/spaces/ward/patient-bathroom)。墙砖构造在 [`bathroom-wall-tiles.js`](../../src/building/finishes/bathroom-wall-tiles.js)，使用已核实的门窗裁切边界。
- **护士站**：大屏模型在 [`nursing-display.js`](../../src/models/displays/nursing-display.js)，画面与时钟在 [`nursing-summary.js`](../../src/render/screens/nursing-summary.js)，四处文案与安装位置在 [`nursing-stations/layouts.js`](../../src/spaces/nursing-stations/layouts.js)。
- **治疗车**：1–3F统一使用 [`treatment-cart.js`](../../src/models/equipment/medical/carts/treatment-cart.js) 的蓝色双抽屉模型及 `TREATMENT_CART_SIZE` 完整碰撞尺寸；各空间只维护摆位，避免另建白色简化车。治疗室布局及15处车位专项见[家具与通道复核](../spaces/emergency/treatment-furniture-review.md)。
- **清创器械车**：清创室使用 [`debridement-cart.js`](../../src/models/equipment/medical/carts/debridement-cart.js) 的专用操作车及 `DEBRIDEMENT_CART_SIZE` 完整外廓，与治疗车共用 [`cart-fittings.js`](../../src/models/equipment/medical/carts/cart-fittings.js) 的护栏、器械盘和标签。用品、弯盘内腔、承托与双模式进出使用 `node scripts/checks/spaces/critical-care/check_debridement_cart_browser.mjs` 检查；`--offline-only` 只检查离线观察点及普通鼠标转向。
- **吊顶**：[`src/building/ceilings/`](../../src/building/ceilings) 读取房间分区并统一处理面层和开孔；灯具与风口分别在 [`models/lighting/`](../../src/models/lighting) 和 [`models/hvac/`](../../src/models/hvac)。
- **开关和插座**：独立面板位于 [`models/fixtures/electrical/`](../../src/models/fixtures/electrical)，点位位于 [`spaces/electrical/layouts.json`](../../src/spaces/electrical/layouts.json)（楼层本地 `[x, y, z, 朝向角度]`）。墙面或工位调整后，用 `node scripts/checks/spaces/placement/check_room_electrical_browser.mjs` 检查覆盖率和净空；需重排点位时，开发服务启动后添加 `--write-layout`，再核对差异与观察点。
- **电梯轿厢**：[`models/elevators/cabin.js`](../../src/models/elevators/cabin.js) 装配钢板、扶手、地面及吊顶；[`control-panel.js`](../../src/models/elevators/control-panel.js) 共用左右面板，楼层按钮与背墙索引读取同一停靠表。装修依据、模块和专项验收见[轿厢装修复核](../spaces/lobby/elevator-cabin-review.md)。
- **门窗和导视**：建筑开口改动同时核对三维构造、碰撞、楼层地图。牌体在 [`models/signage/`](../../src/models/signage)，方向、文案及吊点在 [`spaces/wayfinding/`](../../src/spaces/wayfinding) 与对应空间。楼层牌、半平台牌、楼层索引、当前位置牌及公共卫生间侧牌分别使用独立模型，内容与逐处安装位置分开维护，见[导视说明](../wayfinding/wayfinding.md#楼梯楼层索引与公共卫生间)。
- **服务窗台柜收口**：收费窗在 [`cashier.js`](../../src/building/openings/service-windows/cashier.js)，低位退让参数与地面共用 [`cashier-layout.js`](../../src/building/openings/service-windows/cashier-layout.js)。台下封板、踢脚和侧封板须接齐实际墙垛及高低台交界；低位台踢脚为连续L形，侧封板从踢脚顶面起，端部按实际墙面接齐，不能用同面覆盖补缝。使用 `node scripts/checks/building/openings/check_service_counter_closures_browser.mjs` 检查收费、取药和采血窗的正面／斜向贯通及直角处可见材质重叠，见[收口复核](../building/finishes/service-counter-closures-review.md)。
- **踢脚高度**：普通墙面、窗下墙、柱面、楼梯及固定台柜共用 [`finish-dimensions.js`](../../src/data/finish-dimensions.js) 的105毫米；柜身、门板、抽屉及侧封板从踢脚顶面接齐，不能用柜身遮住踢脚。洁净手术间保留R75毫米圆弧墙脚，不叠加普通灰色踢脚。检查可见饰面在104／106毫米两侧的切换及连墙接头，范围与结果见[高度复核](../building/finishes/skirting-height-review.md)。
- **房间门牌**：诊室、清创室及检查／检验科室的公共主入口使用三角牌，叫号屏水平对齐在正下方；不同功能之间的内部连通门按来向标识对侧房间，同功能内门（如洗胃室）不重复挂牌。其他入口使用 [`room-wall-plaque.js`](../../src/models/signage/room-wall-plaque.js) 的双层牌，优先贴本门旁实墙或固定玻璃，容纳不了再用本门上窄横牌；禁止借用邻室转角墙或挤占其门牌。入口归属在 [`entrance-identity.js`](../../src/spaces/wayfinding/entrance-identity.js)，内部双向归属在 [`internal-entrances.js`](../../src/spaces/wayfinding/internal-entrances.js)，须按每扇实际功能门覆盖，不能按房间去重。公共及抢救区卫生间外入口挂牌，厕位、病房卫浴与淋浴内部不设名称牌。选点在 [`room-plaque-mounts.js`](../../src/spaces/wayfinding/room-plaque-mounts.js)，已复核的普通门牌位置、特殊门楣和科室避让在 [`room-plaque-layouts.js`](../../src/spaces/wayfinding/room-plaque-layouts.js)。恢复区使用门前左侧实墙，须同时保留谈话间普通牌；创伤科—清创室连通门两面均使用普通牌。调整后运行受影响楼层的门牌专项，并从实际门前确认视线、开门净空及相邻门牌，不能仅从牌旁检查。尺寸及310处门洞覆盖见[门牌复核](../wayfinding/room-wall-plaques-review.md)。
- **消防疏散路线牌**：门头及路线牌均按 [`emergency-sign-dimensions.js`](../../src/models/signage/emergency-sign-dimensions.js) 固定为33 × 12厘米，牌体厚1厘米（含牌面不超过1.1厘米），禁止随墙段缩放。出口牌贴近门楣实墙安装，背部仅留1毫米；仅改门头时运行 `node scripts/checks/wayfinding/check_emergency_headers_browser.mjs` 核对实际支撑与完整／按需位置。路线箭头牌中心离地0.35米，使用独立低位墙面净空；沿墙设施须在陈设按需加载前通过 `signs.reserveLowRoute` 登记避让范围。当前三层89个箭头全部安装，依据与专项检查见[消防疏散复核](../wayfinding/fire-safety-cad-review.md#低位安装与净空)。
- **消防牌面图形**：人物、门洞与粗杆折角箭头统一在 [`emergency-symbols.js`](../../src/render/graphics/emergency-symbols.js) 定义，双行门头、左右三分区与白色发光配色在 [`emergency-sign-face.js`](../../src/render/screens/emergency-sign-face.js) 组合。左右共用人物与箭头母版，人物轮廓也来自同一路径；维护入口见[牌体复用](../wayfinding/fire-safety-cad-review.md#牌体复用)。

同一种物件通过尺寸、材质、朝向和内容适配不同房间。场景用 `furnishingRig` 登记摆位、净空、碰撞与加载范围；保留 CAD 坐标、设备标记与加载顺序，才能用同一套专项检查对照完整场景和按需场景。

内部连通门不得因门类而统一强制横牌。普通牌先检查固定玻璃与实墙；同一墙面两侧的背靠背门牌分别占用各自安装面。连续短墙垛若能完整承托牌体并避开门框，也可安装普通牌；最后才按实际不足原因使用横牌。房内床、柜或设备妨碍正对牌面站立时，还须从可通行的真实门前来向核对整幅印刷，而不能只用牌旁位置判断可读性。急诊手术间和DSA手术间内侧不设房间名称牌，门外入口牌继续保留；判断来向须跨过原图加厚墙的实际完成面。

## 重新提取图纸

日常前端开发直接读取仓库内的数据。只有需要调整 CAD 几何或布局来源时才运行以下工具。原始图为建筑 14、15、16；以 ①–⑮ 轴 **65.100 m** 校准，1–3F 楼面标高为 **0、4.500、9.000 m**。记录几何修正时注明图号、路径或尺寸依据。

```sh
python3 -m pip install PyMuPDF 'Shapely>=2,<3'
python3 -m scripts.cad.extract.floor_plans
python3 -m scripts.cad.extract.fire_safety
python3 -m scripts.cad.checks.structure.plans
```

- `floor_plans` 默认读取 `docs/cad/source/` 并写入 `src/data/generated/plan-data.json`；可指定 `--pdf-dir` 和 `--output`，先在临时文件中对比差异。
- `fire_safety` 在平面数据更新后读取三张原图中的消防图层与右下角疏散小图，生成 `src/data/generated/fire-safety-data.json`。出口、路线箭头及消火栓坐标保留原始图号、图层和源 PDF 坐标；小图以重复消防设施符号校准到主平面。复核记录见[消防疏散图与设施位置复核](../wayfinding/fire-safety-cad-review.md)。
- `python3 -m scripts.cad.extract.ward_structure --pdf-dir '<2019 初版图目录>'` 生成 B1 与 4–16F 框架；`--podium-only` 仅用当前低层数据更新裙房衔接。依据见[住院楼框架复核](../building/structure/ward-structure-review.md)。
- 手工维护的楼梯井、标高衔接及锁定门配置见 [`src/data/config/stairs.json`](../../src/data/config/stairs.json)。专项校核按主题在 [`scripts/cad/checks/`](../../scripts/cad/checks) 查找。
- 楼梯间、电梯厅的共用样式以建筑16三楼为模板，入口为 [`src/data/transport-access.js`](../../src/data/transport-access.js) 与 `building/vertical/transport-lobbies.js`。运行 `python3 -m scripts.cad.extract.transport` 从现有CAD、吊顶和消防数据更新 `transport-templates.json`，同时裁齐框架接头；运行 `python3 -m scripts.cad.checks.structure.transport` 核对模板。1–3F保留各自CAD围护，高层共用墙柱饰面、门扇、吊顶、索引与消火栓模型；摆位差异写入配置，避免复制整套装配代码。依据及差异见[交通区共用组件](../building/structure/transport-components-review.md)。交通区专项使用 `node scripts/checks/building/stairs/check_transport_access_browser.mjs`，离线实走使用 `node scripts/checks/building/stairs/check_transport_offline.mjs`。
- LT1出口门垛、LT2平台西墙与外门接头的原图依据及局部提取修正见[楼梯平台墙面复核](../building/stairs/stair-landing-walls-review.md)。中央栏杆的去墙范围须止于实际墙面之后，不能直接使用保守导航井口边界；导视门位还须包含实际出口通道。

## 生成和核对吊顶

吊牌、吊塔、围帘或其他顶挂件的安装范围改变时，先启动 `npm run dev`，在另一个终端从仓库根目录运行：

```sh
node scripts/ceilings/collect_mounts.mjs
python3 -m scripts.ceilings.layout
python3 -m scripts.ceilings.check
```

采集结果写入 `scripts/ceilings/mounts.json`，布局结果写入 `src/data/generated/ceiling-plans.json`。`python3 -m scripts.ceilings.draw` 可生成平面示意，实景与布置依据见[吊顶复核](../building/ceilings/ceiling-layout-review.md)。

预检分诊的同高局部顶面、桌角折回收口、双面洗墙与方形回风口由 `src/data/config/triage-ceiling.json` 和 `scripts/ceilings/triage_layout.py` 维护；只重排这块局部时运行 `python3 -m scripts.ceilings.layout --triage-only`，加 `--check` 可核对重复生成，并保留其他已交付空间。相应启停、俯视与跨层重建检查为 `node scripts/checks/building/ceilings/check_triage_ceiling_browser.mjs`，离线文件加 `TEST_OFFLINE=1`。

## 验收与交付

| 改动范围 | 核对方式 |
| --- | --- |
| CAD 墙柱、通行和楼梯 | `python3 -m scripts.cad.checks.structure.plans`、`python3 -m scripts.cad.checks.structure.scene`，需要时再执行相关门窗或墙体专项 |
| 键鼠和触屏输入、楼梯 | `node scripts/checks/runtime/check_input.mjs`、`node scripts/checks/runtime/check_navigation.mjs`；按钮点击范围用 `node scripts/checks/runtime/check_interaction_browser.mjs`，断网产物加 `TEST_OFFLINE=1` |
| 合批、资源释放、按需加载 | `node scripts/checks/runtime/check_resources.mjs`、`node scripts/checks/runtime/check_streaming.mjs` |
| 改动特定房间或物件 | 在 [`scripts/checks/spaces/`](../../scripts/checks/spaces) 选择对应脚本，如病房专项 `node scripts/checks/spaces/ward/check_ward_fitout_browser.mjs` |
| 楼梯、楼层索引及卫生间标识 | 按类型选择 `scripts/checks/wayfinding/check_stair_signs_browser.mjs`、`check_floor_indexes_browser.mjs` 或 `check_restroom_blades_browser.mjs` |
| 消防出口牌、疏散路线牌及消火栓 | `node scripts/checks/wayfinding/check_emergency_signs_browser.mjs` |
| 共用底层或核心流程 | `node scripts/checks/browser/check_browser.mjs` 用实际场景执行集成回归 |

浏览器专项默认访问 <http://127.0.0.1:5196/>，可用 `TEST_URL`、`CHROME_PATH` 和 `TEST_ARTIFACTS` 指定开发地址、浏览器与报告目录。开发时可访问 `?scene=full` 对照完整模型；常规预览和离线产物使用按需加载。触屏验收使用 Chrome 设备仿真。

`npm run build` 更新 `dist/index.html` 并检查构建目录没有源图纸。直接打开构建后的 HTML，复测受影响的操作和观察点。部署方式见 [Cloudflare 指南](../deployment/cloudflare.md)。
