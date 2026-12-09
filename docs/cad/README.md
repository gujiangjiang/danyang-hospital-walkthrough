# CAD 图纸与复核

[文档总目录](../README.md) · [开发维护指南](../guides/maintenance.md)

## 原始施工图

以下文件是未经改写的原始矢量 PDF。平面统一按①–⑮轴 **65.100 m** 校准，楼面标高为0、4.500、9.000 m。

| 图纸 | 楼层 |
| --- | --- |
| [建筑14 一层平面图](source/建筑_14_一层平面图_A0%282%29.pdf) | 1F |
| [建筑15 二层平面图](source/建筑_15_二层平面图_A0%282%29.pdf) | 2F |
| [建筑16 三层平面图](source/建筑_16_三层平面图_A0%282%29.pdf) | 3F |

## 图层、构件与房间标注

- [三层CAD字形、说明与房间名称全图复核](audits/cad-full-audit.md)：注记路径过滤、原始墙柱门窗保护和全图复核方法。
- [CAD描述文字与实体构件复核](audits/cad-notes.md)：注记路径、图层、原文和坐标。
- [CAD房间识别文字清单](audits/cad-room-labels.md)：逐项房间文字与独立回归。
- [三层墙柱矢量复核](audits/columns-cad.md)：全部结构柱和墙体路径核对。

## 房间与通道平面

- [诊室设备与通行](room-layouts/clinic-circulation.md)
- [急诊通道与儿科门口](room-layouts/corridor-cad.md)
- [DSA与手术区原图](room-layouts/dsa-cad-review.md)
- [急诊摆药与发药窗口](room-layouts/emergency-pharmacy-cad.md)
- [抢救大厅墙垛与地面导引](room-layouts/walls-routes-cad.md)

提取器默认从 `source/` 读取三张平面图，生成数据写入 `src/data/generated/`。可复现命令和检查范围见[开发维护指南](../guides/maintenance.md#重新提取图纸)。住院楼B1及4–16F参考图由维护者按需通过 `--pdf-dir` 指定，不属于这组三张低层原图。
