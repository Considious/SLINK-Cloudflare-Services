import { serveStickerAsset, stickerPublicPrefix } from '../sticker-assets.js';
import sourceCatalog from '../../themes/catalog.json' with { type: 'json' };
import pdaArtwork from './public-pda-artwork.json' with { type: 'json' };
import publicThemeAssets from './public-theme-assets.json' with { type: 'json' };

// This generated 64×64 WebP is a public delivery fixture with no product artwork.
const proofImage = 'UklGRtIAAABXRUJQVlA4TMUAAAAvP8APEBcgEEji2Z9hRoFAikMZaYFAktxK889/QPUHCLFtx21e0haC+BhCF33NRBDERxCy6NJ0/H43ABH9nwD9xRqH5cl7mG+76pRd2JI27yS9e29S9YoUyV+wZU7/2iU1MpPMlZZY9AQ0b0J4V0Zi0RPQvAlxNJ8M49oirnRj9YhFMxgREEcTYloB7cpwFn3RnSsDmjMBwglgeAu6d4XmTQgvGJl1yZj/kDL6BdUr0rv3Jm3eSZInSdUpu3fnbad6VPQXAQA=';
const proofHash = '1faba9b401a6320c7a8dd1664ad3395ae46b0459ff5c5c01149e22200c6ebbe0';
const proofKey = `assets/diagnostics/delivery-proof.${proofHash}.webp`;

const themeAliases = Object.fromEntries(Object.entries(publicThemeAssets)
  .map(([name, asset]) => ['/api/assets/themes/' + name, asset]));
const pdaAliases = Object.fromEntries(Object.entries(pdaArtwork).map(([name, asset]) => [
  '/api/assets/' + (name.startsWith('themes/') ? 'pda/' : '') + name, asset
]));
const artwork = { ...themeAliases, ...pdaAliases };
const publicOrigin = 'https://assets.sharedliveintelligencenetwork.app';
const sourceArt = 'https://raw.githubusercontent.com/Considious/SLINK-Cloudflare-Services/main/themes/assets/';
function catalogArtwork(value) {
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([name, asset]) => [name, catalogArtwork(asset)]));
  }
  if (typeof value !== 'string' || !value.startsWith(sourceArt)) return value;
  const alias = '/api/assets/themes/' + value.slice(sourceArt.length).replace(/\.svg$/i, '.png');
  if (!Object.hasOwn(themeAliases, alias)) throw new Error('Unregistered catalog artwork: ' + alias);
  return publicOrigin + alias;
}
const catalog = { ...sourceCatalog, themes:sourceCatalog.themes.map(theme =>
  theme.assets ? { ...theme, assets:catalogArtwork(theme.assets) } : theme
) };
const immutableUrl = (alias, asset) => '/api/assets/files/' + asset.sha256 + '/' + alias.split('/').at(-1);
const assets = new Map([
  ['/api/' + proofKey, { key: proofKey, type: 'image/webp', size: 218, sha256: proofHash, bundled: proofImage }],
  ...Object.entries(artwork),
  ...Object.entries(artwork).map(([alias, asset]) => [immutableUrl(alias, asset), asset])
]);
const packs = new Map([
  ['halloween-2026', 'halloween-2026-'],
  ['slink-candy-cartel', 'candy-cartel-'],
  ['slink-naughty-list', 'christmas2026-'],
  ['gothic-valentines', 'gothic-valentines-']
]);
function packManifest(id) {
  const prefix = packs.get(id);
  if (!prefix) return null;
  const files = Object.entries(artwork)
    .filter(([alias]) => alias.includes('/themes/') && alias.split('/').at(-1).startsWith(prefix) &&
      (id !== 'slink-candy-cartel' || alias.startsWith('/api/assets/pda/')))
    .map(([alias, asset]) => ({ alias, path:immutableUrl(alias, asset), sha256:asset.sha256, size:asset.size, type:asset.type }));
  return { schema:1, id, files };
}

function failure(message, status, headers) {
  headers.set('Cache-Control', 'no-store');
  return new Response(message, { status, headers });
}

function matchesETag(value, tag) {
  return value?.split(',').some(part => {
    const candidate = part.trim();
    return candidate === '*' || candidate === tag || candidate === `W/${tag}`;
  });
}

async function readAsset(asset, bucket) {
  if (!bucket) {
    if (asset.bundled) return Uint8Array.from(atob(asset.bundled), character => character.charCodeAt(0));
    throw new Error('Artwork storage is unavailable.');
  }
  const object = await bucket.get(asset.key);
  if (!object) throw new Error('Asset is missing from the configured bucket.');
  if (object.size !== asset.size) {
    await object.body?.cancel();
    throw new Error('Asset size does not match its registry entry.');
  }
  const bytes = await object.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (bytes.byteLength !== asset.size || hex !== asset.sha256) throw new Error('Asset checksum does not match its registry entry.');
  return new Uint8Array(bytes);
}

export async function servePublicAsset(request, url, proofBucket, themeBucket) {
  if (url.pathname.startsWith(stickerPublicPrefix)) return serveStickerAsset(request, url, themeBucket);
  const headers = new Headers({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'ETag',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'If-None-Match',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'X-Content-Type-Options': 'nosniff'
  });
  const isHead = request.method === 'HEAD';
  const asset = assets.get(url.pathname);
  const packId = /^\/api\/assets\/theme-packs\/([a-z0-9-]+)\.json$/.exec(url.pathname)?.[1];
  const metadata = packId ? packManifest(packId) :
    url.pathname === '/api/assets/theme-catalog.json' ? { catalog, source:'assets-worker' } : null;
  // Keep the original URL for installed clients. Version 2 bypasses cached empty responses.
  const encode = Boolean(asset && url.pathname.startsWith('/api/assets/files/') &&
    (url.search === '?encoding=base64' || url.search === '?encoding=base64&v=2'));
  if ((!asset && !metadata) || url.search && !encode) return failure(isHead ? null : 'Unknown SLINK asset.', 404, headers);
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'GET' && !isHead) {
    headers.set('Allow', 'GET, HEAD, OPTIONS');
    return failure('Use GET or HEAD to retrieve an asset.', 405, headers);
  }

  if (metadata) {
    headers.set('Cache-Control', 'public, max-age=300');
    headers.set('Content-Type', 'application/json; charset=utf-8');
    return new Response(isHead ? null : JSON.stringify(metadata), { headers });
  }
  let bytes;
  try {
    bytes = await readAsset(asset, asset.bundled ? proofBucket : themeBucket);
  } catch (error) {
    console.error('SLINK public asset unavailable:', asset.key, error.message);
    return failure(isHead ? null : 'SLINK artwork is temporarily unavailable. Try again later.', 503, headers);
  }

  const tag = `"${asset.sha256}"`;
  headers.set('Cache-Control', asset.bundled || url.pathname.startsWith('/api/assets/files/')
    ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
  headers.set('ETag', tag);
  headers.set('Content-Type', asset.type);
  headers.set('Content-Length', String(asset.size));

  if(encode){
    headers.set('Content-Type','application/json; charset=utf-8');
    headers.delete('Content-Length');
    headers.delete('ETag');
    let image;
    if(!isHead){
      const chunks=[];
      for(let offset=0;offset<bytes.length;offset+=24576){
        chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset,offset+24576))));
      }
      image=JSON.stringify({image:chunks.join(''),type:asset.type});
    }
    return new Response(isHead?null:image,{headers});
  }
  if (matchesETag(request.headers.get('If-None-Match'), tag)) {
    headers.delete('Content-Length');
    return new Response(null, { status: 304, headers });
  }
  return new Response(isHead ? null : bytes, { headers });
}
