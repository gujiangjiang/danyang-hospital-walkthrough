# 三楼 EICU 地面引导路线复核

本页归档连续细线阶段的通道纠错。当前地面样式已替换为[入口总览与文字箭头](floor-guides-review.md)，三楼地贴仅限西侧 EICU 区域，普通病房侧不铺设。

复核日期：2026-12-06。依据建筑16原始主平面及提取后的原公共通道边界；不修改墙柱、门窗、原始PDF、提取平面或楼梯。

## 问题与原因

原路线把`(11.4,15.2)`写作EICU途经点，该点实际位于三楼抢救室内。局部寻路和路径平滑只判断障碍物与行走半径，不能区分公共通道和可开门进入的治疗用房，因此从两端门穿越抢救室。原有路线检查也只验证碰撞、连续线面、箭头、起点和目的地，未检查公共通道属性。修复前桌面、触屏均复现：九条路线通过旧检查，但EICU路径的101点/段专项采样中有135点落入抢救室。

## 修复范围

EICU路线保留病房主线分支点及西侧原入口终点，改沿东侧公共走廊向北，经过北侧公共走廊后沿西侧通道向南到达EICU入口。路径不再借道抢救室或其他治疗用房。

配置以北侧公共走廊锚点选取原图公共通道多边形，外环及内部房间孔洞共同限定可用区域。途经点、局部寻路、路径平滑及完整箭头边角均检查该范围，行走检查包含0.235米玩家半径。浏览器回归独立选取原公共通道边界，对实际安装路径及箭头逐点验证，避免仅把路线自己声明的点作为依据。

## 验证

- 桌面与触屏各验证九条完整路线：20,727个线面采样、6,909个行走采样、9,416个公共通道边界采样及42个箭头。
- 两端各通过54帧深度与掠视渲染检查、720个可见采样。
- 抢救室内路径专项采样从135点降为0点；把原错误途经点放回，构建路线时会抛出“途经点不在原图公共通道”。
- 离线HTML已由源代码重新构建；完整浏览器回归随后在当前修复代码上重跑，结果以最终发布验证记录为准。

| 位置 | 修复前 | 修复后 |
| --- | --- | --- |
| 抢救室，桌面 | [穿越治疗区](eicu-route/before-eicu-route-rescue-desktop.jpg) | [室内无路线](eicu-route/after-eicu-route-rescue-desktop.jpg) |
| 抢救室，触屏 | [穿越治疗区](eicu-route/before-eicu-route-rescue-touch.jpg) | [室内无路线](eicu-route/after-eicu-route-rescue-touch.jpg) |
| 东侧公共走廊 | [原画面](eicu-route/before-eicu-route-corridor-desktop.jpg) | [改向北侧](eicu-route/after-eicu-route-corridor-desktop.jpg) |
| EICU原入口前 | [原画面](eicu-route/before-eicu-route-entrance-desktop.jpg) | [原终点保留](eicu-route/after-eicu-route-entrance-desktop.jpg) |

[原图局部](eicu-route/cad-eicu-route.png)、[修复前数值](eicu-route/before.json)及[修复后专项记录](eicu-route/validation.json)随修复归档。
