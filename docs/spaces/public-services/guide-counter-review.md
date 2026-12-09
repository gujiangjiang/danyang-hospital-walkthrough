# 住院导医台与重症床旁复核

复核日期：2026-12-08。交付版本：1.25.0。

1.26.1增加患者侧高低服务段，保留完整外立面，并修正导医吊牌与灯具的安装冲突。最新画面及尺寸见[导医与预检分诊患者侧高低台](accessible-counters-review.md)。下文为1.25.0的CAD复核与重症床头面板记录。

## 导医台图纸依据

建筑14主平面 `PM-固定家具12323–12326 / 12461 / 12695–12697` 标示导医台的外沿、内侧低台与转角。平面采用原图坐标：西侧外沿 `x=46.4099`，北端 `z=16.6751`，南端 `z=21.7254`，东端收至 `x=49.1100` 的原墙面。长边总长约5.05米、台深约0.80米、短边台深约0.75米；南端约0.50米圆角，高台进深约0.35米。

原图只给出平面，台高和饰面属于装修预览：参考预检分诊，内侧0.75米工作台、外侧0.96米高台；浅色台体和青绿饰条、内收踢脚沿同一圆角连续回折至东墙。北端外角作圆角收口，两个工位保留腿部空间。高台设纸巾、免洗洗手液、就医指南架和登记纸笔；电脑、座机和打印机放在内侧低台。

![建筑14导医台原平面，含南端圆角及至东墙的回折](guide-counter/cad-guide.png)

`scripts/checks/spaces/public/check_reception_furniture.mjs` 的 `checkGuideCounter` 对实际模型检查51条圆角饰面射线、8件台上用品与设备承托、12条工位腿部射线和168处内外通路采样，并检查高台短边及原墙面的衔接。

## 导医吊牌

导医台长边中点正上方采用护士站相同的 `station` 版式：浅色牌面、青绿院内导视色、双面「导医 / INFORMATION」。牌宽1.98米、高0.38米，牌底2.72米；两根金属吊杆和顶座接至该位置3.18米的实际吊顶，不悬挂在门厅挑空范围。

## 重症床头面板

截图中的白色三色接口来自旧 `oxygenPanel`。一二楼抢救床采用与EICU相同的重症床模型，原共用逻辑仍额外生成旧供气面板：背墙距离达到1.60米后，把面板直接放在床头后方1.17米，导致没有墙面或支架承托。三楼7套EICU已采用桥式吊梁，没有这类旧面板。

取消一二楼17套重症／抢救床额外生成的旧面板，供气、电源和监护由每床已有的实际吊塔承担。三楼7套EICU双端桥式吊梁与两间抢救室的实际墙面设备带继续按原配置安装。普通病床及洗胃室的墙面面板保留。

## 画面与验收

| 查看内容 | 桌面画面 | 触屏仿真 |
| --- | --- | --- |
| 导医台与双面吊牌 | ![导医台正面与护士站同款吊牌](guide-counter/desktop-counter.jpg) | [触屏正面](guide-counter/touch-counter.jpg) |
| 南端连续圆角 | ![高台、饰条和台体沿同一圆角回折](guide-counter/desktop-corner.jpg) | [触屏转角](guide-counter/touch-corner.jpg) |
| 内侧低台及工位 | ![两个低台工位与高台下开放收纳](guide-counter/desktop-staff.jpg) | [触屏内侧](guide-counter/touch-staff.jpg) |
| 轮椅朝向 | ![轮椅脚踏转向大厅](guide-counter/desktop-wheelchair.jpg) | [触屏轮椅](guide-counter/touch-wheelchair.jpg) |
| 重症床头 | ![独立旧面板已清除，保留实际供气吊塔](guide-counter/desktop-resuscitation.jpg) | [触屏床头](guide-counter/touch-resuscitation.jpg) |
| 三楼EICU吊梁 | ![EICU双端吊梁与床旁终端](guide-counter/desktop-eicu.jpg) | [触屏EICU](guide-counter/touch-eicu.jpg) |

构建通过，离线单文件约2.06 MB，不含原图PDF。桌面与390×844触屏仿真各检查26张重症床、19套抢救供气吊塔、7套EICU桥式吊梁及33处吊顶承托；5处正常墙面旧面板保留。导医台圆角、物品承托、工位腿部与通路、双面牌视线和轮椅朝向专项通过。

两端分别完成导医台及吊牌跨层释放、重载；断网直接打开生产HTML，从公开地图进入探视门厅、抢救室、EICU，再返回门厅，共4次跳转，无运行异常。触屏为Chrome设备仿真。实际结果及受测离线文件SHA-256见[validation.json](guide-counter/validation.json)，断网画面见[桌面](guide-counter/desktop-offline-lobby.jpg)／[触屏](guide-counter/touch-offline-lobby.jpg)。

复测入口：`TEST_ARTIFACTS=docs/spaces/public-services/guide-counter node scripts/checks/spaces/public/check_guide_counter_browser.mjs`，开发服务器使用默认5196端口。
