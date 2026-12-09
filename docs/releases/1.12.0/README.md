# 1.12.0 交付与验证

发布日期：2026-12-06。

本次版本统一收录影像阅片／值班房、全楼办公设备、医护及配套用房、EICU公共走廊引导线和房间目录优化。各独立改动的图纸依据、数值及实景保存在相应专项文档；当前源码及离线交付的最终验收以本目录的正式记录为准。

| 内容 | 当前配置与验证入口 |
| --- | --- |
| 三层房间目录 | 一层8组35点、二层5组13点、三层3组7点，共16组55点；[目录专项](../../wayfinding/room-directory-review.md) |
| 影像阅片／值班室 | 西房4席、东房1席，共4床、2柜；[影像房复核](../../spaces/diagnostics/imaging-reading-review.md) |
| 电脑、打印及电话 | 70套电脑外设、28台打印复印机、43台固定电话；[电脑](../../spaces/equipment/computer-peripherals-review.md)、[打印机](../../spaces/equipment/office-printers-review.md)、[电话](../../spaces/equipment/office-phones-review.md) |
| 医护及配套用房 | [三层医护用房](../../spaces/ward/third-floor-support-review.md)、[十二间配套功能用房](../../spaces/ward/support-rooms-review.md) |
| EICU引导线 | 沿北侧公共走廊至西侧入口；[路线复核](../../wayfinding/eicu-route-review.md) |
| CAD保护 | 三张原PDF、平面提取数据和楼梯数据保持与`5a26c91`一致；[标准检查](validation-standard.json) |

## 正式记录

- [最终完整浏览器回归、源码及离线HTML指纹](validation.json)
- [21项标准与CAD检查](validation-standard.json)
- [目录专项及其进程退出记录](../../wayfinding/room-directory/validation.json)
- [55处保留机位的坐标比较](../../wayfinding/room-directory/camera-preservation.json)
- [室外平台、外立面及4–15F锁定专项](../../wayfinding/room-directory/outdoor-validation.json)

完整回归覆盖桌面、Chrome触屏设备仿真和直接打开的离线HTML，逐一检查55个房间跳转，并复核门的两种模式、地图与CAD切换、电梯跨层、4–15F锁定、楼梯和既有设备专项。目录专项另检查分区展开收起、数量、编号、键盘操作、切层状态及英文显示。触屏设备仿真不代替实体手机实测。

正式记录仅接受测试进程实际退出0的结果，保存受测源码、脚本及离线HTML的SHA256；版本元数据同步后重建产物，并再次比对这些指纹。完整回归生成的全部截图保留文件名、字节数及指纹，桌面、触屏、离线各三层地图另存于`current-screenshots/`。

## 早期诊断

目录优化前的61点回归曾输出完整断言JSON和321张截图，但在浏览器清理阶段卡住，最终超时退出143。其[诊断记录](baseline-validation.json)、[当时的标准检查](baseline-standard.json)和`screenshots/`中的九张旧地图仅用于追溯，不能计为完整回归通过，也不能代表当前55点目录或交付指纹。

目录优化后另有一次完整回归在进入离线HTML检查后，被执行环境的进程守护器停止，未生成最终退出记录；这次中断也不计为通过。保留中断日志后，使用相同应用、回归脚本及离线HTML重新执行，由同一流程管理预览服务与测试生命周期，正式结果仍以实际退出0及指纹匹配为准。

这些记录验证本地构建及离线交付；生产部署是否生效须另行核验。
