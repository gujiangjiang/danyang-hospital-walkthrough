# 电梯轿厢装修复核

[返回门厅资料](README.md) · [开发维护指南](../../guides/maintenance.md)

## 设计依据

本次提供的三张轿厢实拍作为装修风格参考：两侧为拉丝不锈钢墙面与通高竖向操纵面板，上部黑玻璃内显示蓝色楼层和运行方向，下部采用圆形金属按钮；背墙中央设置楼层索引。

项目按既有 CAD 轿厢边界装配此风格。院名与楼层索引沿用现有深绿导视，补充银灰分缝墙板、双侧操纵面板、黄色紧急呼叫标识、圆管扶手、金属踢脚、深色石材边框与绿色细嵌条。吊顶设置四只嵌入式筒灯、回风口与周边灯带。实拍中的品牌、额定载重、救援编号和上部科室分布不作为本项目设备参数或房间数据。

## 停靠范围

楼层按钮与背墙索引共用 `LIFT_STOPS`；上部病区名称取自现有楼层导视内容。

| 电梯 | 停靠楼层 | 当前可乘梯范围 |
| --- | --- | --- |
| DT1、DT2、DT4 | 1–16F | 1–3F |
| DT3、DT5 | B1、1–16F | B1、1–3F |
| JZ1、JZ2 | B1、1–15F | B1、1–3F |

未停靠楼层不生成轿厢按钮；停靠但暂未开放的4F以上按钮显示灰色锁定标记。开放楼层使用蓝色灯环，当前层或运行目标层以亮白灯环提示。轿厢仍通过 `E` 或屏幕交互提示进入选层界面。

## 模型与维护入口

- [`cabin.js`](../../../src/models/elevators/cabin.js)：墙板分缝、背墙索引、扶手、地面与吊顶。吊顶面保持离地2.44米，避开固定厅门门楣的2.41米底面；背墙索引底边离地0.95米，高于0.85米扶手。
- [`control-panel.js`](../../../src/models/elevators/control-panel.js)：左右共用的操纵面板、圆形楼层按钮、数字盲文点阵、灯环及附属构件。板宽0.402米，楼层按钮中心离地0.89–1.202米；扶手从面板后方开始布置。
- [`elevator-cabin.js`](../../../src/render/screens/elevator-cabin.js) 与 [`elevator-floor.js`](../../../src/render/screens/elevator-floor.js)：按钮、面板、索引与动态楼层画面。轿厢竖屏和厅门横屏分别绘制，避免比例拉伸。
- [`elevator-finishes.js`](../../../src/render/materials/elevator-finishes.js)：共用拉丝钢、黑玻璃与灯环材质。静态构件在轿厢内合批，活动门与可变灯环独立保留。

## 专项验收

`node scripts/checks/spaces/public/check_elevator_cabins_browser.mjs` 检查7部轿厢的左右面板、实际停靠按钮、锁定状态、显示屏和索引可见性、筒灯开口与进出轿厢通行，覆盖桌面/触屏、完整/按需场景，并生成背墙、操纵面板和地面截图。

厅门门楣与轿厢衔接沿用 `node scripts/checks/spaces/public/check_lift_headers_browser.mjs`；离线产物以 `npm run build` 生成后直接打开复测。
