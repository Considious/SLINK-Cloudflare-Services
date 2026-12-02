import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import worker from './worker.js';
import artwork from './public-pda-artwork.json' with { type:'json' };

const origin='https://assets.sharedliveintelligencenetwork.app';
const request=(path,env={},options)=>worker.fetch(new Request(origin+path,options),env);

test('the dedicated worker serves the public catalog, verified packs and legacy sticker URLs',async()=>{
 const result=await request('/api/assets/theme-catalog.json');
 assert.equal(result.status,200);
 assert.ok((await result.json()).catalog.themes.some(theme=>theme.id==='slink-dark'&&!theme.scope));
 for(const id of ['halloween-2026','slink-candy-cartel','slink-naughty-list','gothic-valentines']){
  const response=await request('/api/assets/theme-packs/'+id+'.json');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),'*');
  const pack=await response.json();
  assert.equal(pack.id,id);
  assert.ok(pack.files.length>0);
  for(const entry of pack.files){
   assert.equal(entry.path,'/api/assets/files/'+entry.sha256+'/'+entry.alias.split('/').at(-1));
   assert.ok(entry.alias.startsWith('/api/assets/themes/')||entry.alias.startsWith('/api/assets/pda/themes/'));
  }
 }
 assert.equal((await request('/api/assets/theme-packs/slink-dark.json')).status,404);
 const bucket={get:async key=>{
  assert.equal(key,'assets/stickers/catalog.json');
  return {size:2,body:'{}',httpMetadata:{contentType:'application/json'}};
 }};
 assert.equal((await request('/api/assets/stickers/catalog.json',{GRAPHICS_ASSETS:bucket})).status,200);
});

test('the public artwork routes reject private objects and corrupted public artwork',async()=>{
 const read=[];
 const bucket={get:async key=>{read.push(key);return {size:1,body:null};}};
 const env={GRAPHICS_ASSETS:bucket};
 for(const path of ['/api/assets/research/private.xlsx','/api/assets/companions/gobfather/hd.webp',
    '/api/assets/files/'+'0'.repeat(64)+'/gobfather.webp']){
  assert.equal((await request(path,env)).status,404);
 }
 assert.deepEqual(read,[]);
 const publicPreview='/api/assets/companions/gobfather.webp';
 assert.equal((await request(publicPreview,env)).status,503);
 assert.deepEqual(read,[artwork['companions/gobfather.webp'].key]);
 const preflight=await request(publicPreview,env,{method:'OPTIONS'});
 assert.equal(preflight.status,204);
 assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'*');
});

test('the verified text transport encodes only an allowlisted immutable asset',async()=>{
 const filename='halloween-2026-brand.png';
 const bytes=await readFile(new URL('../../themes/assets/'+filename,import.meta.url));
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const bucket={get:async key=>{
  assert.equal(key,'assets/themes/halloween-2026/halloween-2026-brand.'+sha256+'.png');
  // R2 returns an ArrayBuffer. A Node Buffer would mask a broken byte view.
  return {size:bytes.length,arrayBuffer:()=>new Response(bytes).arrayBuffer()};
 }};
 const immut='/api/assets/files/'+sha256+'/'+filename;
 const env={GRAPHICS_ASSETS:bucket};
 for(const query of ['?encoding=base64','?encoding=base64&v=2']){
  const response=await request(immut+query,env);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Content-Type'),'application/json; charset=utf-8');
  const result=await response.json();
  assert.equal(result.type,'image/png');
  assert.equal(result.image.length,4*Math.ceil(bytes.length/3));
  assert.deepEqual(Buffer.from(result.image,'base64'),bytes);
 }
 assert.deepEqual(Buffer.from(await (await request(immut,env)).arrayBuffer()),bytes);
 assert.equal((await request('/api/assets/themes/'+filename+'?encoding=base64')).status,404);
});

test('every catalog artwork URL uses the assets worker and resolves to registered public artwork', async()=>{
 const response=await request('/api/assets/theme-catalog.json');
 const {catalog}=await response.json();
 assert.equal(catalog.schemaVersion,1);
 assert.equal(new Set(catalog.themes.map(theme=>theme.id)).size,catalog.themes.length);
 const visualUrls=[];
 for(const theme of catalog.themes){
  assert.ok(Object.values(theme.tokens).every(value=>!/[{}<>;]|url\s*\(|javascript:/i.test(value)));
  const collect=value=>{
   if(value&&typeof value==='object')Object.values(value).forEach(collect);
   if(typeof value==='string'&&value.startsWith('http'))visualUrls.push(new URL(value));
  };
  collect(theme.assets);
 }
 assert.ok(visualUrls.length>20);
 for(const url of visualUrls){
  assert.equal(url.origin,origin);
  assert.match(url.pathname,/^\/api\/assets\/themes\//);
  assert.equal((await request(url.pathname,{}, {method:'OPTIONS'})).status,204);
 }
 const proof='/api/assets/diagnostics/delivery-proof.1faba9b401a6320c7a8dd1664ad3395ae46b0459ff5c5c01149e22200c6ebbe0.webp';
 const result=await request(proof);
 assert.equal(result.status,200);
 assert.equal(result.headers.get('Content-Type'),'image/webp');
 assert.equal(createHash('sha256').update(Buffer.from(await result.arrayBuffer())).digest('hex'),proof.split('.').at(-2));
});
