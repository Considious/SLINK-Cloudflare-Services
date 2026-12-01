import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { test } from 'node:test';
import worker from './worker.js';

const origin = 'https://assets.example.test';
const githubSecret = 'fixture-github-webhook';
const builderToken = 'fixture-builder-token';
const deployHook = 'https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/fixture';
const webhookPath = '/v1/pda-build/github';
const jobsPath = '/v1/pda-build/jobs';
const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40), D = 'd'.repeat(40);
const sha = text => createHash('sha256').update(text).digest('hex');

function storage() {
  const keys = new Map();
  let seq = 0;
  let headRequests = 0;
  return {
    keys,
    get headRequests() { return headRequests; },
    fail: null,
    async put(key, text, options = {}) {
      if (key === this.fail) throw Error('fixture write interrupted');
      const old = keys.get(key);
      const condition = options.onlyIf;
      if (condition?.etagDoesNotMatch === '*' && old || condition?.etagMatches && old?.etag !== condition.etagMatches) return null;
      const etag = String(++seq);
      const object = {
        httpEtag: JSON.stringify(etag), etag, size: Buffer.byteLength(text), body: text, uploaded: new Date(0),
        text: async () => text, json: async () => JSON.parse(text),
      };
      keys.set(key, object);
      return object;
    },
    async get(key) { return keys.get(key) || null; },
    async head(key) { headRequests++; return keys.get(key) || null; },
  };
}

function fixture(t) {
  const bucket = storage();
  const env = { GRAPHICS_ASSETS: bucket, PDA_GITHUB_WEBHOOK_SECRET: githubSecret,
    PDA_DEPLOY_HOOK_URL: deployHook, PDA_BUILD_TOKEN: builderToken };
  let hookRequests = 0, hookFailed = false, history = 'behind';
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    assert.equal(typeof input, 'string', 'Worker subrequests use URL strings');
    if (options?.redirect === 'error') throw new TypeError('Workers does not support redirect: error');
    assert.equal(options?.redirect, 'manual', 'Do not forward Deploy Hook or GitHub credentials through redirects');
    if (String(input) === deployHook) {
      hookRequests++;
      return hookFailed ? new Response('', { status: 500 }) :
        Response.json({ success: true, result: { build_uuid: 'fixture-build-' + hookRequests } });
    }
    assert.match(String(input), /^https:\/\/api\.github\.com\/repos\/Considious\/Torn-Scripts\/compare\//);
    return Response.json({ status: history, files: [{ filename: 'SLINK-PDA/README.md' }] });
  });
  function call(path, init) { return worker.fetch(new Request(origin + path, init), env); }
  function push({ branch = 'main', before = A, after = B, paths = ['SLINK-PDA/src/feature.js'],
    signature = true, event = 'push', repository = 1310773014, removed = [], added = [], forced = false } = {}) {
    const body = JSON.stringify({ before, after, ref: 'refs/heads/' + branch, repository: { id: repository }, forced,
      commits: [{ id: after, modified: paths, added, removed }], deleted: false });
    return call(webhookPath, { method: 'POST', body, headers: {
      'X-GitHub-Event': event,
      'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', signature ? githubSecret : 'mistake').update(body).digest('hex'),
    } });
  }
  function auth(path, data) {
    return call(path, { method: data ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + builderToken },
      body: data && JSON.stringify(data) });
  }
  return { bucket, call, push, auth, hookRequests: () => hookRequests,
    hookFailed: value => { hookFailed = value; }, history: value => { history = value; } };
}

function release(commit, { broken = false } = {}) {
  const runtime = '/* runtime ' + commit + ' */';
  const addon = '/* addon */';
  const revision = 'sha256-' + sha(runtime + '\n;\n' + addon);
  const files = { 'runtime-1.min.js.part': runtime, 'addons-1.min.js': addon, 'dashboard.user.js': '// fixture launcher' };
  const bundles = [
    { kind: 'runtime', path: 'runtime-1.min.js.part', bytes: Buffer.byteLength(runtime), sha256: broken ? sha('wrong') : sha(runtime) },
    { kind: 'addon', path: 'addons-1.min.js', bytes: Buffer.byteLength(addon), sha256: sha(addon) },
  ];
  return { commit, files, manifest: { schema: 1, mode: 'compiled', releaseId: 'sha256-' + sha(commit), revision,
    sourceRevision: revision, storageProtocol: 3, bundles } };
}

test('accepts signed PDA pushes on both branches and ignores unrelated events', async t => {
  const f = fixture(t);
  assert.equal((await f.push({ signature: false })).status, 401);
  assert.equal((await f.push({ repository: 12 })).status, 403);
  assert.equal((await f.push({ event: 'ping' })).status, 200);
  assert.equal((await f.push({ branch: 'other' })).status, 200);
  assert.equal((await f.push({ paths: ['README.md'] })).status, 200);
  assert.equal(f.hookRequests(), 0);
  assert.equal((await f.push({ paths: [], removed: ['SLINK-PDA/old-file.js'] })).status, 202);
  assert.equal((await f.push({ branch: 'cloudflare-migration', after: C, paths: [], added: ['SLINK-PDA/new-file.js'] })).status, 202);
  assert.equal((await f.call(jobsPath)).status, 401);
  assert.deepEqual((await (await f.auth(jobsPath)).json()).jobs, [
    { channel: 'stable', branch: 'main', commit: B },
    { channel: 'preview', branch: 'cloudflare-migration', commit: C },
  ]);
});

test('deduplicates simultaneous deliveries and allows redelivery after a rejected hook', async t => {
  const f = fixture(t);
  const twins = await Promise.all([f.push(), f.push()]);
  assert.deepEqual(twins.map(response => response.status).sort(), [200, 202]);
  assert.equal(f.hookRequests(), 1);
  f.hookFailed(true);
  const rejected = await f.push({ before: B, after: C });
  assert.equal(rejected.status, 502);
  const error = await rejected.json();
  assert.equal(error.hookStatus, 500);
  assert.equal(error.hookFailure, 'http-error');
  assert.ok(!JSON.stringify(error).includes(deployHook));
  f.hookFailed(false);
  assert.equal((await f.push({ before: B, after: C })).status, 202);
  const late = await (await f.push()).json();
  assert.match(late.ignored, /Superseded/);
  assert.equal(f.hookRequests(), 3);
});

test('publishes immutable verified files, keeps channels independent and blocks stale activation', async t => {
  const f = fixture(t);
  await f.push();
  await f.push({ branch: 'cloudflare-migration', after: D });
  assert.equal((await f.call('/pda/manifest.json')).status, 404);
  assert.equal((await f.auth('/v1/pda-build/publish/stable', release(B, { broken: true }))).status, 400);
  const stable = release(B);
  assert.equal((await (await f.auth('/v1/pda-build/publish/stable', stable)).json()).published, true);
  assert.equal((await (await f.call('/pda/manifest.json')).json()).sourceCommit, B);
  assert.equal((await f.call('/pda/preview/manifest.json')).status, 404);
  assert.equal((await (await f.auth('/v1/pda-build/publish/preview', release(D))).json()).published, true);
  assert.equal((await (await f.call('/pda/preview/manifest.json')).json()).sourceCommit, D);
  for (const path of ['/pda/dashboard.user.js', '/pda/releases/' + stable.manifest.releaseId + '/runtime-1.min.js.part']) {
    assert.equal((await f.call(path)).status, 200);
  }
  await f.push({ before: B, after: C });
  assert.match((await (await f.auth('/v1/pda-build/publish/stable', stable)).json()).ignored, /superseded/);
  const next = release(C);
  f.bucket.fail = 'pda/releases/' + next.manifest.releaseId + '/addons-1.min.js';
  assert.equal((await f.auth('/v1/pda-build/publish/stable', next)).status, 502);
  assert.equal((await (await f.call('/pda/manifest.json')).json()).sourceCommit, B);
  assert.equal((await f.call('/pda/releases/' + next.manifest.releaseId + '/runtime-1.min.js.part')).status, 404);
  f.bucket.fail = null;
  assert.equal((await (await f.auth('/v1/pda-build/publish/stable', next)).json()).published, true);
  assert.equal((await (await f.call('/pda/manifest.json')).json()).sourceCommit, C);
  assert.equal((await f.call('/pda/releases/' + stable.manifest.releaseId + '/runtime-1.min.js.part')).status, 200);
});

test('public PDA routes answer CORS preflight without publishing files or exposing build controls', async t => {
  const f = fixture(t);
  for (const path of ['/pda/manifest.json', '/pda/preview/dashboard.user.js',
    '/pda/releases/sha256-' + 'a'.repeat(64) + '/runtime-1.min.js.part']) {
    const response = await f.call(path, { method: 'OPTIONS', headers: {
      Origin: 'https://www.torn.com', 'Access-Control-Request-Method': 'GET',
    } });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
    assert.equal(response.headers.get('Access-Control-Allow-Methods'), 'GET, HEAD, OPTIONS');
    assert.equal(await response.text(), '');
  }
  const protectedResponse = await f.call('/v1/pda-build/jobs', { method: 'OPTIONS' });
  assert.notEqual(protectedResponse.status, 204);
  assert.equal(protectedResponse.headers.get('Access-Control-Allow-Origin'), null);
});

test('public distribution responses expose CORS headers on HTTP errors', async t => {
  const f = fixture(t);
  const missing = await f.call('/pda/manifest.json');
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(missing.headers.get('Access-Control-Allow-Methods'), 'GET, HEAD, OPTIONS');
  const method = await f.call('/pda/manifest.json', { method: 'POST' });
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('Access-Control-Allow-Origin'), '*');
  const unavailable = await worker.fetch(new Request(origin + '/pda/manifest.json'), {});
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get('Access-Control-Allow-Origin'), '*');
  const protectedError = await f.call('/v1/pda-build/jobs');
  assert.equal(protectedError.headers.get('Access-Control-Allow-Origin'), null);
});

test('successful immutable bundles are served from edge cache after publication verification', async t => {
  const previous = globalThis.caches;
  const entries = new Map();
  globalThis.caches = { default: {
    async match(request) { return entries.get(request.url)?.clone() || null; },
    async put(request, response) { entries.set(request.url, response); },
  } };
  try {
    const f = fixture(t);
    const built = release(B);
    await f.push();
    assert.equal((await f.auth('/v1/pda-build/publish/stable', built)).status, 200);
    const url = '/pda/releases/' + built.manifest.releaseId + '/runtime-1.min.js.part';
    assert.equal((await f.call(url)).status, 200);
    assert.equal(f.bucket.headRequests, 1, 'The first cache miss must check the immutable release manifest in R2');
    assert.equal((await f.call(url)).status, 200);
    assert.equal(f.bucket.headRequests, 1, 'A cached success should avoid another R2 existence check');
  } finally {
    if (previous === undefined) delete globalThis.caches;
    else globalThis.caches = previous;
  }
});
