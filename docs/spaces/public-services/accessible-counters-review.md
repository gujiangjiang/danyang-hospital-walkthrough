# 导医与预检分诊患者侧高低台

复核日期：2026-12-08。交付版本：1.26.1。

## 服务台面

此前两处台体均有0.75米员工工作台，但患者侧被整圈0.96米高台包围。现在参考护士站，将患者侧改成高、低两个水平服务段，中间采用平顺曲线过渡，台面侧边的色条跟随同一曲线升降。

| 位置 | 患者低台 | 站立高台 | 高低过渡 | 患者侧外立面 |
| --- | --- | --- | --- | --- |
| 导医台 | 北段，0.75米 | 南段及L形回折，0.96米 | 0.60米长平顺上升 | 连续前板及落地踢脚 |
| 预检分诊台 | 面向台体的右段，0.75米 | 左段，0.96米 | 0.56米长平顺下降 | 连续前板及落地踢脚 |

两处低台的水平面延伸至患者侧边缘，患者侧前板与踢脚从高台连续包到低台，前板上缘跟随平顺过渡，外立面保持完整。导医台沿用建筑14的完整L形轮廓、南端约0.50米圆角和东墙回折；分诊台的两个外圆角分别按所在高、低台高度连续收口。

导医台的纸巾、洗手液、指南架和登记纸笔集中在南段高台，北段低台保留开敞服务面。分诊台的扫码拍卡一体机和登记纸笔放在低台，血压计放在高台。两处各保留两套员工电脑、座椅、电话及原有共用设备，员工侧低工作台、腿部空间及高台下收纳继续可用。

## 双面吊牌

分诊台正上方采用与导医相同的浅色双面吊牌，两面显示「预检分诊 / PRE-EXAMINATION / TRIAGE」。牌宽2.18米、高0.38米，两根金属吊杆及顶座接至3.18米实际吊顶，牌底净高2.72米。牌面朝向跟随原斜向分诊台，两面均核查视线，两处共用同一吊牌模型。

核实导医南侧吊杆原位于平板灯内部：原吊点为(46.5799, 19.91305)，灯具中心(46.801, 19.83)、尺寸0.60×0.60米。将整块吊牌向大厅侧微移0.14米，两个吊点的X改为46.4399，长边方向位置及吊杆间距沿用原设置。70×50毫米顶座的东边缘距灯具西边缘约0.0361米，两块顶座均落在实际吊顶板上。

## 实际画面

| 查看内容 | 桌面 | 触屏仿真 |
| --- | --- | --- |
| 导医高低台及吊牌 | ![导医北低南高的患者侧台面](accessible-counters/desktop-guide-front.jpg) | [触屏](accessible-counters/touch-guide-front.jpg) |
| 导医低台完整前板 | ![导医水平低台及连续封闭外立面](accessible-counters/desktop-guide-low.jpg) | [触屏](accessible-counters/touch-guide-low.jpg) |
| 导医吊杆避开灯具 | ![导医吊牌顶座固定到灯具旁的吊顶板](accessible-counters/desktop-guide-mounts.jpg) | [触屏](accessible-counters/touch-guide-mounts.jpg) |
| 导医L形圆角回折 | [圆角](accessible-counters/desktop-guide-corner.jpg) | [触屏](accessible-counters/touch-guide-corner.jpg) |
| 导医员工工位 | [员工侧](accessible-counters/desktop-guide-staff.jpg) | [触屏](accessible-counters/touch-guide-staff.jpg) |
| 分诊高低台及吊牌 | ![分诊左高右低台面及双面吊牌](accessible-counters/desktop-triage-front.jpg) | [触屏](accessible-counters/touch-triage-front.jpg) |
| 分诊低台完整前板 | ![分诊扫码、纸笔及连续落地前板](accessible-counters/desktop-triage-low.jpg) | [触屏](accessible-counters/touch-triage-low.jpg) |
| 分诊过渡曲线及外角 | [斜向](accessible-counters/desktop-triage-angle.jpg) | [触屏](accessible-counters/touch-triage-angle.jpg) |

坐姿复核采用约1.20米视点高度。触屏使用390×844的Chrome设备仿真。几何专项、跨层重载、断网访问结果及受测离线文件SHA-256记录在[validation.json](accessible-counters/validation.json)。

## 验收结果

`npm run build`及Cloudflare单文件检查通过，生产HTML约2.07 MB。桌面与触屏仿真分别通过60条过渡高度射线、308条前板与踢脚连续封闭射线；导医台8件物品／设备承托、168处内外通路采样、分诊患者设备及电脑外设承托、两处员工工位腿部空间均正常。

两块吊牌共4面视线、4处吊杆承托、20处顶座中心／角点的实际吊顶板射线及112次顶座与灯具／风口完整轮廓检查均通过，避让检查包含20毫米余量。默认按需加载中，导医台、分诊台及各自吊牌跨层释放后重新生成，完整复查通过。

断网直接打开`dist/index.html`，从公开地图依次访问急救大厅、探视门厅、三楼EICU，再返回急救大厅和探视门厅，两端各5次访问均正常，无运行异常。断网画面见[桌面急救大厅](accessible-counters/desktop-offline-emergency.jpg)、[桌面探视门厅](accessible-counters/desktop-offline-inpatient.jpg)及对应[触屏大厅](accessible-counters/touch-offline-emergency.jpg)／[触屏门厅](accessible-counters/touch-offline-inpatient.jpg)。

复测入口：先启动默认5196端口开发服务器并执行`npm run build`，再执行`TEST_ARTIFACTS=docs/spaces/public-services/accessible-counters node scripts/checks/spaces/public/check_accessible_counters_browser.mjs`。
