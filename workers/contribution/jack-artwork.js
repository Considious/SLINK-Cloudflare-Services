export const JACK_ARTWORK_PATH = '/api/graphics/companions/jack-o-slink/';
const halloweenScope = 'slink.theme.halloween';
const artwork = new Map(Object.entries({
  "jack-o-slink-idle.4ee8f4e8cfc57dc25a9f3dd84c8e530c932f5e8b05d4cb6befd77c781f49b7ec.webp": {
    "size": 174180,
    "sha256": "4ee8f4e8cfc57dc25a9f3dd84c8e530c932f5e8b05d4cb6befd77c781f49b7ec"
  },
  "jack-o-slink-slinky-move.0ea51ab3ce5e5a5d7f5115b2a238e5b3d33b4a14a182b8ab824666032eacb82e.webp": {
    "size": 178676,
    "sha256": "0ea51ab3ce5e5a5d7f5115b2a238e5b3d33b4a14a182b8ab824666032eacb82e"
  },
  "jack-o-slink-hey-over-here.68a67ed659680451a41363481bc8b33c815e2067905c441edc6610f5f4fdab19.webp": {
    "size": 195138,
    "sha256": "68a67ed659680451a41363481bc8b33c815e2067905c441edc6610f5f4fdab19"
  },
  "jack-o-slink-are-you-awake.8736cd17490b29c0c49491cc64069a27680f7ef23e85d9f079c260c03e770de0.webp": {
    "size": 281720,
    "sha256": "8736cd17490b29c0c49491cc64069a27680f7ef23e85d9f079c260c03e770de0"
  },
  "jack-o-slink-sleepy-slump.51af351998b02f872d23d3571bf753681b011a60b898236ef801016a6db615f1.webp": {
    "size": 210998,
    "sha256": "51af351998b02f872d23d3571bf753681b011a60b898236ef801016a6db615f1"
  },
  "jack-o-slink-startled-alert.0c1c40949a53284092b0c870c39c684a9f229f7ae57a4304051c4dafa80761ad.webp": {
    "size": 141402,
    "sha256": "0c1c40949a53284092b0c870c39c684a9f229f7ae57a4304051c4dafa80761ad"
  },
  "jack-o-slink-sneaky-peek.2d86e2102046cc3a69f6759c4b9e0c1711f60e4651bf302e607f1eb19f0fb08f.webp": {
    "size": 184058,
    "sha256": "2d86e2102046cc3a69f6759c4b9e0c1711f60e4651bf302e607f1eb19f0fb08f"
  },
  "jack-o-slink-scythe-mishap.e61aaf1b9567fb950ed9976e92ec983f3180d0ef720435c9f2e5c55cac9d0052.webp": {
    "size": 249882,
    "sha256": "e61aaf1b9567fb950ed9976e92ec983f3180d0ef720435c9f2e5c55cac9d0052"
  },
  "jack-o-slink-dizzy-jack.efaef4424efce6df6b51f6c90c35292e163df20b9618f4e9fe1b3600a400e0a7.webp": {
    "size": 175472,
    "sha256": "efaef4424efce6df6b51f6c90c35292e163df20b9618f4e9fe1b3600a400e0a7"
  },
  "jack-o-slink-victory-celebration.148615793c54fd15a2735320ae4ce29af3d9b6be51bb9449c6d9353d68f38e4b.webp": {
    "size": 197328,
    "sha256": "148615793c54fd15a2735320ae4ce29af3d9b6be51bb9449c6d9353d68f38e4b"
  },
  "jack-o-slink-glass-crack-vfx.6dc5c8c81779d583b570c510cec52475cea482f8842397fd739e81849f120cc3.webp": {
    "size": 50184,
    "sha256": "6dc5c8c81779d583b570c510cec52475cea482f8842397fd739e81849f120cc3"
  }
}));

export async function serveJackArtwork(request, url, env, { permissionSession, loadPermissions, hasScope, json }) {
  const key = url.pathname.slice(JACK_ARTWORK_PATH.length);
  const asset = artwork.get(key);
  const base64 = url.search === '?encoding=base64';
  if (!asset || (url.search && !base64)) return json({ ok:false, error:'This Jack O’ Slink artwork version is unavailable. Update SLINK and try again.' }, 404);
  if (request.method !== 'GET') return json({ ok:false, error:'Use GET to download Jack O’ Slink artwork.' }, 405);

  try {
    const session = await permissionSession(request, env);
    if (!session) return json({ ok:false, error:'Open SLINK Access and refresh permissions to load Jack’s HD artwork.' }, 401);
    const permissions = await loadPermissions(env, Number(session.user_id), Number(session.faction_id) || 0,
      Date.now(), String(session.faction_position || ''));
    if (!hasScope(permissions, halloweenScope) && !hasScope(permissions, 'admin.*')) {
      return json({ ok:false, error:'Jack’s HD artwork requires the Halloween theme entitlement.' }, 403);
    }
    if (!env.GRAPHICS_ASSETS) return json({ ok:false, error:'The private graphics bucket is not configured on the artwork service.' }, 503);
    const object = await env.GRAPHICS_ASSETS.get(key);
    if (!object) return json({ ok:false, error:'Jack’s HD image is missing from the graphics bucket.' }, 503);
    if (object.size !== asset.size || object.customMetadata?.sha256 !== asset.sha256) {
      await object.body.cancel();
      return json({ ok:false, error:'Jack’s stored HD image failed its size or checksum check.' }, 503);
    }
    if (base64) {
      const bytes = new Uint8Array(await object.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 8192) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      }
      const response = json({ ok:true, image:btoa(binary) }, 200);
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    }
    return new Response(object.body, {
      headers:{
        'Content-Type':'image/webp', 'Content-Length':String(asset.size),
        'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
        'ETag':`"${asset.sha256}"`
      }
    });
  } catch (error) {
    console.error('Jack artwork delivery failed', error?.name || 'Error');
    return json({ ok:false, error:'Could not check Jack’s entitlement or read the HD image. Try again later.' }, 503);
  }
}
