# 住院部门厅与楼梯围护复核

复核日期：2026-12-07。修复前版本：1.16.20；交付版本：1.16.21。

后续调整：用户进一步确认内窗需要通视，并指出门厅两侧柱错位及窗下侧送风口。本页保留1.16.21的图纸解读和阶段结果；当前内窗通视、连续包柱、送风口及家具落地处理见[后续复核](furniture-lobby-review.md)。下文“玻璃后保留完整白墙”的画面属于旧版本。

## 门厅二层原图意图

建筑14的「探视门厅」与建筑15的「门厅上空」共同确定一、二层通高空间。二层保留楼板挑空，周边墙、柱和窗上封板仍须连续围合；不能因为二层室内陈设未加载，就省去从一层可见的建筑构件。

建筑15朝向门厅的北侧分成三跨现状内窗，西边两跨属于急诊示教会议室，东边一跨属于急诊值班室。其原始四线框在 `CURTWALL2863–2866`、`CURTWALL2811–2814`、`CURTWALL2808–2810`，圈注 `22542–22584` 明确写有「现状内窗」。这三组窗的净跨、轴线和完整框厚均从原始矢量读取，分别约为2.798、6.401、2.739米；完整厚度182毫米，内框线间距约59毫米。

![建筑15：现状内窗与新增防火墙](inpatient-lobby/cad-2-inner-window.png)

同一张图在室内侧另画了一道防火墙，完成面约为 `z=22.648–22.830 m`；原内窗总成约为 `z=23.008–23.190 m`。图例指定防火墙为150厚加气混凝土砌块墙、耐火极限不低于3小时；备注要求上下框架梁按本页详图防火加固。现状内窗和新增防火墙具有不同位置与用途，不能将防火墙删掉后把房间与大厅贯通，也不能将现状内窗误判成实墙。

![建筑15：防火墙图例](inpatient-lobby/cad-2-legend.png)

![建筑15：框架梁防火加固详图](inpatient-lobby/cad-2-beam-detail.png)

这张平面图未给出内窗窗台、窗顶和梁高的独立立面尺寸。当前内窗以窗台0.90米、窗顶2.52米作预览；梁边封板接至下一层，保持原挑空与图纸墙线。模型显示的玻璃没有附加未经图纸确认的防火等级。

## 门厅问题与修正

| 问题 | 原因与处理 |
| --- | --- |
| 一层仰视二层出现大片缺墙、缺柱 | 按需加载的二层远景外壳只保留外墙和楼梯墙。现将门厅四周的CAD墙柱、三跨内窗及防火墙纳入常驻建筑围护，并保留完整模型切换。 |
| 一、二层交界留空 | 原梁边封板只到4.21米，但此处上层楼板挑空，无法由290毫米楼板补齐。现接至4.50米，墙、柱和窗上封板同步连续接层。 |
| 三跨现状内窗变成白墙 | 未被专门核对的内部CURTWALL被通用规则转换成实墙。现局部切除错误墙带，按原完整窗框恢复，保留后方独立防火墙。 |
| 二层东南柱下外墙角缺失 | 建筑15 `WALL4478/4479` 两条不同长度的面线之间被简化成三角缺角。现补回原方角，与原柱及外窗端部相接。 |

修正写入提取脚本；内窗开口在全局房间和精度处理之后恢复，避免无关区域因几何重排发生偏移。原门厅通道、住院入口三组玻璃门和二层挑空保留。

三层门厅周边复核范围与二层缺角原图：[建筑14](inpatient-lobby/cad-1-lobby.png)、[建筑15](inpatient-lobby/cad-2-lobby.png)、[建筑16](inpatient-lobby/cad-3-lobby.png)、[建筑15东南柱下方角](inpatient-lobby/cad-2-southeast-corner.png)。本轮修复恢复图纸中缺失的围护与构件连续性；平面未提供的梁截面和窗竖向尺寸仍属于预览补全。

| 视角 | 修复前 | 修复后 |
| --- | --- | --- |
| 从一层仰视北侧内窗与梁边 | ![北侧缺墙](inpatient-lobby/lobby-north-before.webp) | ![北侧三跨内窗与连续围护](inpatient-lobby/ends-desktop-lobbyNorth.webp) |
| 东侧墙柱与层间交界 | ![东侧缺墙和断开的柱面](inpatient-lobby/lobby-east-before.webp) | ![东侧围护与柱面接层](inpatient-lobby/ends-desktop-lobbyEast.webp) |

![门厅西侧原墙柱和挑空接边](inpatient-lobby/ends-desktop-lobbyWest.webp)

![现状内窗框恢复，后方独立防火墙保留](inpatient-lobby/ends-desktop-lobbyWindows.webp)

玻璃后方仍能看到白色防火墙，这是两道构造在原图中的位置关系。三跨现状窗框已恢复，但此处没有把房间改成可透视门厅的开放玻璃隔断。

![触屏仿真：东侧墙柱与二层内窗](inpatient-lobby/ends-mobile-lobbyEast.webp)

## LT1–LT3图纸与围护

建筑14的LT1东侧由直墙接斜墙，只画一圈外围围护；B1参考平面也未画两道平行井壁。B1参考图仅用于辅助辨别原意，和新图不一致的水平定位以建筑14–16原CAD内墙线为准。

![建筑14：LT1原单道围护](inpatient-lobby/cad-1-lt1.png)

![B1参考图：LT1原外围墙](inpatient-lobby/cad-b1-lt1.png)

修复前B1端部围护仍沿用旧的简化导航边界：LT1在 `x=52.550 m` 提前转斜，地上一层实墙则在 `x=52.840 m` 转折、由 `(52.840,11.020)` 斜接至 `(52.148,11.712)`。因此从一楼下望，地下墙向梯井内错进，墙顶和上层实墙形成台阶状双层轮廓。旧半平台也沿用该缩小斜角。

LT2地下端部同样使用简化边界，东侧与真实内墙线相差约90–150毫米；4F两座端部围护也来自相同的旧生成逻辑。LT3从1F起步，B1没有该楼梯；其4F端部需与三层原墙线相接。

LT2还存在共享墙叠加：B1框架北外墙内表面位于 `z=0.176 m`，比楼梯原净空边界 `z=0.120 m` 多伸入约56毫米；南侧楼梯墙与DT5电梯井墙的实体厚度重叠。B1参考图见[LT2裁图](inpatient-lobby/cad-b1-lt2.png)。

`src/building/vertical/stairs.js` 现以 `enclosures` 中真实内墙线生成140毫米厚的连续拼角围护，B1采用建筑14、4F采用建筑16的轮廓；地下半平台也按该轮廓接至墙面。原梯段和较保守的导航边缘保留。地下墙在一层门口不再生成与楼面重合的向上封顶面，保持单层门底。

`scripts/cad/extract/ward_structure.py` 同步裁齐B1与4F共享的框架墙、柱及井壁，并保留裁切前 `endStairReference`，重复生成不会继续侵蚀墙体。`endStairWalls` 将相同的楼梯墙轮廓同步至框架地图。B1原框架侵入楼梯净空的面积由0.35284平方米降至零；裁切范围以外的原墙体保持一致。

| LT1从一楼向B1看 | 画面 |
| --- | --- |
| 修复前：提前转折的地下斜墙露出第二层轮廓 | ![LT1双层墙台阶](inpatient-lobby/lt1-before.webp) |
| 修复后：地下与地上一道内墙连续相接 | ![LT1斜墙对齐](inpatient-lobby/ends-desktop-lt1.webp) |

![LT1地下半平台接至真实斜墙](inpatient-lobby/ends-desktop-lt1B1.webp)

![LT2端部与共享墙同步对齐](inpatient-lobby/ends-desktop-lt2.webp)

![LT1的4F端部](inpatient-lobby/ends-desktop-lt1Top.webp)

![LT3的4F端部](inpatient-lobby/ends-desktop-lt3Top.webp)

## 验证

原图检查通过 `check_plans.py`、`check_scene.py`、`check_lobby_cad.py` 与 `check_stair_cad.py`。门厅检查直接核对三跨四线窗框、80处防火墙及39段原墙线；楼梯检查覆盖建筑14–16共283处原PDF墙线采样。`extract_plans.py` 重新提取与当前 `src/data/generated/plan-data.json` 逐字节一致；框架数据使用 `--podium-only` 重建，也与当前 `src/data/generated/ward-structure.json` 逐字节一致。

浏览器专项使用桌面Chrome及390×844、DPR 3的触屏设备仿真。下表计数为每端的覆盖范围，两端均通过。

| 检查 | 覆盖与结果 |
| --- | --- |
| 门厅远景、二层加载后、释放后 | 每种状态1304条墙柱、190条玻璃、36条防火墙、830条交界及15条挑空射线；三种状态结果一致，三组入口门和开放通道正常 |
| 五处楼梯端部 | 1272条墙面、176条跨层接缝、88条单道内墙和34条地下平台接墙射线 |
| 三座楼梯原围护 | 3023条墙面、100条柱面、521条门窗上沿及33条窗面射线 |
| 平台、全程上下楼 | 九处平台、262条平台边及234条端部墙射线；六条路线6728次移动、880条承托及880条净空采样，最小预览净空2.952米 |
| 七个入口与门底 | 自动、手动共14种状态，4422次移动、90处地面采样；三层72帧、648个门底像素，重叠像素为零 |
| 扶手与实体梯底 | 130处接头、1005处扶手采样、484根立杆、610条靠墙净空射线；22个实体梯段、308级踏步及176处梯底采样 |
| 默认按需加载导航 | 六条楼梯路线6728次移动、六种门口状态1458次移动、两次乘梯，端部围护与完整模型一致 |
| B1电梯及框架地图 | 四部电梯八次乘梯、536次进出移动、七处井口及两处备用房间检查；24个上部梯段与14个框架层地图正常 |

单道内墙检查允许楼梯衬墙背面与外墙、井壁实体相接的隐藏接触面，同时拒绝侵入净空或隔空出现的另一道内墙。B1、4F构造截图按真实平台高度放置观察者，并等过渡遮罩完全透明后采集。

专项入口：

```sh
python3 -m scripts.cad.checks.structure.lobby_cad
python3 -m scripts.cad.checks.structure.stair_cad
TEST_ARTIFACTS='<输出目录>' node scripts/checks/spaces/public/check_lobby_browser.mjs
TEST_ARTIFACTS='<输出目录>' node scripts/checks/building/stairs/check_stair_ends_browser.mjs
```

四部B1电梯与框架地图复用 `scripts/checks/spaces/ward/check_ward_traffic.mjs` 的 `checkWardTraffic`，在完整模型中独立运行。数值、截图索引、源码与离线产物SHA-256保存在[验证记录](inpatient-lobby/validation.json)。触屏结果是浏览器仿真，未据此声称完成实体手机实测。

## 离线交付

`npm run build` 生成约1.80 MB的生产单文件，Cloudflare检查确认输出仅包含一个HTML文件，没有夹带原PDF。桌面与触屏仿真均直接打开 `dist/index.html`，从公开地图依次进入探视门厅、急诊示教会议室、急诊值班室，离开至三层EICU值班室后再重访三处观察点，最后返回门厅；每端八次跳转均完成，楼层标识及地图关闭状态正确，无运行异常。

生产文件中 `window.__hospital` 不存在，离线验收只通过公开按钮、地图目录和鼠标环顾完成。门厅仰视画面在初次到达及跨层重访后均采集，二层室内陈设与独立防火墙保持正常。

![离线版：跨层重访后仰视住院门厅](inpatient-lobby/offline-desktop-lobby-final.webp)

![离线版：二层急诊示教会议室](inpatient-lobby/offline-desktop-meeting.webp)

![离线版：二层急诊值班室](inpatient-lobby/offline-desktop-duty.webp)

离线触屏仿真：[门厅重访](inpatient-lobby/offline-mobile-lobby-final.webp)、[示教会议室](inpatient-lobby/offline-mobile-meeting.webp)、[急诊值班室](inpatient-lobby/offline-mobile-duty.webp)。
