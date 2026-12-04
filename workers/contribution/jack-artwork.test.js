import assert from 'node:assert/strict';
import test from 'node:test';
import { GOBFATHER_ARTWORK_PATH, JACK_ARTWORK_PATH, serveJackArtwork } from './jack-artwork.js';

const key = 'jack-o-slink-idle.4ee8f4e8cfc57dc25a9f3dd84c8e530c932f5e8b05d4cb6befd77c781f49b7ec.webp';
const hash = '4ee8f4e8cfc57dc25a9f3dd84c8e530c932f5e8b05d4cb6befd77c781f49b7ec';
const size = 174180;
const url = new URL('https://artwork.example' + JACK_ARTWORK_PATH + key);

function route({ session = { user_id:7 }, scopes = ['slink.theme.halloween'], object, incoming = url } = {}) {
  let reads = 0;
  const env = { GRAPHICS_ASSETS:{ async get(requested) {
    reads++;
    assert.equal(requested,key);
    return object;
  } } };
  const pending = serveJackArtwork(new Request(incoming), incoming, env, {
    permissionSession:async()=>session,
    loadPermissions:async(_env,id)=>{assert.equal(id,7);return {scopes};},
    hasScope:(permissions,scope)=>permissions.scopes.includes(scope),
    json:(data,status)=>Response.json(data,{status})
  });
  return {pending, reads:()=>reads};
}

test('Jack requires a session and a current entitlement before R2 is read', async ()=>{
  for (const [options,status] of [[{session:null},401],[{scopes:[]},403],[{incoming:new URL(url+'?bypass=1')},404]]) {
    const request = route(options);
    assert.equal((await request.pending).status,status);
    assert.equal(request.reads(),0);
  }
});

test('Jack serves verified R2 objects with private caching headers', async ()=>{
  const request = route({object:{size,customMetadata:{sha256:hash},body:new Response(new Uint8Array(size)).body}});
  const response = await request.pending;
  assert.equal(response.status,200);
  assert.match(response.headers.get('Cache-Control'),/private, no-store/);
  assert.equal(response.headers.get('Content-Type'),'image/webp');
  assert.equal((await response.arrayBuffer()).byteLength,size);
});

test('Jack distinguishes absent and incorrectly versioned objects', async ()=>{
  const missing = await route().pending;
  assert.equal(missing.status,503);
  assert.match((await missing.json()).error,/missing/);
  const bad = await route({object:{size,customMetadata:{sha256:'old'},body:new Response('bad').body}}).pending;
  assert.equal(bad.status,503);
  assert.match((await bad.json()).error,/checksum/);
});

test('PDA can read the same private artwork as text through its mobile bridge', async ()=>{
  const incoming = new URL(url+'?encoding=base64');
  const forbidden = route({incoming,scopes:[]});
  assert.equal((await forbidden.pending).status,403);
  assert.equal(forbidden.reads(),0);
  const bytes = new Uint8Array(size).fill(231);
  const {pending} = route({incoming,object:{size,customMetadata:{sha256:hash},arrayBuffer:async()=>bytes.buffer}});
  const response = await pending;
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(Buffer.from((await response.json()).image,'base64'),Buffer.from(bytes));
});

test('GobFather sprites require Candy Cartel or admin and use the private pack namespace', async ()=>{
  const key="assets/companions/gobfather/hat-tip-idle.c49d8bfa75b8b7fee4aab6c379c04d5b1bcd29a517fd69c707e643a4fb7d4880.webp", hash="c49d8bfa75b8b7fee4aab6c379c04d5b1bcd29a517fd69c707e643a4fb7d4880", size=92864;
  const url=new URL('https://artwork.example'+GOBFATHER_ARTWORK_PATH+key.split('/').at(-1)+'?encoding=base64');
  let reads=0;
  const env={GRAPHICS_ASSETS:{async get(requested){
    reads++;assert.equal(requested,key);
    return {size,customMetadata:{sha256:hash},arrayBuffer:async()=>new Uint8Array(size).buffer};
  }}};
  const serve=scope=>serveJackArtwork(new Request(url),url,env,{
    permissionSession:async()=>({user_id:7}),loadPermissions:async()=>({scope}),
    hasScope:(permissions,value)=>permissions.scope===value,json:(data,status)=>Response.json(data,{status})
  });
  assert.equal((await serve('slink.theme.halloween')).status,403);
  assert.equal(reads,0);
  for(const scope of ['slink.theme.candy-cartel','admin.*']){
    const result=await serve(scope);
    assert.equal(result.status,200);
    assert.equal(result.headers.get('Cache-Control'),'private, no-store');
    assert.equal(Buffer.from((await result.json()).image,'base64').length,size);
  }
});

for(const [name,hash,size] of [
  ['grumpy-idle','cad976408faaeb743b04562db275a24981b79c0b5e201061a8c640f859e3c5ef',211916],
  ['christmas-town-expedition','7a5f4920cd5fbdf2c744305834b5dcf3b2c5e3e5e9536e73ff3b2f0d28592ba9',359812]
]){
  test('Saint Slick '+name+' uses the Christmas entitlement and private art namespace', async ()=>{
    const filename=name+'.'+hash+'.webp';
    let reads=0;
    const env={GRAPHICS_ASSETS:{async get(key){
      assert.equal(key,'assets/companions/saint-slick/'+filename);
      reads++;
      return {size,customMetadata:{sha256:hash},body:new Response(new Uint8Array(size)).body,
        arrayBuffer:async()=>new Uint8Array(size).buffer};
    }}};
    const serve=(scope,path)=> {
      const incoming=new URL('https://artwork.example/api/graphics/companions/saint-slick/'+path);
      return serveJackArtwork(new Request(incoming),incoming,env,{
        permissionSession:async()=>scope?{user_id:7}:null,loadPermissions:async()=>({scope}),
        hasScope:(permissions,value)=>permissions.scope===value,json:(data,status)=>Response.json(data,{status})
      });
    };
    assert.equal((await serve(null,filename)).status,401);
    assert.equal((await serve('slink.theme.halloween',filename)).status,403);
    assert.equal((await serve('slink.theme.christmas2026','missing.webp')).status,404);
    assert.equal(reads,0);
    const image=await serve('slink.theme.christmas2026',filename);
    assert.equal(image.headers.get('ETag'),'"'+hash+'"');
    assert.equal((await image.arrayBuffer()).byteLength,size);
    const mobile=await serve('admin.*',filename+'?encoding=base64');
    assert.equal(Buffer.from((await mobile.json()).image,'base64').length,size);
    assert.equal(reads,2);
  });
}
