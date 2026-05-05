import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAiWorker } from './index.mjs';

const pngDataUrl = 'data:image/png;base64,aGVsbG8=';

function jsonRequest(path, body, origin = 'https://panoviewer-e65.pages.dev') {
  return new Request(`https://worker.test${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin
    },
    body: JSON.stringify(body)
  });
}

function env(overrides = {}) {
  return {
    IMAGE_API_KEY: 'test-key',
    IMAGE_API_BASE_URL: 'https://upstream.test/v1',
    IMAGE_MODEL: 'test-image-model',
    IMAGE_GENERATION_SIZE: '1536x1024',
    IMAGE_EDIT_SIZE: '1536x1024',
    DAILY_IMAGE_LIMIT: '2',
    EXPLORE_JOBS: kvStore(),
    PUBLIC_ALLOWED_ORIGIN: 'https://panoviewer-e65.pages.dev',
    ...overrides
  };
}

function workerWithFetch(handler) {
  return createAiWorker({ fetch: handler, now: () => 1_777_000_000_000 });
}

function kvStore() {
  const values = new Map();
  return {
    async get(key) {
      return values.get(key) || null;
    },
    async put(key, value) {
      values.set(key, value);
    }
  };
}

function waitContext() {
  const tasks = [];
  return {
    tasks,
    waitUntil(task) {
      tasks.push(task);
    }
  };
}

test('health returns worker status', async () => {
  const worker = workerWithFetch(() => {
    throw new Error('upstream should not be called');
  });

  const response = await worker.fetch(new Request('https://worker.test/health'), env());
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
});

test('pano generation calls gpt image generation with panorama prompt', async () => {
  let upstreamBody;
  const worker = workerWithFetch(async (url, init) => {
    assert.equal(url, 'https://upstream.test/v1/images/generations');
    assert.equal(init.headers.authorization, 'Bearer test-key');
    upstreamBody = JSON.parse(init.body);
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'futuristic hotel lobby' }),
    env()
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(upstreamBody.model, 'test-image-model');
  assert.equal(upstreamBody.size, '1536x1024');
  assert.equal(upstreamBody.quality, 'high');
  assert.equal(upstreamBody.response_format, undefined);
  assert.match(upstreamBody.prompt, /equirectangular 360 panorama/);
  assert.equal(body.imageDataUrl, pngDataUrl);
});

test('view edit sends source image as multipart form data', async () => {
  let upstreamForm;
  const worker = workerWithFetch(async (_url, init) => {
    upstreamForm = init.body;
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });

  const response = await worker.fetch(
    jsonRequest('/v1/view/edit', {
      mode: 'clarify',
      prompt: 'make the building sharper',
      sourceImageDataUrl: pngDataUrl
    }),
    env()
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(upstreamForm.get('model'), 'test-image-model');
  assert.equal(upstreamForm.get('size'), '1536x1024');
  assert.equal(upstreamForm.get('quality'), 'high');
  assert.equal(upstreamForm.get('response_format'), null);
  assert.match(upstreamForm.get('prompt'), /make the building sharper/);
  assert.equal(body.imageDataUrl, pngDataUrl);
});

test('missing api key returns explicit server error', async () => {
  const worker = workerWithFetch(() => {
    throw new Error('upstream should not be called');
  });

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'city' }),
    env({ IMAGE_API_KEY: '' })
  );
  const body = await response.json();

  assert.equal(response.status, 500);
  assert.equal(body.error, 'Missing IMAGE_API_KEY.');
});

test('missing image model returns explicit server error', async () => {
  const worker = workerWithFetch(() => {
    throw new Error('upstream should not be called');
  });

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'city' }),
    env({ IMAGE_MODEL: '' })
  );
  const body = await response.json();

  assert.equal(response.status, 500);
  assert.equal(body.error, 'Missing IMAGE_MODEL.');
});

test('image provider can be configured for openai compatible services', async () => {
  let upstreamBody;
  let upstreamForm;
  const worker = workerWithFetch(async (_url, init) => {
    if (init.body instanceof FormData) {
      upstreamForm = init.body;
    } else {
      upstreamBody = JSON.parse(init.body);
    }
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });
  const configuredEnv = env({
    IMAGE_API_BASE_URL: 'https://cdn.12ai.org/v1',
    IMAGE_MODEL: 'gpt-image-2',
    IMAGE_GENERATION_SIZE: '3072x1536',
    IMAGE_EDIT_SIZE: '3072x1728',
    IMAGE_RESPONSE_FORMAT: 'b64_json'
  });

  await worker.fetch(jsonRequest('/v1/pano/generate', { prompt: 'city' }), configuredEnv);
  await worker.fetch(
    jsonRequest('/v1/view/edit', {
      mode: 'redraw',
      prompt: 'make the building sharper',
      sourceImageDataUrl: pngDataUrl
    }),
    configuredEnv
  );

  assert.equal(upstreamBody.model, 'gpt-image-2');
  assert.equal(upstreamBody.size, '3072x1536');
  assert.equal(upstreamBody.response_format, 'b64_json');
  assert.equal(upstreamForm.get('model'), 'gpt-image-2');
  assert.equal(upstreamForm.get('size'), '3072x1728');
  assert.equal(upstreamForm.get('response_format'), 'b64_json');
});

test('fallback image provider is used when primary generation fails', async () => {
  const calls = [];
  const worker = workerWithFetch(async (url, init) => {
    calls.push({ body: JSON.parse(init.body), token: init.headers.authorization, url });
    if (url === 'https://upstream.test/v1/images/generations') {
      return Response.json({ error: 'primary unavailable' }, { status: 503 });
    }
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'future city' }),
    env({
      FALLBACK_IMAGE_API_BASE_URL: 'https://www.right.codes/gpt/v1',
      FALLBACK_IMAGE_API_KEY: 'fallback-key',
      FALLBACK_IMAGE_MODEL: 'gpt-image-2'
    })
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].token, 'Bearer test-key');
  assert.equal(calls[1].url, 'https://www.right.codes/gpt/v1/images/generations');
  assert.equal(calls[1].token, 'Bearer fallback-key');
  assert.equal(calls[1].body.model, 'gpt-image-2');
  assert.equal(body.imageDataUrl, pngDataUrl);
});

test('fallback image provider can run without a primary provider', async () => {
  let upstreamBody;
  const worker = workerWithFetch(async (url, init) => {
    assert.equal(url, 'https://www.right.codes/gpt/v1/images/generations');
    assert.equal(init.headers.authorization, 'Bearer fallback-key');
    upstreamBody = JSON.parse(init.body);
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'future city' }),
    env({
      IMAGE_API_KEY: '',
      IMAGE_MODEL: '',
      FALLBACK_IMAGE_API_BASE_URL: 'https://www.right.codes/gpt/v1',
      FALLBACK_IMAGE_API_KEY: 'fallback-key',
      FALLBACK_IMAGE_MODEL: 'gpt-image-2'
    })
  );

  assert.equal(response.status, 200);
  assert.equal(upstreamBody.model, 'gpt-image-2');
});

test('fallback image provider is used when primary edit fails', async () => {
  const calls = [];
  const worker = workerWithFetch(async (url, init) => {
    calls.push({ body: init.body, token: init.headers.authorization, url });
    if (url === 'https://upstream.test/v1/images/edits') {
      return Response.json({ error: 'primary unavailable' }, { status: 503 });
    }
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });

  const response = await worker.fetch(
    jsonRequest('/v1/view/edit', {
      mode: 'redraw',
      prompt: 'make the building cinematic',
      sourceImageDataUrl: pngDataUrl
    }),
    env({
      FALLBACK_IMAGE_API_BASE_URL: 'https://www.right.codes/gpt/v1',
      FALLBACK_IMAGE_API_KEY: 'fallback-key',
      FALLBACK_IMAGE_MODEL: 'gpt-image-2'
    })
  );

  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://www.right.codes/gpt/v1/images/edits');
  assert.equal(calls[1].token, 'Bearer fallback-key');
  assert.equal(calls[1].body.get('model'), 'gpt-image-2');
  assert.equal(calls[1].body.get('image') instanceof Blob, true);
});

test('fallback image provider has a separate daily limit', async () => {
  const worker = workerWithFetch(async (url) => {
    assert.equal(url, 'https://www.right.codes/gpt/v1/images/generations');
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });
  const limitKv = kvStore();
  const fallbackOnlyEnv = () => env({
    DAILY_IMAGE_LIMIT: '8',
    EXPLORE_JOBS: limitKv,
    FALLBACK_DAILY_IMAGE_LIMIT: '1',
    FALLBACK_IMAGE_API_BASE_URL: 'https://www.right.codes/gpt/v1',
    FALLBACK_IMAGE_API_KEY: 'fallback-key',
    FALLBACK_IMAGE_MODEL: 'gpt-image-2',
    IMAGE_API_KEY: '',
    IMAGE_MODEL: ''
  });

  assert.equal((await worker.fetch(jsonRequest('/v1/pano/generate', { prompt: 'city' }), fallbackOnlyEnv())).status, 200);
  const response = await worker.fetch(jsonRequest('/v1/pano/generate', { prompt: 'city' }), fallbackOnlyEnv());
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.equal(body.error, '今日备用图像服务次数已用完。');
});

test('daily image limit returns 429', async () => {
  const worker = workerWithFetch(async () => Response.json({ data: [{ b64_json: 'aGVsbG8=' }] }));
  const request = () => jsonRequest('/v1/pano/generate', { prompt: 'city' });
  const limitKv = kvStore();
  const limitedEnv = () => env({ DAILY_IMAGE_LIMIT: '2', EXPLORE_JOBS: limitKv });

  assert.equal((await worker.fetch(request(), limitedEnv())).status, 200);
  assert.equal((await worker.fetch(request(), limitedEnv())).status, 200);
  const response = await worker.fetch(request(), limitedEnv());
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.equal(body.error, '今日 AI 图片生成次数已用完（8 次）。');
});

test('invalid image requests do not consume daily limit', async () => {
  const worker = workerWithFetch(async () => Response.json({ data: [{ b64_json: 'aGVsbG8=' }] }));
  const limitKv = kvStore();
  const limitedEnv = () => env({ DAILY_IMAGE_LIMIT: '1', EXPLORE_JOBS: limitKv });

  assert.equal((await worker.fetch(jsonRequest('/v1/pano/generate', { prompt: '' }), limitedEnv())).status, 400);
  assert.equal((await worker.fetch(jsonRequest('/v1/pano/generate', { prompt: 'city' }), limitedEnv())).status, 200);
  assert.equal((await worker.fetch(jsonRequest('/v1/pano/generate', { prompt: 'city' }), limitedEnv())).status, 429);
});

test('cors rejects unlisted origins', async () => {
  const worker = workerWithFetch(() => {
    throw new Error('upstream should not be called');
  });

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'city' }, 'https://evil.test'),
    env()
  );

  assert.equal(response.status, 403);
});

test('cors allows file origin only through explicit dev switch', async () => {
  const worker = workerWithFetch(async () => Response.json({ data: [{ b64_json: 'aGVsbG8=' }] }));

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'city' }, 'null'),
    env({ ALLOW_FILE_ORIGIN: 'true' })
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), 'null');
});

test('cors allows pages preview origins through wildcard', async () => {
  const worker = workerWithFetch(async () => Response.json({ data: [{ b64_json: 'aGVsbG8=' }] }));
  const origin = 'https://85fc306d.panoviewer-e65.pages.dev';

  const response = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'city' }, origin),
    env({ PUBLIC_ALLOWED_ORIGIN: 'https://panoviewer-e65.pages.dev,https://*.panoviewer-e65.pages.dev' })
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
});

test('cors allows panomap ai production and preview origins', async () => {
  const worker = workerWithFetch(async () => Response.json({ data: [{ b64_json: 'aGVsbG8=' }] }));
  const allowedOrigins = 'https://panomap-ai.pages.dev,https://*.panomap-ai.pages.dev';

  const productionResponse = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'city' }, 'https://panomap-ai.pages.dev'),
    env({ PUBLIC_ALLOWED_ORIGIN: allowedOrigins })
  );
  const previewResponse = await worker.fetch(
    jsonRequest('/v1/pano/generate', { prompt: 'city' }, 'https://abc123.panomap-ai.pages.dev'),
    env({ PUBLIC_ALLOWED_ORIGIN: allowedOrigins })
  );

  assert.equal(productionResponse.status, 200);
  assert.equal(previewResponse.status, 200);
});

test('explore job creates async task and resolves to ready image', async () => {
  let upstreamForm;
  const worker = workerWithFetch(async (_url, init) => {
    upstreamForm = init.body;
    return Response.json({ data: [{ b64_json: 'aGVsbG8=' }] });
  });
  const context = waitContext();
  const exploreKv = kvStore();

  const response = await worker.fetch(
    jsonRequest('/v1/explore/jobs', {
      camera: { hfov: 88, pitch: 0, yaw: 12 },
      parentNodeId: 'root',
      prompt: 'enter the glass tower lobby',
      sourceViewDataUrl: pngDataUrl
    }),
    env({ EXPLORE_JOBS: exploreKv }),
    context
  );
  const queued = await response.json();

  assert.equal(response.status, 200);
  assert.match(queued.jobId, /^explore-/);
  assert.equal(queued.status, 'queued');

  await Promise.all(context.tasks);
  assert.equal(upstreamForm.get('model'), 'test-image-model');
  assert.equal(upstreamForm.get('size'), '1536x1024');
  assert.match(upstreamForm.get('prompt'), /enter the selected building or area/);

  const doneResponse = await worker.fetch(
    new Request(`https://worker.test/v1/explore/jobs/${queued.jobId}`, {
      headers: { origin: 'https://panoviewer-e65.pages.dev' }
    }),
    env({ EXPLORE_JOBS: exploreKv })
  );
  const done = await doneResponse.json();

  assert.equal(doneResponse.status, 200);
  assert.equal(done.status, 'ready');
  assert.equal(done.imageDataUrl, pngDataUrl);
});

test('explore job reports failed state when upstream fails', async () => {
  const worker = workerWithFetch(async () => Response.json({ error: 'model unavailable' }, { status: 503 }));
  const context = waitContext();
  const exploreKv = kvStore();

  const response = await worker.fetch(
    jsonRequest('/v1/explore/jobs', {
      camera: { hfov: 88, pitch: 0, yaw: 12 },
      parentNodeId: 'root',
      prompt: 'enter the tower',
      sourceViewDataUrl: pngDataUrl
    }),
    env({ EXPLORE_JOBS: exploreKv }),
    context
  );
  const queued = await response.json();

  await Promise.all(context.tasks);
  const failedResponse = await worker.fetch(
    new Request(`https://worker.test/v1/explore/jobs/${queued.jobId}`, {
      headers: { origin: 'https://panoviewer-e65.pages.dev' }
    }),
    env({ EXPLORE_JOBS: exploreKv })
  );
  const failed = await failedResponse.json();

  assert.equal(failedResponse.status, 200);
  assert.equal(failed.status, 'failed');
  assert.equal(failed.error, 'model unavailable');
});

test('explore job requires kv binding', async () => {
  const worker = workerWithFetch(() => {
    throw new Error('upstream should not be called');
  });

  const response = await worker.fetch(
    jsonRequest('/v1/explore/jobs', {
      camera: { hfov: 88, pitch: 0, yaw: 12 },
      parentNodeId: 'root',
      prompt: 'enter the tower',
      sourceViewDataUrl: pngDataUrl
    }),
    env({ EXPLORE_JOBS: undefined })
  );
  const body = await response.json();

  assert.equal(response.status, 500);
  assert.equal(body.error, 'Missing EXPLORE_JOBS KV binding.');
});
