# 家具落地、门厅内窗与连续包柱复核

复核日期：2026-12-07。基线：1.16.21；交付版本：1.16.22。

1.20.0重新设计了检验采样窗口、补齐检验配套设备，并完善门厅候诊、自助终端和中间两组整体圆角包柱，见[后续CAD复核及实景](../laboratory/lab-lobby-review.md)。

后续1.16.23按用户要求恢复急诊值班室原图的四床、一桌、两柜，移除窗侧连体高柜；当前房间布局及离线产物见[急诊值班室复核](../emergency/emergency-duty-review.md)。本页图片、数量及指纹保留为1.16.22阶段记录。

## 本轮问题与处理

| 用户反馈 | 原因及修正 |
| --- | --- |
| 检验科实验工作台悬浮 | 原柜身最低点为离地170毫米，没有底座。补上120毫米高的内收底座，并让柜身连续接至台面底；台面和台上设备高度保持原位。 |
| 其他家具类似悬浮 | 检查全层实际摆放及公共家具模型。为检查床、牙椅、检查椅、光学仪器台、值班床、会议椅、器械柜、药架、冷藏柜、机柜、刷手池等补齐脚垫或底座；坐便器补落地陶瓷底脚，晾晒架脚套接地。壁挂小便器与悬吊影像屏按实际安装形式核对。 |
| 住院门厅内窗仍像墙砖 | 上一轮只恢复了原窗框和玻璃，室内侧的整面实体墙仍遮挡窗后视线。本轮按用户要求，将三跨预览窗洞贯通至房间侧，补齐完整进深的窗台、洞口侧面和窗上墙；保留玻璃碰撞与窗洞以外的实墙。 |
| 门厅两侧柱跨层错位、镂空 | 建筑14、15的同轴柱轮廓存在30–62毫米的前后偏差，东南角二层柱的回折也更宽。为两侧四组原柱建立一致的连续包柱完成面，裁掉被包柱覆盖的旧墙面；去掉挑空中段按层重复的踢脚和金属护板。 |
| 窗下墙带缺少侧送风口 | 按用户圈出的墙带，在三跨内窗下方分别设置连续百叶侧送风口，包含嵌入墙面的暗腔、斜向叶片、分段支撑及收边。 |

## 画面对照

| 位置 | 修复前 | 修复后 |
| --- | --- | --- |
| 检验科工作台底部 | ![旧实验台柜身离地170毫米](furniture-lobby/before-lab-reference.webp) | ![实验台底座与柜身连续接地](furniture-lobby/furniture-lab.webp) |
| 门厅内窗及窗下墙带 | ![窗后白墙遮挡视线](furniture-lobby/before-north.webp) | ![通视内窗及百叶侧送风口](furniture-lobby/lobby-desktop-north.webp) |
| 东侧柱接层 | ![东侧柱跨层错台](furniture-lobby/before-east.webp) | ![东侧包柱连续完成面](furniture-lobby/furniture-east.webp) |
| 西侧柱接层 | ![西侧柱跨层错台](furniture-lobby/before-west.webp) | ![西侧包柱连续完成面](furniture-lobby/furniture-west.webp) |

工作台修复前对照使用 `f71a30d:src/props.js` 中旧 `labBench` 几何，在相同位置、相同相机和当前房间中重建；其他修复前门厅截图来自本轮修改前的1.16.21实际场景。

其他落地家具：[药房药架](furniture-lobby/furniture-pharmacy.webp)、[检查床](furniture-lobby/furniture-bed.webp)、[会议室桌椅](furniture-lobby/furniture-meeting.webp)。触屏仿真：[内窗和侧送风口](furniture-lobby/lobby-mobile-north.webp)、[东侧柱](furniture-lobby/lobby-mobile-east.webp)、[西侧柱](furniture-lobby/lobby-mobile-west.webp)。

## 图纸依据与预览调整

原始PDF及 `src/data/generated/plan-data.json` 的墙柱、内窗数据保持可追溯。两侧柱分别核对建筑14 `COLUMN1278/1334/1336/1175`、建筑15 `COLUMN2010/2060/2068/2062`；连续包柱按对应上下层轮廓的外包范围生成，属于装修完成面处理。

三跨原内窗继续采用建筑15 `CURTWALL2863–2866`、`2811–2814`、`2808–2810` 的水平位置与宽度。原图另有室内侧加气混凝土防火墙，本轮按用户要求在三维预览的同一窗高范围内贯通窗洞；原图的独立墙线保留在CAD来源数据中。预览玻璃未标注未经确认的耐火等级。窗台0.90米、窗顶2.52米和风口3.78–4.03米为当前预览尺寸。

内窗通视后，一层门厅能看到的二层示教会议室、急诊值班室及相邻陈设会随视角加载；离开门厅后释放。这样既保留房间的实际围护和陈设，也避免玻璃后出现空场景。

原图裁图和上一轮楼梯复核见[1.16.21复核归档](inpatient-lobby-review.md)。

## 验证入口

```sh
python3 -m scripts.cad.checks.structure.lobby_cad
python3 -m scripts.cad.checks.structure.columns
TEST_ARTIFACTS='<输出目录>' node scripts/checks/spaces/public/check_lobby_browser.mjs
TEST_ARTIFACTS='<输出目录>' node scripts/checks/browser/check_furniture_browser.mjs
```

`scripts/checks/spaces/placement/check_furniture_grounding.mjs` 检查全层家具在合批前的实际最低点及工作台的连续承托；`scripts/checks/spaces/public/check_lobby_details.mjs` 检查窗洞全厚度的双向通视、两侧柱面跨层接缝和风口暗腔。截图与最终验证记录随离线版本一并归档。

全层实际摆放625处，其中549件落地家具／设备通过最低点检查，76件按墙挂、柱挂或吊装形式记录；29类公共落地模型和15条工作台底座／柜身侧向射线通过。底部检查允许圆形脚轮的有限边数带来的毫米级几何离地误差，最大允许8毫米；本轮补齐的底座与脚垫均接至楼层完成面。

桌面和390×844触屏仿真都通过门厅远观、进入二层及跨层返回三种状态。每种状态检查1304条墙柱、190条玻璃、54条窗上下实墙、830条层间连接及15条挑空射线；另检查132条全厚度双向玻璃视线、528条柱面射线（含192条接缝射线）和60条风口射线，确认百叶间有可见暗腔。三组原入口门和门厅北侧通道保持可用。

原图检查确认253个柱的来源轮廓与PDF填充逐一匹配，误差小于3毫米；三跨原窗、80处独立防火墙来源和39段门厅原墙线仍可追溯。

受影响房间的通行和安装专项再次通过：11间诊室、8处值班房、17间机房的29组设备、4组刷手／清洗池、12间辅助用房以及会议室与值班室路线正常。完整模型的167扇窗、4组玻璃隔断和253个柱的饰面检查通过；门厅柱新增651处连续白色饰面采样。

按需加载回归在桌面、触屏仿真每端完成112次观察点访问、56个生产离线地图点、六条楼梯路线6728次移动、1458次门口移动和两次乘梯。房间能随内窗视角加载并在离开门厅后释放，暂时加载失败和手动重试均可恢复，重访后的资源占用保持在既有预算内。

## 离线预览

1.16.22生产文件约1.80 MB，输出为单个HTML，不包含原PDF或开发调试入口。桌面与触屏仿真均从公开地图进入探视门厅、急诊检验、示教会议室、急诊值班室，离开至三层后返回门厅，六次跳转无运行异常。

![离线版公开地图：跨层返回门厅，玻璃后方房间和窗下百叶正常](furniture-lobby/offline-desktop-lobby-revisit.webp)

离线仿真截图：[检验科](furniture-lobby/offline-desktop-lab.webp)、[触屏门厅](furniture-lobby/offline-mobile-lobby-revisit.webp)、[触屏检验科](furniture-lobby/offline-mobile-lab.webp)。

最终专项结果、源码与产物SHA-256保存在[验证记录](furniture-lobby/validation.json)。触屏结果为Chrome设备仿真。
