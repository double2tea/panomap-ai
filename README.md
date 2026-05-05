# PanoMap AI

中文 | [English](#english)

一个 AI 全景地图与空间探索工具。你可以上传 360 度全景图，在浏览器里查看、截图、生成新场景，并导出一个轻量的交互式导览 HTML。

PanoMap AI 依赖 `gpt-image-2` 这类图像生成模型生成 360 度全景图，让普通图片查看器变成一个可探索、可延展的 AI 场景系统。它可以被理解为一个轻量版“AI Google Maps / AI 场景地图”：从一张全景出发，继续生成建筑内部、街区转角、房间延伸、虚拟展厅或故事场景，形成可点击进入的空间入口。

[在线体验](https://panomap-ai.pages.dev/)

![PanoMap AI 预览](./panoviewer-production-optimized.png)

## 功能亮点

- 本地 360 全景查看：支持 JPG、PNG、WebP 等矩形投影全景图。
- 多种查看方式：校正视图、沉浸视图、原图视图、单色模式、清晰增强。
- 截图导出：按当前模式生成文件名，适合快速保存视角结果。
- 图片导入：支持点击上传、拖拽上传、直接粘贴图片。
- AI 生成全景：通过 Cloudflare Worker 调用 12AI 的 `gpt-image-2` 图像接口，密钥不暴露在前端。
- AI 视角成片：可对当前视角进行重绘、清晰化和实验性全景回写。
- 空间入口：在当前画面中生成下一场景入口，可选择生成全景图或普通视角图。
- AI 场景玩法：适合 AI 地图、室内漫游、虚拟看房、展厅导览、游戏概念场景、故事世界探索等实验。
- 导览地图：按项目隔离本地导览数据，并可导出单文件 HTML 导览。
- 中英文界面：应用内支持中文和英文切换。

## 截图

![上传与查看界面](./panoviewer-optimized-empty-ai.png)

![探索模式](./panoviewer-optimized-explore-frame-active.png)

![AI 面板](./panoviewer-12api-settings.png)

## 架构

```text
index.html
  -> 单文件前端应用，部署在 Cloudflare Pages

ai-worker/
  -> Cloudflare Worker，代理 12AI 图像接口
  -> 服务端保存供应商 API Key
  -> 处理 CORS 和每日图片生成限额
  -> 使用 Cloudflare KV 保存异步探索任务状态
```

浏览器端不会保存或暴露供应商 API Key。

## 本地运行

你可以直接用浏览器打开 `index.html`，也可以在项目目录启动一个本地静态服务：

```bash
python3 -m http.server 8765
```

然后打开：

```text
http://127.0.0.1:8765/index.html
```

## 部署

### 前端

将 `index.html` 作为静态页面部署到 Cloudflare Pages。

### AI Worker

先写入 Worker 密钥：

```bash
cd ai-worker
npx wrangler secret put TWELVE_API_KEY
```

再部署 Worker：

```bash
npx wrangler deploy
```

Worker 配置位于 `ai-worker/wrangler.toml`：

- `TWELVE_API_BASE_URL`
- `DAILY_IMAGE_LIMIT`
- `PUBLIC_ALLOWED_ORIGIN`
- `EXPLORE_JOBS`

## 测试

```bash
node --test index.static.test.mjs
node --test ai-worker/index.test.mjs
```

## 作者

Double  
double_tea@foxmail.com

## 许可证

MIT

---

## English

[中文](#panomap-ai) | English

AI-powered panorama map explorer. Upload a 360 panorama, explore it in the browser, generate new panorama scenes, and export a lightweight interactive tour.

PanoMap AI relies on image generation models such as `gpt-image-2` to create 360 panorama images, turning a simple panorama viewer into an extensible AI scene system. Think of it as a lightweight "AI Google Maps / AI scene map": start from one panorama, generate interiors, street corners, room extensions, virtual showrooms, or story locations, then enter them through clickable spatial portals.

[Live Demo](https://panomap-ai.pages.dev/)

![PanoMap AI preview](./panoviewer-production-optimized.png)

## Features

- Local 360 panorama viewer for JPG, PNG, and WebP equirectangular images.
- Corrected view, immersive view, raw image view, monochrome mode, and clarity enhancement.
- Screenshot export with current-mode naming.
- Paste, click, and drag-and-drop image import.
- AI panorama generation through `gpt-image-2` via a Cloudflare Worker.
- AI view rendering, clarity enhancement, and experimental panorama write-back.
- Spatial exploration portals: generate the next panorama or a normal view image from the current region.
- AI scene workflows for AI maps, interior walkthroughs, real-estate previews, virtual exhibitions, game concept scenes, and story-world exploration.
- Project-scoped local tour data with an exportable single-file HTML guide.
- Chinese and English UI.

## Screenshots

![Upload and viewer UI](./panoviewer-optimized-empty-ai.png)

![Explore mode](./panoviewer-optimized-explore-frame-active.png)

![AI panel](./panoviewer-12api-settings.png)

## Architecture

```text
index.html
  -> static single-page app hosted on Cloudflare Pages

ai-worker/
  -> Cloudflare Worker proxy for 12AI image APIs
  -> keeps the provider API key server-side
  -> applies CORS and the daily image generation limit
  -> stores async explore job status in Cloudflare KV
```

The browser app never stores or exposes the provider API key.

## Local Usage

Open `index.html` directly in a browser, or serve the folder locally:

```bash
python3 -m http.server 8765
```

Then open:

```text
http://127.0.0.1:8765/index.html
```

## Deploy

### Static App

Deploy `index.html` to Cloudflare Pages as a static site.

### AI Worker

Create the Worker secret:

```bash
cd ai-worker
npx wrangler secret put TWELVE_API_KEY
```

Deploy the Worker:

```bash
npx wrangler deploy
```

Required Worker configuration lives in `ai-worker/wrangler.toml`:

- `TWELVE_API_BASE_URL`
- `DAILY_IMAGE_LIMIT`
- `PUBLIC_ALLOWED_ORIGIN`
- `EXPLORE_JOBS`

## Tests

```bash
node --test index.static.test.mjs
node --test ai-worker/index.test.mjs
```

## Author

Double  
double_tea@foxmail.com

## License

MIT
