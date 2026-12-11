# 病区走廊移动设备

## 参考与模型

三层原有布草车用大块白色几何体表示被服，辨识度不足，现以两辆移动查房车、两辆护士治疗车替换。四车是室内预览陈设，不作为原 CAD 的固定设施或院方实际设备配置。

- 查房车参考 [Rollsys 的四脚电脑车](https://www.rollsys.com/en/product-576108/Dual-Monitor-Mobile-Computer-Cart-with-Locking-Drawer-BA-003DT.html)和 [SAIKANG 医用电脑车](https://saikangmedical.com/en/products/all/medical-trolley/medical-computer-cart/)，采用单屏，显示器与独立主机、键盘、鼠标复用项目电脑组件，另建升降立柱、供电电池、主机托架、展开的键鼠托盘、两侧握柄与理线。
- 治疗车参考[乐康 B0113 实物](https://www.vedeng.com/p/V540713.html)的蓝白双层车架，以及[方格双抽屉治疗车](https://www.sjooo.com/sell/show-667880.html)的收纳配置。模型包含双抽屉、三面不锈钢护栏、侧推手、器械盘、棉球罐、消毒液、无菌敷料、两只分类桶及锐器盒。
- 两类车均有四只直径100毫米的万向双轮脚轮，其中前两只带制动踏板；轮胎、轮毂、轮叉、转向盘和承重连接连续。模型按组件合批，并保留按需加载、资源释放和重新构建。

模型分别位于 `src/models/equipment/medical/carts/mobile-workstation.js` 和 `treatment-cart.js`，脚轮由同目录 `cart-caster.js` 共用。

## 四处分散停放

布局入口为 `src/spaces/ward/corridor-carts.js`。建筑16的北侧走廊实墙面为 z=5.792／8.010，病房主走廊为 z=14.49／16.71；停放方向使操作面朝通道，设备与墙面扶手留隙。

| 位置 | 设备 | 平面中心 x、z（米） | 朝向（弧度） |
| --- | --- | --- | --- |
| 北侧走廊西段 | 移动查房车 | 11.70、7.43 | π |
| 北侧走廊中段 | 护士治疗车 | 30.35、7.43 | π |
| 病房主走廊中段 | 护士治疗车 | 29.90、15.04 | 0 |
| 病房主走廊东段 | 移动查房车 | 48.90、16.13 | π |

碰撞按完整外廓登记：查房车0.74×0.88米，治疗车0.98×0.66米，包含展开托盘、握柄与侧挂桶。每辆车使用独立加载范围，避免四辆车一起常驻。地图三层新增「病区移动查房车」「病区护士治疗车」两处观察点。

## 专项核对

运行 `node scripts/checks/spaces/ward/check_corridor_carts_browser.mjs`，检查四车数量与类型、四处分散距离、门洞与门扇避让、碰撞外廓、相邻通道、脚轮落地、电脑外设、跨层卸载与返回重建，并直接打开断网的 `dist/index.html` 访问两处地图观察点。近景覆盖四辆车和两处离线观察点；只核对本次受影响的设备与病区走廊。

本次四车检查、四处卸载／重建以及两处断网观察点均通过；结果见[验收数据](corridor-carts/checks.json)，离线近景见[移动查房车](corridor-carts/workstation.jpg)和[护士治疗车](corridor-carts/treatment.jpg)。
