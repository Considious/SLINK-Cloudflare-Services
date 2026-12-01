import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import worker from './worker.js';
import { serveStickerAsset } from '../sticker-assets.js';

const token = 'ab'.repeat(32);
const hash = value => createHash('sha256').update(value).digest('hex');
const image = Buffer.from('UklGRtIAAABXRUJQVlA4TMUAAAAvP8APEBcgEEji2Z9hRoFAikMZaYFAktxK889/QPUHCLFtx21e0haC+BhCF33NRBDERxCy6NJ0/H43ABH9nwD9xRqH5cl7mG+76pRd2JI27yS9e29S9YoUyV+wZU7/2iU1MpPMlZZY9AQ0b0J4V0Zi0RPQvAlxNJ8M49oirnRj9YhFMxgREEcTYloB7cpwFn3RnSsDmjMBwglgeAu6d4XmTQgvGJl1yZj/kDL6BdUr0rv3Jm3eSZInSdUpu3fnbad6VPQXAQA=', 'base64');
const name = `jack-idle.${hash(image)}.webp`;
const key = 'assets/companions/jack-o-slink/animations/' + name;
const endpoint = '/v1/assets/' + key;

function fixture() {
  const objects = new Map();
  let writes = 0;
  const env = {
    ASSET_UPLOAD_TOKEN_SHA256: hash(token),
    GRAPHICS_ASSETS: {
      async put(key, bytes, { onlyIf, httpMetadata, customMetadata }) {
        writes++;
        if (onlyIf) {
          assert.equal(onlyIf.get('If-None-Match'), '*');
          if (objects.has(key)) return null;
        }
        const object = { size: Buffer.byteLength(bytes), httpMetadata, customMetadata, body: bytes };
        objects.set(key, object);
        return object;
      },
      async head(key) { return objects.get(key); },
      async get(key) { return objects.get(key); },
      async list({ prefix }) {
        return {objects:[...objects].filter(([key])=>key.startsWith(prefix)).map(([key,value])=>({key,...value})),truncated:false};
      }
    }
  };
  return { env, objects, writes: () => writes };
}

function request(path = endpoint, options = {}) {
  return new Request('https://uploader.example' + path, {
    method: 'PUT', body: image,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'image/webp' },
    ...options
  });
}

test('requires a configured bucket and valid scoped token before touching R2', async () => {
  const { env, writes } = fixture();
  assert.equal((await worker.fetch(request(), {})).status, 503);
  assert.equal((await worker.fetch(request(endpoint, { headers: {} }), env)).status, 401);
  assert.equal((await worker.fetch(request(endpoint, { headers: { Authorization: 'Bearer ' + 'cd'.repeat(32) } }), env)).status, 401);
  assert.equal(writes(), 0);
});

test('writes a verified image and safely accepts simultaneous retries', async () => {
  const { env, objects } = fixture();
  const replies = await Promise.all([worker.fetch(request(), env), worker.fetch(request(), env)]);
  assert.deepEqual(replies.map(reply => reply.status).sort(), [200, 201]);
  const response = await replies.find(reply => reply.status === 201).json();
  assert.deepEqual(response, { ok: true, created: true, key, size: image.length, sha256: hash(image), contentType: 'image/webp' });
  assert.equal(objects.get(key).customMetadata.sha256, hash(image));
  assert.equal(objects.size, 1);
});

test('accepts hash-named legacy root objects and validates protected health', async () => {
  const { env } = fixture();
  assert.equal((await worker.fetch(request('/v1/assets/' + name), env)).status, 201);
  const health = await worker.fetch(new Request('https://uploader.example/v1/health', {
    headers: { Authorization: 'Bearer ' + token }
  }), env);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).maxBytes, 4 * 1024 * 1024);
});

test('refuses conflicting objects without overwriting', async () => {
  const { env, objects } = fixture();
  const preexisting = { size: image.length };
  objects.set(key, preexisting);
  assert.equal((await worker.fetch(request(), env)).status, 409);
  assert.equal(objects.get(key), preexisting);
});

test('rejects invalid types, bytes, keys, and content hashes', async () => {
  const { env, writes } = fixture();
  const badType = request();
  badType.headers.set('Content-Type', 'text/html');
  assert.equal((await worker.fetch(badType, env)).status, 415);
  assert.equal((await worker.fetch(request(endpoint, { body: 'fake' }), env)).status, 415);
  assert.equal((await worker.fetch(request(endpoint.replace(hash(image), '0'.repeat(64))), env)).status, 422);
  assert.equal((await worker.fetch(request('/v1/assets/private/' + name), env)).status, 400);
  assert.equal((await worker.fetch(request(endpoint + '?target=other'), env)).status, 404);
  assert.equal((await worker.fetch(request(endpoint, { method: 'DELETE' }), env)).status, 405);
  assert.equal((await worker.fetch(request(endpoint, { method: 'GET', body: undefined }), env)).status, 405);
  assert.equal(writes(), 0);
});

test('bounds streamed bytes independently of Content-Length', async () => {
  const { env, writes } = fixture();
  const large = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(4 * 1024 * 1024));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    }
  });
  const oversized = request(endpoint, { body: large, duplex: 'half' });
  assert.equal((await worker.fetch(oversized, env)).status, 413);
  assert.equal(writes(), 0);
});

test('requires a credential when the legacy upload secret is absent', async () => {
  const { env, writes } = fixture();
  delete env.ASSET_UPLOAD_TOKEN_SHA256;
  assert.equal((await worker.fetch(request(), env)).status, 401);
  assert.equal(writes(), 0);
});

test('uploads GIF stickers, publishes only verified catalog entries, and serves public previews', async () => {
  const {env}=fixture();
  const gif=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
  const key='assets/stickers/gobfather/candy-bribe.'+hash(gif)+'.gif';
  const upload=url=>request(url,{body:gif,headers:{Authorization:'Bearer '+token,'Content-Type':'image/gif'}});
  assert.equal((await worker.fetch(upload('/v1/assets/'+key),env)).status,201);
  assert.equal((await worker.fetch(upload('/v1/assets/'+key.replace('gobfather','other')),env)).status,400);
  assert.equal((await worker.fetch(upload('/v1/assets/'+key.replace('stickers','themes')),env)).status,400);
  const publish=(row,authorization='Bearer '+token)=>worker.fetch(request('/v1/stickers/catalog',{
    body:JSON.stringify({schema:1,rows:[row]}),headers:{Authorization:authorization,'Content-Type':'application/json'}
  }),env);
  const row={shortcode:':gobfather.candy-bribe:',title:'Candy Bribe',image:key,preview:null};
  assert.equal((await publish(row,'')).status,401);
  assert.equal((await publish({...row,shortcode:':jack-o-slink.candy-bribe:'})).status,422);
  assert.equal((await publish({...row,image:key.replace(hash(gif),'a'.repeat(64))})).status,422);
  assert.equal((await publish(row)).status,200);
  const get=(path,method='GET')=>{
    const url=new URL('https://cdn.example'+path);
    return serveStickerAsset(new Request(url,{method}),url,env.GRAPHICS_ASSETS);
  };
  assert.deepEqual(await (await get('/api/assets/stickers/catalog.json')).json(),{schema:1,rows:[row]});
  const payload=await get('/api/'+key);
  assert.equal(payload.headers.get('Content-Type'),'image/gif');
  assert.equal(payload.headers.get('Access-Control-Allow-Origin'),'*');
  assert.deepEqual(Buffer.from(await payload.arrayBuffer()),gif);
  assert.equal((await get('/api/'+key,'HEAD')).status,200);
  assert.equal((await get('/api/'+key.replace('gobfather','other'))).status,404);
});
