# 丹阳市人民医院 · 3D 空间漫游

[![版本 1.42.2](https://img.shields.io/badge/version-1.42.2-256d4a)](changelog.md#1422)

基于建筑 CAD 图纸制作的第一人称 3D 预览。可以查看急诊部与内科住院楼的空间、就医动线、导视以及室内陈设。

## 离线体验

打开 [`dist/index.html`](dist/index.html) 的文件页面，选择 **Download raw file** 下载，再用 Chrome、Edge 或 Safari 打开。场景、地图和材质都在同一个 HTML 中，下载后可离线漫游。

## 参观范围

| 楼层 | 可查看的空间 |
| --- | --- |
| B1 | 楼梯间、电梯厅可达；未开放区域出口门锁定 |
| 1F | 急救大厅、预检分诊、诊室、药房、CT／DR、抢救大厅和住院部门厅 |
| 2F | 成人及儿童输液、隔离用房、雾化台、检验采样、急诊手术室、DSA 和医护用房 |
| 3F | 急诊病房、留观、护士站和 EICU |
| 4–16F | 楼梯间、电梯厅可达；病区出口门锁定，结构框架可在楼层地图逐层查看 |

LT1、LT2 连通 B1–16F，LT3 连通 1–4F。急诊电梯 JZ1、JZ2 最高到 15F，病员电梯和污物梯最高到 16F；B1 由 JZ1、JZ2、DT3、DT5 停靠。到达未开放楼层后，可在交通区内行走并原路返回；面对锁定出口可查看提示。

各层交通区共用三楼的楼梯间与梯厅样式，包含楼层索引、当前位置图及消火栓。住院梯厅保留南北出口，内部交通门正常通行；首层门位与不同电梯停靠范围按各层配置适配。维护方式见[交通区共用组件](docs/building/structure/transport-components-review.md)。

## 操作

| 功能 | 键盘与鼠标 | 触屏 |
| --- | --- | --- |
| 行走与转向 | `W`／`A`／`S`／`D` 行走，上下键前后移动、左右键转向；按住左键拖动可环顾，`Shift` 快走 | 屏幕方向键移动，拖动画面环顾 |
| 开门与交互 | 普通门默认靠近开门；可在漫游设置中切换为按 `E` 开门。`E` 也用于呼梯、选层和查看设备 | 点按当前交互提示 |
| 查看地图 | 按 `M` 或点击「楼层地图」，按科室选择观察点；1–3F 可切换「CAD 对照」 | 点按「楼层地图」和观察点 |
| 本层俯视 | 点击「本层俯视」，按 `Esc` 或点击「返回漫游」退出 | 使用对应的页面按钮 |

## 本地快速启动

使用 Node.js 22.12 或更新版本，在项目根目录运行：

```sh
npm ci
npm run dev
```

打开 <http://127.0.0.1:5196/>。运行 `npm run build` 可生成离线交付文件 `dist/index.html`。

## 项目目录树

```text
GPT3D/
├── docs/
│   ├── README.md               # 文档总目录
│   ├── cad/                    # 原始图纸、CAD 审查与房间平面复核
│   │   ├── source/             # 建筑 14–16 原始 CAD 图纸（PDF）
│   │   ├── audits/             # 全图审查、房间标注与矢量核对
│   │   └── room-layouts/       # 房间及通道 CAD 复核
│   ├── building/               # 建筑构造、外立面、开口、楼梯与吊顶
│   ├── spaces/                 # 科室空间、设备布置与专项验收
│   ├── wayfinding/             # 楼层地图、导视与消防疏散资料
│   ├── runtime/                # 渲染、按需加载与性能记录
│   ├── guides/                 # 开发维护指南
│   ├── deployment/             # Cloudflare 部署说明
│   ├── media/                  # 跨主题参考图
│   └── releases/               # 历史版本专项归档
├── dist/
│   └── index.html              # 可下载离线漫游的单文件产物
├── scripts/
│   ├── build/                  # 产物检查
│   ├── cad/                    # 图纸提取与核对
│   ├── ceilings/               # 吊点采集、吊顶排布与验收
│   ├── checks/                 # 场景、浏览器与漫游回归
│   └── shared/                 # 脚本共用路径配置
├── src/
│   ├── main.js                 # 前端入口
│   ├── app/                    # 漫游启动与场景状态
│   ├── assets/                 # 项目静态资源
│   ├── building/               # 墙柱、门窗、楼梯、吊顶和外立面
│   ├── data/                   # 楼层定义和地图观察点
│   │   ├── config/             # 手工核对的楼梯几何
│   │   └── generated/          # 平面、塔楼与吊顶生成数据
│   ├── interaction/            # 行走、开门、电梯和设备交互
│   ├── models/                 # 家具、医用设备、灯具和标牌模型
│   ├── render/                 # 材质、纹理、灯光与渲染
│   ├── scene/                  # 楼层装配、净空碰撞和按需加载
│   ├── spaces/                 # 各科室陈设布置与导视
│   └── ui/                     # 操作界面、地图和中英文文案
├── index.html                  # 开发页面入口
├── package.json                # 项目依赖与命令
├── package-lock.json
├── vite.config.js              # 开发与单文件构建配置
├── worker.js                   # Cloudflare Worker 入口
├── wrangler.jsonc              # Worker 配置
├── wrangler.pages.jsonc        # Pages 配置
├── AGENTS.md                   # 项目协作约定
├── changelog.md                # 版本变更记录
└── README.md
```

## 项目资料

- [文档总目录](docs/README.md)：按主题浏览设计依据、维护指南及验收记录。
- [原始图纸与 CAD 复核](docs/cad/README.md) · [建筑复核](docs/building/README.md) · [科室空间复核](docs/spaces/README.md)
- [开发维护指南](docs/guides/maintenance.md) · [房间目录](docs/wayfinding/room-directory-review.md) · [导视说明](docs/wayfinding/wayfinding.md) · [部署指南](docs/deployment/cloudflare.md)
- [版本变更记录](changelog.md)
