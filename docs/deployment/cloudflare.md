# Cloudflare Pages / Workers 部署

本项目可部署为静态三维漫游页面；渲染与交互全部在浏览器运行，不需要服务器端 API。

## 排除原始 PDF

三张原始 PDF 仍留在 GitHub 的 `docs/cad/source/` 目录，供平面提取、校核与后续维护使用；Cloudflare 只发布 Vite 生成的 `dist/`。`vite.config.js` 关闭 Vite 的 `public/` 静态目录复制，构建后 `scripts/build/check-cloud-build.js` 会递归检查产物并在发现 PDF 时失败。因此原始 PDF 不会进入 Pages 上传目录或 Workers 静态资源包。

## Cloudflare Pages

1. 在 Cloudflare Pages 中连接 GitHub 仓库 `danyang-hospital-walkthrough`。
2. Framework preset 选择 **Vite**，构建命令填写 `npm ci && npm run build`，构建输出目录填写 `dist`。
3. 根目录留空，Node.js 版本选 22 或更新版本；预览分支和 `main` 均会生成独立预览/正式部署。

也可在已执行 `npx wrangler login` 的环境手动发布：

```sh
npm ci
npm run build
npx wrangler pages project create danyang-hospital-walkthrough
npm run deploy:pages
```

首次创建 Pages 项目只需执行一次。命令行发布使用 `wrangler.pages.jsonc`，目录参数固定为 `dist`。

## Cloudflare Workers 静态资源

Workers 方式由 `wrangler.jsonc` 将 `dist/` 绑定为静态资源，`worker.js` 将请求交给静态资源服务：

```sh
npx wrangler login
npm ci
npm run build
npm run deploy:worker
```

第一次部署时 Wrangler 会提示选择 Cloudflare 账号。项目启用自定义域名后，静态单文件页面即可直接访问。Workers 配置和 Pages 配置分开维护，不会把 `docs/cad/source/` 或提取脚本发布为静态文件。

## 本地验证

```sh
npm run build
```

构建末尾应显示 `Cloudflare output verified`，并报告 `no source PDFs`。同时会生成可离线打开的 `dist/index.html`。
