# PanoMap AI

中文 | [English](#english)

一个 AI 全景地图与空间探索工具。你可以上传 360 度全景图，在浏览器里查看、截图、生成新场景，并导出一个轻量的交互式导览 HTML。

PanoMap AI 依赖 GPT Image 这类图像生成模型生成 360 度全景图，让普通图片查看器变成一个可探索、可延展的 AI 场景系统。它可以被理解为一个轻量版“AI Google Maps / AI 场景地图”：从一张全景出发，继续生成建筑内部、街区转角、房间延伸、虚拟展厅或故事场景，形成可点击进入的空间入口。

默认情况下，项目可以作为纯本地全景查看器使用；AI 生成能力需要你部署自己的 Worker，并在界面里填写自己的 Worker URL。前端不会保存 OpenAI 或第三方供应商 API Key。

[在线体验](https://panomap-ai.pages.dev/)

![2:1 等矩形投影全景示例](./docs/assets/sample-equirectangular-panorama.png)

## 功能亮点

- 本地 360 全景查看：支持 JPG、PNG、WebP 等矩形投影全景图。
- 多种查看方式：校正视图、沉浸视图、原图视图、单色模式、清晰增强。
- 截图导出：按当前模式生成文件名，适合快速保存视角结果。
- 图片导入：支持点击上传、拖拽上传、直接粘贴图片。
- AI 生成全景：通过用户自部署的 Cloudflare Worker 调用 OpenAI GPT Image 或兼容 OpenAI Image API 的图像服务。
- AI 视角成片：可对当前视角进行重绘、清晰化和实验性全景回写。
- 空间入口：在当前画面中生成下一场景入口，可选择生成全景图或普通视角图。
- AI 场景玩法：适合 AI 地图、室内漫游、虚拟看房、展厅导览、游戏概念场景、故事世界探索等实验。
- 导览地图：按项目隔离本地导览数据，并可导出单文件 HTML 导览。
- 中英文界面：应用内支持中文和英文切换。

## 功能展示

上方图片是一张 2:1 等矩形投影全景示例，可直接拖入 PanoMap AI 查看。PanoMap AI 的核心流程围绕真实全景图展开：上传全景、浏览当前视角、生成空间入口，并把生成出的新全景或视角图组织成导览。

## 架构

```text
index.html
  -> 单文件前端应用，部署在 Cloudflare Pages

ai-worker/
  -> Cloudflare Worker，代理 OpenAI Image API 或兼容接口
  -> 服务端保存供应商 API Key
  -> 处理 CORS 和每日图片生成限额
  -> 使用 Cloudflare KV 保存异步探索任务状态
```

浏览器端不会保存或暴露供应商 API Key。

## AI 配置

PanoMap AI 不会默认使用作者的 Worker。首次使用 AI 功能时，需要在应用的 AI 面板里填写自己的 Worker URL，例如：

```text
https://your-worker.your-account.workers.dev
```

你可以选择两类上游：

### OpenAI 官方

OpenAI 官方 Image API 可以作为安全的官方接入方式。请只在你确认所选模型支持 2:1 全景生成、无缝水平衔接和你的目标尺寸后，再配置 `IMAGE_MODEL`。

基础配置：

```text
IMAGE_API_BASE_URL=https://api.openai.com/v1
IMAGE_MODEL=your-supported-image-model
IMAGE_GENERATION_SIZE=your-supported-2-to-1-size
IMAGE_EDIT_SIZE=your-supported-edit-size
```

ChatGPT Plus/Pro 订阅、ChatGPT 图片额度、Codex 登录态不能直接作为网页 API 使用。OpenAI API 与 ChatGPT 订阅是分开计费和管理的。

参考：

- [OpenAI Image generation](https://platform.openai.com/docs/guides/image-generation)
- [OpenAI Images API reference](https://platform.openai.com/docs/api-reference/images)
- [ChatGPT vs API billing](https://help.openai.com/en/articles/9039756)
- [Codex with ChatGPT plan](https://help.openai.com/en/articles/11369540)

### OpenAI-compatible 服务

如果你使用 12AI 或其他兼容 OpenAI Image API 的服务，只需要在 Worker 环境变量里替换 Base URL、模型名和尺寸。

示例：

```text
IMAGE_API_BASE_URL=https://cdn.12ai.org/v1
IMAGE_MODEL=gpt-image-2
IMAGE_GENERATION_SIZE=3072x1536
IMAGE_EDIT_SIZE=3072x1728
IMAGE_RESPONSE_FORMAT=b64_json
```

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
npx wrangler secret put IMAGE_API_KEY
```

再部署 Worker：

```bash
npx wrangler deploy
```

Worker 配置位于 `ai-worker/wrangler.toml`：

- `IMAGE_API_BASE_URL`
- `IMAGE_MODEL`
- `IMAGE_GENERATION_SIZE`
- `IMAGE_EDIT_SIZE`
- `IMAGE_RESPONSE_FORMAT`
- `FALLBACK_IMAGE_API_BASE_URL`
- `FALLBACK_IMAGE_MODEL`
- `FALLBACK_IMAGE_RESPONSE_FORMAT`
- `FALLBACK_DAILY_IMAGE_LIMIT`
- `DAILY_IMAGE_LIMIT`
- `PUBLIC_ALLOWED_ORIGIN`
- `EXPLORE_JOBS`

如需配置备用图像服务端，可额外写入：

```bash
cd ai-worker
npx wrangler secret put FALLBACK_IMAGE_API_KEY
```

备用服务端只在主图像服务请求失败时使用，并由 `FALLBACK_DAILY_IMAGE_LIMIT` 单独限制每日调用次数。仓库不会保存任何供应商 API Key。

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

PanoMap AI relies on GPT Image-style image generation models to create 360 panorama images, turning a simple panorama viewer into an extensible AI scene system. Think of it as a lightweight "AI Google Maps / AI scene map": start from one panorama, generate interiors, street corners, room extensions, virtual showrooms, or story locations, then enter them through clickable spatial portals.

By default, the project works as a local panorama viewer. AI generation requires your own Worker URL, configured in the app UI. The frontend never stores OpenAI or provider API keys.

[Live Demo](https://panomap-ai.pages.dev/)

![2:1 equirectangular panorama sample](./docs/assets/sample-equirectangular-panorama.png)

## Features

- Local 360 panorama viewer for JPG, PNG, and WebP equirectangular images.
- Corrected view, immersive view, raw image view, monochrome mode, and clarity enhancement.
- Screenshot export with current-mode naming.
- Paste, click, and drag-and-drop image import.
- AI panorama generation through OpenAI GPT Image or OpenAI Image API-compatible providers via your own Cloudflare Worker.
- AI view rendering, clarity enhancement, and experimental panorama write-back.
- Spatial exploration portals: generate the next panorama or a normal view image from the current region.
- AI scene workflows for AI maps, interior walkthroughs, real-estate previews, virtual exhibitions, game concept scenes, and story-world exploration.
- Project-scoped local tour data with an exportable single-file HTML guide.
- Chinese and English UI.

## Demo

The image above is a 2:1 equirectangular panorama sample that can be dropped directly into PanoMap AI. The core workflow is built around real panorama images: upload a panorama, inspect the current view, generate spatial portals, and organize generated panoramas or view images into a tour.

## Architecture

```text
index.html
  -> static single-page app hosted on Cloudflare Pages

ai-worker/
  -> Cloudflare Worker proxy for OpenAI Image API or compatible providers
  -> keeps the provider API key server-side
  -> applies CORS and the daily image generation limit
  -> stores async explore job status in Cloudflare KV
```

The browser app never stores or exposes the provider API key.

## AI Configuration

PanoMap AI does not use the author's Worker by default. To use AI features, deploy your own Worker and paste its URL in the AI panel:

```text
https://your-worker.your-account.workers.dev
```

You can use either:

### Official OpenAI

The official OpenAI Image API can be used as the official integration path. Configure `IMAGE_MODEL` only after you confirm the selected model supports 2:1 panorama generation, seamless horizontal wrap, and your target image sizes.

Basic configuration:

```text
IMAGE_API_BASE_URL=https://api.openai.com/v1
IMAGE_MODEL=your-supported-image-model
IMAGE_GENERATION_SIZE=your-supported-2-to-1-size
IMAGE_EDIT_SIZE=your-supported-edit-size
```

ChatGPT Plus/Pro subscriptions, ChatGPT image limits, and Codex sign-in sessions cannot be used directly as a browser image API. OpenAI API billing and ChatGPT billing are separate.

References:

- [OpenAI Image generation](https://platform.openai.com/docs/guides/image-generation)
- [OpenAI Images API reference](https://platform.openai.com/docs/api-reference/images)
- [ChatGPT vs API billing](https://help.openai.com/en/articles/9039756)
- [Codex with ChatGPT plan](https://help.openai.com/en/articles/11369540)

### OpenAI-compatible providers

For 12AI or other OpenAI Image API-compatible providers, configure the Worker base URL, model, and image sizes through environment variables.

Example:

```text
IMAGE_API_BASE_URL=https://cdn.12ai.org/v1
IMAGE_MODEL=gpt-image-2
IMAGE_GENERATION_SIZE=3072x1536
IMAGE_EDIT_SIZE=3072x1728
IMAGE_RESPONSE_FORMAT=b64_json
```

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
npx wrangler secret put IMAGE_API_KEY
```

Deploy the Worker:

```bash
npx wrangler deploy
```

Required Worker configuration lives in `ai-worker/wrangler.toml`:

- `IMAGE_API_BASE_URL`
- `IMAGE_MODEL`
- `IMAGE_GENERATION_SIZE`
- `IMAGE_EDIT_SIZE`
- `IMAGE_RESPONSE_FORMAT`
- `FALLBACK_IMAGE_API_BASE_URL`
- `FALLBACK_IMAGE_MODEL`
- `FALLBACK_IMAGE_RESPONSE_FORMAT`
- `FALLBACK_DAILY_IMAGE_LIMIT`
- `DAILY_IMAGE_LIMIT`
- `PUBLIC_ALLOWED_ORIGIN`
- `EXPLORE_JOBS`

To configure a fallback image provider, also set:

```bash
cd ai-worker
npx wrangler secret put FALLBACK_IMAGE_API_KEY
```

The fallback provider is used only when the primary image provider request fails, and `FALLBACK_DAILY_IMAGE_LIMIT` caps its daily usage separately. Provider API keys are never stored in the repository.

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
