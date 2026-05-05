const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_SIZE = '1536x1024';
const DEFAULT_EDIT_SIZE = '1536x1024';
const PANO_PROMPT_SUFFIX =
  'equirectangular 360 panorama, 2:1 aspect ratio, seamless horizontal wrap, no border';
const EXPLORE_PROMPT_SUFFIX =
  'enter the selected building or area, generate the interior or local area as an equirectangular 360 panorama, 2:1 aspect ratio, seamless horizontal wrap, no border';
const VALID_EDIT_MODES = new Set(['redraw', 'clarify']);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...headers
    },
    status
  });
}

function matchesAllowedOrigin(origin, allowedOrigin) {
  if (origin === allowedOrigin) return true;
  if (!allowedOrigin.startsWith('https://*.')) return false;
  try {
    const originUrl = new URL(origin);
    const allowedHost = allowedOrigin.slice('https://*.'.length);
    return originUrl.protocol === 'https:' && originUrl.hostname.endsWith(`.${allowedHost}`);
  } catch {
    return false;
  }
}

function corsHeaders(request, env) {
  const origin = request.headers.get('origin') || '';
  const allowed = env.PUBLIC_ALLOWED_ORIGIN || '';
  const allowedOrigins = allowed.split(',').map((item) => item.trim()).filter(Boolean);
  if (!origin) return {};
  if (origin === 'null' && env.ALLOW_FILE_ORIGIN === 'true') {
    return {
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-origin': 'null',
      vary: 'Origin'
    };
  }
  if (allowed !== '*' && !allowedOrigins.some((item) => matchesAllowedOrigin(origin, item))) return null;
  return {
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-origin': allowed === '*' ? origin : origin,
    vary: 'Origin'
  };
}

function envText(env, key) {
  return String(env[key] || '').trim();
}

function providerConfig({ apiKey, baseUrl, model, responseFormat, type }) {
  return {
    apiKey,
    baseUrl: String(baseUrl || DEFAULT_BASE_URL).replace(/\/$/, ''),
    model,
    responseFormat,
    type
  };
}

function imageProviders(env) {
  const providers = [];
  const primaryApiKey = envText(env, 'IMAGE_API_KEY');
  const primaryModel = envText(env, 'IMAGE_MODEL');
  if (primaryApiKey || primaryModel) {
    if (!primaryApiKey) throw Object.assign(new Error('Missing IMAGE_API_KEY.'), { status: 500 });
    if (!primaryModel) throw Object.assign(new Error('Missing IMAGE_MODEL.'), { status: 500 });
    providers.push(providerConfig({
      apiKey: primaryApiKey,
      baseUrl: env.IMAGE_API_BASE_URL,
      model: primaryModel,
      responseFormat: envText(env, 'IMAGE_RESPONSE_FORMAT'),
      type: 'primary'
    }));
  }

  const fallbackApiKey = envText(env, 'FALLBACK_IMAGE_API_KEY');
  const fallbackBaseUrl = envText(env, 'FALLBACK_IMAGE_API_BASE_URL');
  const fallbackModel = envText(env, 'FALLBACK_IMAGE_MODEL');
  if (fallbackApiKey || fallbackBaseUrl || fallbackModel) {
    if (!fallbackApiKey) throw Object.assign(new Error('Missing FALLBACK_IMAGE_API_KEY.'), { status: 500 });
    if (!fallbackBaseUrl) throw Object.assign(new Error('Missing FALLBACK_IMAGE_API_BASE_URL.'), { status: 500 });
    if (!fallbackModel) throw Object.assign(new Error('Missing FALLBACK_IMAGE_MODEL.'), { status: 500 });
    providers.push(providerConfig({
      apiKey: fallbackApiKey,
      baseUrl: fallbackBaseUrl,
      model: fallbackModel,
      responseFormat: envText(env, 'FALLBACK_IMAGE_RESPONSE_FORMAT'),
      type: 'fallback'
    }));
  }

  if (!providers.length) throw Object.assign(new Error('Missing IMAGE_API_KEY.'), { status: 500 });
  return providers;
}

function generationSize(env) {
  return String(env.IMAGE_GENERATION_SIZE || DEFAULT_SIZE).trim();
}

function editSize(env) {
  return String(env.IMAGE_EDIT_SIZE || DEFAULT_EDIT_SIZE).trim();
}

function withOptionalResponseFormat(body, provider) {
  return provider.responseFormat ? { ...body, response_format: provider.responseFormat } : body;
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw Object.assign(new Error('Invalid JSON body.'), { status: 400 });
  }
}

function assertPrompt(prompt) {
  if (typeof prompt !== 'string' || !prompt.trim()) {
    throw Object.assign(new Error('Prompt is required.'), { status: 400 });
  }
  if (prompt.length > 4000) {
    throw Object.assign(new Error('Prompt is too long.'), { status: 400 });
  }
}

function dataUrlToBlob(dataUrl) {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!match) {
    throw Object.assign(new Error('sourceImageDataUrl must be a base64 image data URL.'), {
      status: 400
    });
  }
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: match[1] });
}

function exploreJobs(env) {
  if (!env.EXPLORE_JOBS) {
    throw Object.assign(new Error('Missing EXPLORE_JOBS KV binding.'), { status: 500 });
  }
  return env.EXPLORE_JOBS;
}

function imageDataUrlFromPayload(payload) {
  const item = payload && Array.isArray(payload.data) ? payload.data[0] : null;
  if (!item) throw Object.assign(new Error('Upstream returned no image.'), { status: 502 });
  if (typeof item.b64_json === 'string' && item.b64_json) {
    return `data:image/png;base64,${item.b64_json}`;
  }
  if (typeof item.url === 'string' && item.url.startsWith('data:image/')) {
    return item.url;
  }
  throw Object.assign(new Error('Upstream returned an image without data.'), { status: 502 });
}

async function callProvider(fetchImpl, provider, path, init) {
  const response = await fetchImpl(`${provider.baseUrl}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${provider.apiKey}`,
      ...init.headers
    }
  });
  const payload = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(payload.error || 'Upstream provider request failed.'), {
      status: response.status
    });
  }
  return payload;
}

async function callImageProvider(fetchImpl, env, path, initForProvider, beforeProvider = async () => {}) {
  const providers = imageProviders(env);
  for (const [index, provider] of providers.entries()) {
    try {
      await beforeProvider(provider);
      return await callProvider(fetchImpl, provider, path, initForProvider(provider));
    } catch (error) {
      if (index === providers.length - 1) throw error;
    }
  }
  throw Object.assign(new Error('No image provider configured.'), { status: 500 });
}

function clientId(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for') ||
    request.headers.get('origin') ||
    'anonymous'
  );
}

async function assertDailyImageLimit(request, env, now) {
  const limit = Number(env.DAILY_IMAGE_LIMIT || 8);
  if (!Number.isFinite(limit) || limit <= 0) return;
  const store = exploreJobs(env);
  const day = new Date(now()).toISOString().slice(0, 10);
  const key = `daily-image:${day}:${clientId(request)}`;
  const used = Number(await store.get(key) || 0);
  if (used >= limit) {
    throw Object.assign(new Error('今日 AI 图片生成次数已用完（8 次）。'), { status: 429 });
  }
  await store.put(key, String(used + 1), { expirationTtl: 172800 });
}

async function assertFallbackDailyImageLimit(clientKey, env, now) {
  const limit = Number(env.FALLBACK_DAILY_IMAGE_LIMIT || 3);
  if (!Number.isFinite(limit) || limit <= 0) return;
  const store = exploreJobs(env);
  const day = new Date(now()).toISOString().slice(0, 10);
  const key = `fallback-image:${day}:${clientKey}`;
  const used = Number(await store.get(key) || 0);
  if (used >= limit) {
    throw Object.assign(new Error('今日备用图像服务次数已用完。'), { status: 429 });
  }
  await store.put(key, String(used + 1), { expirationTtl: 172800 });
}

function fallbackLimiter(clientKey, env, now) {
  return async (provider) => {
    if (provider.type === 'fallback') await assertFallbackDailyImageLimit(clientKey, env, now);
  };
}

async function handleGenerate(request, env, fetchImpl, now) {
  const payload = await readJson(request);
  assertPrompt(payload.prompt);
  await assertDailyImageLimit(request, env, now);
  const prompt = `${payload.prompt.trim()}. ${PANO_PROMPT_SUFFIX}`;
  const upstream = await callImageProvider(
    fetchImpl,
    env,
    '/images/generations',
    (provider) => ({
      body: JSON.stringify(withOptionalResponseFormat({
        model: provider.model,
        n: 1,
        prompt,
        quality: 'high',
        size: payload.size || generationSize(env)
      }, provider)),
      headers: {
        'content-type': 'application/json'
      },
      method: 'POST'
    }),
    fallbackLimiter(clientId(request), env, now)
  );
  return {
    createdAt: new Date().toISOString(),
    imageDataUrl: imageDataUrlFromPayload(upstream),
    prompt
  };
}

async function handleEdit(request, env, fetchImpl, now) {
  const payload = await readJson(request);
  assertPrompt(payload.prompt);
  if (!VALID_EDIT_MODES.has(payload.mode)) {
    throw Object.assign(new Error('mode must be redraw or clarify.'), { status: 400 });
  }
  const sourceBlob = dataUrlToBlob(payload.sourceImageDataUrl);
  await assertDailyImageLimit(request, env, now);
  const upstream = await callImageProvider(
    fetchImpl,
    env,
    '/images/edits',
    (provider) => {
      const formData = new FormData();
      formData.set('model', provider.model);
      formData.set(
        'prompt',
        payload.mode === 'clarify'
          ? `${payload.prompt.trim()}. Improve clarity and preserve the same composition.`
          : payload.prompt.trim()
      );
      formData.set('size', payload.size || editSize(env));
      formData.set('quality', 'high');
      if (provider.responseFormat) formData.set('response_format', provider.responseFormat);
      formData.set('image', sourceBlob, 'source.png');
      return {
        body: formData,
        method: 'POST'
      };
    },
    fallbackLimiter(clientId(request), env, now)
  );
  return {
    createdAt: new Date().toISOString(),
    imageDataUrl: imageDataUrlFromPayload(upstream),
    prompt: payload.mode === 'clarify'
      ? `${payload.prompt.trim()}. Improve clarity and preserve the same composition.`
      : payload.prompt.trim()
  };
}

async function writeJob(env, job) {
  await exploreJobs(env).put(job.jobId, JSON.stringify(job));
}

async function readJob(env, jobId) {
  const value = await exploreJobs(env).get(jobId);
  if (!value) throw Object.assign(new Error('Explore job not found.'), { status: 404 });
  return JSON.parse(value);
}

async function runExploreJob(jobId, payload, env, fetchImpl, now) {
  const started = {
    createdAt: payload.createdAt,
    jobId,
    parentNodeId: payload.parentNodeId,
    status: 'running'
  };
  await writeJob(env, started);

  try {
    const sourceBlob = dataUrlToBlob(payload.sourceViewDataUrl);
    const upstream = await callImageProvider(
      fetchImpl,
      env,
      '/images/edits',
      (provider) => {
        const formData = new FormData();
        formData.set('model', provider.model);
        formData.set('prompt', `${payload.prompt.trim()}. ${EXPLORE_PROMPT_SUFFIX}`);
        formData.set('size', generationSize(env));
        formData.set('quality', 'high');
        if (provider.responseFormat) formData.set('response_format', provider.responseFormat);
        formData.set('image', sourceBlob, 'source-view.png');
        return {
          body: formData,
          method: 'POST'
        };
      },
      fallbackLimiter(payload.clientId, env, now)
    );
    await writeJob(env, {
      completedAt: new Date().toISOString(),
      createdAt: payload.createdAt,
      imageDataUrl: imageDataUrlFromPayload(upstream),
      jobId,
      parentNodeId: payload.parentNodeId,
      status: 'ready'
    });
  } catch (error) {
    await writeJob(env, {
      completedAt: new Date().toISOString(),
      createdAt: payload.createdAt,
      error: error.message || 'Explore job failed.',
      jobId,
      parentNodeId: payload.parentNodeId,
      status: 'failed'
    });
  }
}

async function handleExploreJobCreate(request, env, fetchImpl, executionContext, now) {
  const payload = await readJson(request);
  assertPrompt(payload.prompt);
  if (!payload.sourceViewDataUrl) {
    throw Object.assign(new Error('sourceViewDataUrl is required.'), { status: 400 });
  }
  dataUrlToBlob(payload.sourceViewDataUrl);
  await assertDailyImageLimit(request, env, now);
  const jobId = `explore-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();
  const queued = {
    createdAt,
    jobId,
    parentNodeId: payload.parentNodeId || 'root',
    status: 'queued'
  };
  await writeJob(env, queued);
  const taskPayload = {
    camera: payload.camera,
    clientId: clientId(request),
    createdAt,
    parentNodeId: payload.parentNodeId || 'root',
    prompt: payload.prompt,
    sourceViewDataUrl: payload.sourceViewDataUrl
  };
  const task = runExploreJob(jobId, taskPayload, env, fetchImpl, now);
  if (executionContext && typeof executionContext.waitUntil === 'function') {
    executionContext.waitUntil(task);
  } else {
    void task;
  }
  return queued;
}

export function createAiWorker(options = {}) {
  const fetchImpl = options.fetch || fetch;
  const now = options.now || Date.now;

  return {
    async fetch(request, env = {}, executionContext) {
      const headers = corsHeaders(request, env);
      if (!headers) return json({ error: 'Origin is not allowed.' }, 403);
      if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
      const url = new URL(request.url);

      try {
        if (url.pathname === '/health' && request.method === 'GET') {
          return json({ status: 'ok', timestamp: new Date().toISOString() }, 200, headers);
        }
        if (url.pathname === '/v1/pano/generate' && request.method === 'POST') {
          return json(await handleGenerate(request, env, fetchImpl, now), 200, headers);
        }
        if (url.pathname === '/v1/view/edit' && request.method === 'POST') {
          return json(await handleEdit(request, env, fetchImpl, now), 200, headers);
        }
        if (url.pathname === '/v1/explore/jobs' && request.method === 'POST') {
          return json(await handleExploreJobCreate(request, env, fetchImpl, executionContext, now), 200, headers);
        }
        if (url.pathname.startsWith('/v1/explore/jobs/') && request.method === 'GET') {
          const jobId = decodeURIComponent(url.pathname.slice('/v1/explore/jobs/'.length));
          return json(await readJob(env, jobId), 200, headers);
        }
        return json({ error: 'Route not found.' }, 404, headers);
      } catch (error) {
        return json({ error: error.message || 'Internal server error.' }, error.status || 500, headers);
      }
    }
  };
}

export default createAiWorker();
