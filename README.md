# PanoMap AI

AI-powered panorama map explorer. Upload a 360 panorama, explore it in the browser, generate new panorama scenes, and export a lightweight interactive tour.

[Live Demo](https://panomap-ai.pages.dev/)

![PanoMap AI preview](./panoviewer-production-optimized.png)

## Features

- Local 360 panorama viewer for JPG, PNG, and WebP equirectangular images.
- Corrected view, immersive view, raw image view, monochrome mode, and clarity enhancement.
- Screenshot export with current-mode naming.
- Paste, click, and drag-and-drop image import.
- AI panorama generation through a Cloudflare Worker.
- AI view rendering, clarity enhancement, and experimental panorama write-back.
- Spatial exploration portals: generate the next panorama or a normal view image from the current region.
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
