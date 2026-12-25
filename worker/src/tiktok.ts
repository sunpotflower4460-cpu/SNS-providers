// Sunpot Poster — public TikTok endpoints.
//
// These endpoints back the public Sunpot Poster web app
// (https://sunpotflower4460-cpu.github.io/SNS-providers/poster/).
// Sunpot Poster is open to any TikTok user: a visitor connects their own
// TikTok account with TikTok's official login, picks a video in their
// browser, and publishes it to their own account. There is no sign-up
// with us and we keep no user database.
//
// How data flows, honestly:
// - The app's client secret never leaves this Worker. It is stored as a
//   Worker secret (TIKTOK_CLIENT_SECRET) and is only used here, server
//   side, to exchange or refresh OAuth tokens with TikTok.
// - A visitor's access and refresh tokens are returned to that visitor's
//   browser and stored only there (localStorage on their own device).
//   This Worker never stores, logs, or otherwise keeps user tokens.
// - The token exchange/refresh endpoints are the only place tokens are
//   created. The relay endpoints below receive the visitor's own access
//   token from their browser, forward one fixed TikTok API call, and
//   return TikTok's response. Nothing is persisted.
// - Video bytes never pass through this Worker. After the publish init
//   call, the browser uploads the file directly to the upload URL that
//   TikTok returns.

export interface TikTokEnv {
  TIKTOK_CLIENT_KEY?: string;
  TIKTOK_CLIENT_SECRET?: string;
  TIKTOK_REDIRECT_URI?: string;
  [key: string]: unknown;
}

const TIKTOK_API = 'https://open.tiktokapis.com';
const SERVICE_ORIGIN = 'https://sunpotflower4460-cpu.github.io';
const DEFAULT_REDIRECT_URI = 'https://sunpotflower4460-cpu.github.io/SNS-providers/tiktok-callback';
const SCOPES = 'user.info.basic,video.upload,video.publish';
const MAX_TITLE_CHARS = 2200;

function corsHeaders(request: Request) {
  void request;
  return {
    'access-control-allow-origin': SERVICE_ORIGIN,
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type',
    vary: 'Origin',
  };
}

function json(data: unknown, status: number, request: Request) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      ...corsHeaders(request),
    },
  });
}

function configured(env: TikTokEnv) {
  return Boolean((env.TIKTOK_CLIENT_KEY || '').trim() && (env.TIKTOK_CLIENT_SECRET || '').trim());
}

function redirectUri(env: TikTokEnv) {
  return (env.TIKTOK_REDIRECT_URI || '').trim() || DEFAULT_REDIRECT_URI;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json<Record<string, unknown>>();
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

function stringField(body: Record<string, unknown>, name: string, maxLength: number): string {
  const value = body[name];
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= maxLength ? trimmed : '';
}

async function tokenRequest(env: TikTokEnv, fields: Record<string, string>) {
  const form = new URLSearchParams(fields);
  const response = await fetch(`${TIKTOK_API}/v2/oauth/token/`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const text = await response.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { error: 'invalid_response', error_description: 'TikTok returned an unreadable response.' };
  }
}

async function relayToTikTok(request: Request, accessToken: string, path: string, payload: Record<string, unknown>) {
  const response = await fetch(`${TIKTOK_API}${path}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  try {
    return json(JSON.parse(text) as unknown, 200, request);
  } catch {
    return json({ error: { code: 'invalid_response', message: 'TikTok returned an unreadable response.' } }, 502, request);
  }
}

// Returns a Response for Sunpot Poster TikTok paths, or null when the
// request is not one of them (the caller then continues normal routing).
export async function handleTikTokRequest(request: Request, env: TikTokEnv): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/tiktok/')) return null;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  if (request.method === 'GET' && url.pathname === '/api/tiktok/config') {
    if (!configured(env)) {
      return json({ configured: false, error: 'Sunpot Poster is not configured on the server yet.' }, 503, request);
    }
    return json({
      configured: true,
      clientKey: (env.TIKTOK_CLIENT_KEY || '').trim(),
      redirectUri: redirectUri(env),
      scopes: SCOPES,
    }, 200, request);
  }

  if (!configured(env)) {
    return json({ error: 'Sunpot Poster is not configured on the server yet.' }, 503, request);
  }

  if (request.method === 'POST' && url.pathname === '/api/tiktok/exchange') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Request body must be JSON.' }, 400, request);
    const code = stringField(body, 'code', 4096);
    if (!code) return json({ error: 'code is required.' }, 400, request);
    const tokens = await tokenRequest(env, {
      client_key: (env.TIKTOK_CLIENT_KEY || '').trim(),
      client_secret: (env.TIKTOK_CLIENT_SECRET || '').trim(),
      code: decodeURIComponent(code),
      grant_type: 'authorization_code',
      redirect_uri: redirectUri(env),
    });
    return json(tokens, 200, request);
  }

  if (request.method === 'POST' && url.pathname === '/api/tiktok/refresh') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Request body must be JSON.' }, 400, request);
    const refreshToken = stringField(body, 'refreshToken', 4096);
    if (!refreshToken) return json({ error: 'refreshToken is required.' }, 400, request);
    const tokens = await tokenRequest(env, {
      client_key: (env.TIKTOK_CLIENT_KEY || '').trim(),
      client_secret: (env.TIKTOK_CLIENT_SECRET || '').trim(),
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    return json(tokens, 200, request);
  }

  if (request.method === 'POST' && url.pathname === '/api/tiktok/creator-info') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Request body must be JSON.' }, 400, request);
    const accessToken = stringField(body, 'accessToken', 4096);
    if (!accessToken) return json({ error: 'accessToken is required.' }, 400, request);
    return relayToTikTok(request, accessToken, '/v2/post/publish/creator_info/query/', {});
  }

  if (request.method === 'POST' && url.pathname === '/api/tiktok/init') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Request body must be JSON.' }, 400, request);
    const accessToken = stringField(body, 'accessToken', 4096);
    if (!accessToken) return json({ error: 'accessToken is required.' }, 400, request);
    const postInfo = body.postInfo && typeof body.postInfo === 'object' && !Array.isArray(body.postInfo)
      ? body.postInfo as Record<string, unknown>
      : null;
    const sourceInfo = body.sourceInfo && typeof body.sourceInfo === 'object' && !Array.isArray(body.sourceInfo)
      ? body.sourceInfo as Record<string, unknown>
      : null;
    if (!postInfo || !sourceInfo) return json({ error: 'postInfo and sourceInfo are required.' }, 400, request);
    const title = typeof postInfo.title === 'string' ? postInfo.title : '';
    if (!title || title.length > MAX_TITLE_CHARS) return json({ error: 'A title of up to 2200 characters is required.' }, 400, request);
    if (typeof postInfo.privacy_level !== 'string' || !postInfo.privacy_level) {
      return json({ error: 'privacy_level is required.' }, 400, request);
    }
    if (sourceInfo.source !== 'FILE_UPLOAD') return json({ error: 'source must be FILE_UPLOAD.' }, 400, request);
    return relayToTikTok(request, accessToken, '/v2/post/publish/video/init/', {
      post_info: {
        title,
        privacy_level: postInfo.privacy_level,
        disable_comment: postInfo.disable_comment === true,
        disable_duet: postInfo.disable_duet === true,
        disable_stitch: postInfo.disable_stitch === true,
      },
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: sourceInfo.video_size,
        chunk_size: sourceInfo.chunk_size,
        total_chunk_count: sourceInfo.total_chunk_count,
      },
    });
  }

  if (request.method === 'POST' && url.pathname === '/api/tiktok/status') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Request body must be JSON.' }, 400, request);
    const accessToken = stringField(body, 'accessToken', 4096);
    const publishId = stringField(body, 'publishId', 512);
    if (!accessToken || !publishId) return json({ error: 'accessToken and publishId are required.' }, 400, request);
    return relayToTikTok(request, accessToken, '/v2/post/publish/status/fetch/', { publish_id: publishId });
  }

  return json({ error: 'Unknown Sunpot Poster endpoint.' }, 404, request);
}
