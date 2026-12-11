# 急诊入口手消毒站

入口左侧原模型是感应手消毒支架，白色长方体没有液位窗和用途标识，出液结构过于简化。本次依据[落地感应消毒设备实物](https://cleanstar.com.au/products/automatic-touchless-sanitiser-soap-dispenser-floor-stand-drip-tray)及[带液位窗和接液盘的出液机](https://alpineindustries.com/product/automatic-hands-free-liquid-gel-hand-sanitizer-soap-dispenser-with-drip-tray-1200-ml-white/)重做室内预览模型。

- 机身由圆角后壳和独立前盖组成，增加盖缝、锁孔、蓝色液位窗、刻度、状态指示和「手消毒液」标签。
- 下方明确建出向下的出液嘴、红外感应窗、接液盘、防溅格栅和承托支架，保留伸手空间；出液嘴约1.04米，接液盘约0.85米。
- 上方提示牌使用原比例的手掌／水滴图示及「请先消毒双手」「免接触 · 感应出液」「伸手至出液口下方」，让用途从入口来向即可辨认。
- 底部采用细分圆形配重盘、橡胶支点和可调伸缩立柱；整体约高1.57米，碰撞按0.46×0.48米覆盖底盘与接液盘。

模型入口为 `src/models/fixtures/sanitizer-stand.js`，图示在 `src/render/screens/hand-hygiene.js`，位置在 `src/spaces/emergency/arrival.js`：x=16.36、z=40.65米，操作面朝急诊入口。机身与提示牌为实际几何和画布纹理，可直接包含在离线单文件里。地图一层「接诊与候诊」增加「急诊入口手消毒站」观察点。

局部验收覆盖键鼠与触屏场景的入口通道、门洞避让、底盘／托盘碰撞、按需加载跨层重建，以及直接打开断网的离线产物。检查入口轴 x=17.157、z=39.8–43.5米一段的行走净空，并从正面与斜侧确认图示、出液嘴和接液盘。

键鼠与触屏两组检查全部通过，未发生脚本异常；[验收记录](hand-hygiene/checks.json)及离线[桌面实景](hand-hygiene/desktop.jpg)、[触屏实景](hand-hygiene/touch.jpg)已保存。
