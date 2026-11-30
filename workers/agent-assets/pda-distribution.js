const repository = 'Considious/Torn-Scripts';
const repositoryId = 1310773014;
const channels = { main: 'stable', 'cloudflare-migration': 'preview' };
const commitPattern = /^[a-f0-9]{40}$/;
const releasePattern = /^sha256-[a-f0-9]{64}$/;
const digestPattern = /^[a-f0-9]{64}$/;
const filePattern = /^(?:runtime-[1-9]\d*\.min\.js\.part|addons-[1-9]\d*\.min\.js)$/;
const encoder = new TextEncoder();
const boundary = '\n;\n';
const webhookPath = '/v1/pda-build/github';
const controlPath = '/v1/pda-build';
const statePath = channel => 'pda/control/' + channel + '.json';
const objectPath = (release, file) => 'pda/releases/' + release + '/' + file;
const stableInstallerFallback = 'https://raw.githubusercontent.com/Considious/Torn-Scripts/main/SLINK-PDA/SLINK_PDA_Dashboard.user.js';
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

class PdaRequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readBody(request, limit) {
  const reader = request.body?.getReader();
  if (!reader) throw new PdaRequestError(400, 'Missing request body.');
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new PdaRequestError(413, 'PDA request body exceeds the size limit.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function parseJson(bytes) {
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { throw new PdaRequestError(400, 'Invalid JSON body.'); }
}

const hmac = secret => crypto.subtle.importKey('raw', encoder.encode(secret),
  { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

async function verifyGithub(request, bytes, secret) {
  const signature = request.headers.get('X-Hub-Signature-256') || '';
  if (!/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  const digest = Uint8Array.from(signature.slice(7).match(/../g), hex => parseInt(hex, 16));
  return crypto.subtle.verify('HMAC', await hmac(secret), digest, bytes);
}

async function verifyBuilder(request, secret) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
  if (!token) return false;
  const context = encoder.encode('SLINK PDA release builder');
  const proof = await crypto.subtle.sign('HMAC', await hmac(token), context);
  return crypto.subtle.verify('HMAC', await hmac(secret), proof, context);
}

async function stateFor(bucket, channel) {
  const stored = await bucket.get(statePath(channel));
  return stored ? { ...(await stored.json()), etag: stored.etag } : {};
}

function updateState(bucket, channel, current, next) {
  return bucket.put(statePath(channel), JSON.stringify(next), {
    onlyIf: current.etag ? { etagMatches: current.etag } : { etagDoesNotMatch: '*' },
  });
}

const isPdaPath = path => typeof path === 'string' && path.startsWith('SLINK-PDA/');

async function compareCommits(env, before, after) {
  const headers = { 'User-Agent': 'SLINK-PDA-Build', Accept: 'application/vnd.github+json' };
  if (env.PDA_GITHUB_READ_TOKEN) headers.Authorization = 'Bearer ' + env.PDA_GITHUB_READ_TOKEN;
  const response = await fetch('https://api.github.com/repos/' + repository + '/compare/' + before + '...' + after,
    { headers, redirect: 'manual', signal: AbortSignal.timeout(4500) });
  if (!response.ok) throw new PdaRequestError(502, 'GitHub could not compare PDA revisions (HTTP ' + response.status + ').');
  return response.json();
}

async function relevantPush(payload, env) {
  const commits = payload.commits;
  const fields = ['added', 'modified', 'removed'];
  if (commits.some(commit => fields.some(field => Array.isArray(commit?.[field]) && commit[field].some(isPdaPath)))) return true;
  if (commits.length > 0 && commits.length < 2048 &&
      commits.every(commit => fields.every(field => Array.isArray(commit?.[field])))) return false;
  if (/^0{40}$/.test(payload.before)) return false;
  const diff = await compareCommits(env, payload.before, payload.after);
  // The compare API caps its changed-file list. Build conservatively at the cap.
  return Array.isArray(diff.files) && (diff.files.length >= 300 ||
    diff.files.some(file => isPdaPath(file.filename) || isPdaPath(file.previous_filename)));
}

async function onGithubPush(request, env) {
  if (request.method !== 'POST') return json({ error: 'Use POST for GitHub deliveries.' }, 405);
  if (!env.PDA_GITHUB_WEBHOOK_SECRET) return json({ error: 'PDA GitHub webhook secret is unavailable.' }, 503);
  const bytes = await readBody(request, 25 * 1024 * 1024);
  if (!await verifyGithub(request, bytes, env.PDA_GITHUB_WEBHOOK_SECRET)) return json({ error: 'Invalid GitHub signature.' }, 401);
  const event = request.headers.get('X-GitHub-Event');
  if (event === 'ping') return json({ ok: true });
  if (event !== 'push') return json({ ignored: 'Only push deliveries are used.' });
  const payload = parseJson(bytes);
  if (payload?.repository?.id !== repositoryId) return json({ error: 'Unexpected GitHub repository.' }, 403);
  const branch = Object.keys(channels).find(name => payload.ref === 'refs/heads/' + name);
  if (!branch || payload.deleted) return json({ ignored: 'Untracked branch or deletion.' });
  if (!commitPattern.test(payload.before || '') || !commitPattern.test(payload.after || '') ||
      /^0{40}$/.test(payload.after) || !Array.isArray(payload.commits)) {
    return json({ error: 'Push is missing the exact source revision or commit list.' }, 400);
  }
  if (payload.forced) return json({ ignored: 'Forced pushes require manual review.' });
  if (!await relevantPush(payload, env)) return json({ ignored: 'No changes under SLINK-PDA/.' });
  const hook = new URL(env.PDA_DEPLOY_HOOK_URL || 'https://invalid.example/');
  if (hook.origin !== 'https://api.cloudflare.com' ||
      !/^\/client\/v4\/workers\/builds\/deploy_hooks\/[A-Za-z0-9_-]+$/.test(hook.pathname) ||
      hook.search || hook.hash || hook.username || hook.password) {
    return json({ error: 'PDA Cloudflare Deploy Hook is unavailable.' }, 503);
  }

  const bucket = env.GRAPHICS_ASSETS;
  const channel = channels[branch];
  const commit = payload.after;
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await stateFor(bucket, channel);
    if (current.commit === commit && (current.buildId || current.active?.commit === commit || current.claimUntil > Date.now())) {
      return json({ duplicate: true, commit, channel });
    }
    if (current.commit && current.commit !== commit && current.commit !== payload.before &&
        !payload.commits.some(entry => entry?.id === current.commit)) {
      const history = await compareCommits(env, current.commit, commit);
      if (history.status !== 'ahead') return json({ ignored: 'Superseded or divergent push.', commit, channel });
    }
    const next = { branch, commit, active: current.active, claimUntil: Date.now() + 15000 };
    const claim = await updateState(bucket, channel, current, next);
    if (!claim) continue;
    let buildId;
    let hookStatus = null;
    let hookFailure = 'network-error';
    try {
      const response = await fetch(hook.href, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(4500) });
      hookStatus = response.status;
      const result = await response.json().catch(() => null);
      if (response.ok && result?.success === true && typeof result.result?.build_uuid === 'string') {
        buildId = result.result.build_uuid;
      } else {
        hookFailure = response.ok ? 'unexpected-response' : 'http-error';
      }
    } catch (error) {
      if (error?.name === 'TimeoutError') hookFailure = 'timeout';
    }
    if (!buildId) {
      await updateState(bucket, channel, claim, { ...next, claimUntil: 0 });
      return json({ error: 'Cloudflare did not accept the PDA build trigger. Redeliver the GitHub webhook.',
        commit, channel, hookStatus, hookFailure }, 502);
    }
    await updateState(bucket, channel, claim, { ...next, buildId, claimUntil: 0 });
    return json({ queued: true, commit, channel, buildId }, 202);
  }
  return json({ error: 'A concurrent PDA push changed the build request. Redeliver the GitHub webhook.' }, 503);
}

async function sha256(value) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))),
    byte => byte.toString(16).padStart(2, '0')).join('');
}

async function storeImmutable(bucket, release, name, text) {
  const key = objectPath(release, name);
  await bucket.put(key, text, { onlyIf: { etagDoesNotMatch: '*' } });
  const stored = await bucket.get(key);
  if (!stored || stored.size !== encoder.encode(text).byteLength || await stored.text() !== text) {
    throw new PdaRequestError(502, 'R2 verification failed for ' + name + '.');
  }
  return stored.uploaded;
}

async function fallbackInstaller(request) {
  try {
    const upstream = await fetch(stableInstallerFallback, {
      redirect: 'manual', signal: AbortSignal.timeout(5000),
    });
    if (!upstream.ok) return null;
    const source = await upstream.text();
    if (!source.startsWith('// ==UserScript==') || !/^\/\/ @name\s+SLINK PDA Dashboard\s*$/m.test(source) ||
        !source.includes('// ==/UserScript==')) return null;
    return new Response(request.method === 'HEAD' ? null : source, { headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    } });
  } catch {
    return null;
  }
}

async function publish(request, bucket, channel) {
  const { commit, manifest, files } = parseJson(await readBody(request, 8 * 1024 * 1024)) || {};
  if (!commitPattern.test(commit || '') || manifest?.mode !== 'compiled' || manifest.schema !== 1 ||
      !releasePattern.test(manifest.releaseId || '') || !releasePattern.test(manifest.revision || '') ||
      ![2, 3].includes(manifest.storageProtocol) || !Array.isArray(manifest.bundles) ||
      manifest.bundles.length > 32 || typeof files?.['dashboard.user.js'] !== 'string') {
    throw new PdaRequestError(400, 'Invalid compiled PDA release envelope.');
  }
  let state = await stateFor(bucket, channel);
  if (state.commit !== commit) return json({ ignored: 'A newer push superseded this build.', commit, channel });
  const runtime = [], addons = [];
  const entries = await Promise.all(manifest.bundles.map(async bundle => {
    const group = bundle?.kind === 'runtime' ? runtime : addons;
    const expected = group === runtime ? 'runtime-' + (group.length + 1) + '.min.js.part' :
      'addons-' + (group.length + 1) + '.min.js';
    const text = files[bundle?.path];
    if ((bundle?.kind !== 'runtime' && bundle?.kind !== 'addon') || bundle.path !== expected ||
        (group === runtime && addons.length) || typeof text !== 'string' || !digestPattern.test(bundle.sha256 || '') ||
        encoder.encode(text).byteLength !== bundle.bytes) {
      throw new PdaRequestError(400, 'Invalid compiled PDA bundle descriptor.');
    }
    group.push(text);
    if (await sha256(text) !== bundle.sha256) throw new PdaRequestError(400, 'Checksum mismatch for ' + expected + '.');
    return [expected, text];
  }));
  if (!runtime.length || !addons.length || 'sha256-' + await sha256([runtime.join(''), ...addons].join(boundary)) !== manifest.revision) {
    throw new PdaRequestError(400, 'The assembled PDA runtime checksum did not match.');
  }
  const release = manifest.releaseId;
  const [publishedAt] = await Promise.all([['dashboard.user.js', files['dashboard.user.js']], ...entries]
    .map(([name, text]) => storeImmutable(bucket, release, name, text)));
  const publicManifest = { ...manifest, channel, sourceCommit: commit, publishedAt };
  await storeImmutable(bucket, release, 'manifest.json', JSON.stringify(publicManifest));
  // A newer push or another publisher may have changed the pointer during upload.
  for (let attempt = 0; attempt < 5; attempt++) {
    state = await stateFor(bucket, channel);
    if (state.commit !== commit) return json({ ignored: 'A newer push superseded this build.', commit, channel });
    if (state.active?.release === release) return json({ published: true, release, channel });
    const { etag, ...next } = state;
    next.active = { commit, release, previous: state.active?.release || null };
    if (await updateState(bucket, channel, state, next)) return json({ published: true, release, channel });
  }
  return json({ error: 'PDA release files were verified but channel activation conflicted. Retry the build.' }, 503);
}

async function control(request, pathname, env) {
  if (!env.PDA_BUILD_TOKEN) return json({ error: 'PDA build authentication is unavailable.' }, 503);
  if (!await verifyBuilder(request, env.PDA_BUILD_TOKEN)) return json({ error: 'Invalid PDA build credential.' }, 401);
  const bucket = env.GRAPHICS_ASSETS;
  if (request.method === 'GET' && pathname === controlPath + '/jobs') {
    const jobs = await Promise.all(Object.values(channels).map(async channel => {
      const state = await stateFor(bucket, channel);
      return state.commit && state.active?.commit !== state.commit ? { channel, commit: state.commit, branch: state.branch } : null;
    }));
    return json({ jobs: jobs.filter(Boolean) });
  }
  const channel = pathname.match(/^\/v1\/pda-build\/publish\/(stable|preview)$/)?.[1];
  if (request.method === 'POST' && channel) return publish(request, bucket, channel);
  return json({ error: 'Unknown PDA build operation.' }, 404);
}

async function serve(request, pathname, bucket) {
  if (!['GET', 'HEAD'].includes(request.method)) return json({ error: 'Use GET or HEAD for PDA files.' }, 405);
  const channelPath = pathname.match(/^\/pda\/(preview\/)?(dashboard\.user\.js|manifest\.json)$/);
  const immutablePath = pathname.match(/^\/pda\/(?:preview\/)?releases\/(sha256-[a-f0-9]{64})\/([^/]+)$/);
  let release, file;
  if (channelPath) {
    release = (await stateFor(bucket, channelPath[1] ? 'preview' : 'stable')).active?.release;
    file = channelPath[2];
  } else if (immutablePath && filePattern.test(immutablePath[2])) {
    [, release, file] = immutablePath;
    // Immutable public releases are safe to cache at the edge. Check a cached
    // success before consulting R2; misses still pass the publication check.
    const edgeCache = globalThis.caches?.default;
    if (edgeCache) {
      const cached = await edgeCache.match(request);
      if (cached) return cached;
    }
    if (!await bucket.head(objectPath(release, 'manifest.json'))) release = null;
  }
  const object = release && await bucket.get(objectPath(release, file));
  if (!object) {
    // A first-time installer request can arrive before the first stable R2 release
    // is activated. Serve the authored, installable script during that gap.
    if (channelPath && !channelPath[1] && file === 'dashboard.user.js') {
      const fallback = await fallbackInstaller(request);
      if (fallback) return fallback;
    }
    return json({ error: 'PDA distribution file is not published.' }, 404);
  }
  const response = new Response(request.method === 'HEAD' ? null : object.body, { headers: {
    'Content-Type': file === 'manifest.json' ? 'application/json; charset=utf-8' :
      file === 'dashboard.user.js' ? 'text/javascript; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': immutablePath ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff',
    ETag: object.httpEtag,
  } });
  if (immutablePath && request.method === 'GET' && globalThis.caches?.default) {
    try { await globalThis.caches.default.put(request, response.clone()); } catch { /* edge caching is an optimization */ }
  }
  return response;
}

function publicDistributionCors(response) {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export async function pdaDistribution(request, url, env) {
  if (!(url.pathname.startsWith('/pda/') || url.pathname.startsWith(controlPath + '/'))) return null;
  if (!env.GRAPHICS_ASSETS) {
    const response = json({ error: 'PDA distribution storage is unavailable.' }, 503);
    return url.pathname.startsWith('/pda/') ? publicDistributionCors(response) : response;
  }
  try {
    if (url.pathname === webhookPath) return await onGithubPush(request, env);
    if (url.pathname.startsWith(controlPath + '/')) return await control(request, url.pathname, env);
    const response = await serve(request, url.pathname, env.GRAPHICS_ASSETS);
    return publicDistributionCors(response);
  } catch (error) {
    if (error instanceof PdaRequestError) {
      const response = json({ error: error.message }, error.status);
      return url.pathname.startsWith('/pda/') ? publicDistributionCors(response) : response;
    }
    console.error('SLINK PDA distribution operation failed', { path: url.pathname });
    const response = json({ error: 'PDA distribution operation failed. Inspect Worker logs and retry.' }, 502);
    return url.pathname.startsWith('/pda/') ? publicDistributionCors(response) : response;
  }
}
