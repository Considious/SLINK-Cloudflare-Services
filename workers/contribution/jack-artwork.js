export const JACK_ARTWORK_PATH = '/api/graphics/companions/jack-o-slink/';
export const GOBFATHER_ARTWORK_PATH = '/api/graphics/companions/gobfather/';
export const SAINT_SLICK_ARTWORK_PATH = '/api/graphics/companions/saint-slick/';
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

const gobfatherArtwork = new Map(Object.entries({
  "hat-tip-idle.c49d8bfa75b8b7fee4aab6c379c04d5b1bcd29a517fd69c707e643a4fb7d4880.webp": {
    "sha256": "c49d8bfa75b8b7fee4aab6c379c04d5b1bcd29a517fd69c707e643a4fb7d4880",
    "size": 92864
  },
  "gobstopper-flip.2582ac6ec4105600e9fc55702ddf354fbfa7c39e164471ac921eee4f6c83f031.webp": {
    "sha256": "2582ac6ec4105600e9fc55702ddf354fbfa7c39e164471ac921eee4f6c83f031",
    "size": 81258
  },
  "cane-tap.aa543cfa7a1889b77de2657998f4f0dd0677e382ed356fc270ea7fe359eaab79.webp": {
    "sha256": "aa543cfa7a1889b77de2657998f4f0dd0677e382ed356fc270ea7fe359eaab79",
    "size": 69658
  },
  "chain-polish.3c31e3c679ca4b15287d58c04f21e178ebfbfd6a8a561efcf97c509cc9d2fcd0.webp": {
    "sha256": "3c31e3c679ca4b15287d58c04f21e178ebfbfd6a8a561efcf97c509cc9d2fcd0",
    "size": 74094
  },
  "desk-lean.756b468756c9ebdf282510edcf40cd31e8eea684f8450cf194a269db28ff3723.webp": {
    "sha256": "756b468756c9ebdf282510edcf40cd31e8eea684f8450cf194a269db28ff3723",
    "size": 51932
  },
  "swagger.9db2173fa49c06bb17a06d8cb5c7e2fdff5d3a2ae656cab338729a0d0c94ef6a.webp": {
    "sha256": "9db2173fa49c06bb17a06d8cb5c7e2fdff5d3a2ae656cab338729a0d0c94ef6a",
    "size": 74066
  },
  "side-entrance.cd59ceffcee5e736de9daf96f19c9ec00cacb4b23998744bfe0f4828914e0061.webp": {
    "sha256": "cd59ceffcee5e736de9daf96f19c9ec00cacb4b23998744bfe0f4828914e0061",
    "size": 64368
  },
  "side-peek.2abfda7cbd4dbd2436461d73eed897dd97fb123daa2e69591b37846d6ce64df5.webp": {
    "sha256": "2abfda7cbd4dbd2436461d73eed897dd97fb123daa2e69591b37846d6ce64df5",
    "size": 59130
  },
  "bottom-rise.157d87fd8b8aaaa7f2c54afcc7886c5cfdb59eb8a38224475df8f9c97ca32f72.webp": {
    "sha256": "157d87fd8b8aaaa7f2c54afcc7886c5cfdb59eb8a38224475df8f9c97ca32f72",
    "size": 53588
  },
  "finger-wag.dd17fb4dcb818a8529afcf6559d61a5600f6de8e1c62c86cf98a6e803a14318c.webp": {
    "sha256": "dd17fb4dcb818a8529afcf6559d61a5600f6de8e1c62c86cf98a6e803a14318c",
    "size": 81926
  },
  "point-and-advise.6a8b0af345d2baf80d118fac85a4afc1fbb73b76c81daa3b1b2d6708f1579dcd.webp": {
    "sha256": "6a8b0af345d2baf80d118fac85a4afc1fbb73b76c81daa3b1b2d6708f1579dcd",
    "size": 70810
  },
  "family-meeting.36adbb0cff20321df2b4e682a1f2e1bc91d588cca724a16c9f1400e2ed708f4d.webp": {
    "sha256": "36adbb0cff20321df2b4e682a1f2e1bc91d588cca724a16c9f1400e2ed708f4d",
    "size": 69036
  },
  "candy-bribe.36ec190e6019f6a68f34f26c2abf855b7164ac797508f484b2d7f1e460bd8af1.webp": {
    "sha256": "36ec190e6019f6a68f34f26c2abf855b7164ac797508f484b2d7f1e460bd8af1",
    "size": 69664
  },
  "chocolate-slam.8e292e0f9e4ae319b3d48f255774acb5e023b031ab39b34b5f4a4ed7fab0384b.webp": {
    "sha256": "8e292e0f9e4ae319b3d48f255774acb5e023b031ab39b34b5f4a4ed7fab0384b",
    "size": 72630
  },
  "candy-celebration.02307f372d5a61631013e4583f4bb25fd51c9692af62fbf4373fc023bb12ecbb.webp": {
    "sha256": "02307f372d5a61631013e4583f4bb25fd51c9692af62fbf4373fc023bb12ecbb",
    "size": 63666
  },
  "the-offer.5d9fea38c8353f26a5da021b64b9822d729397408b86a26f16f9ee26cec8b16f.webp": {
    "sha256": "5d9fea38c8353f26a5da021b64b9822d729397408b86a26f16f9ee26cec8b16f",
    "size": 71772
  },
  "ledger.577f8d0b1270a43e4e931275e01165826e704c7d6fe54122ee642076b3dd9e7b.webp": {
    "sha256": "577f8d0b1270a43e4e931275e01165826e704c7d6fe54122ee642076b3dd9e7b",
    "size": 59170
  },
  "pocket-watch.71360cfc10f0dea598b77faa4517feccf380fe34b441a57e9d9cd36def14f88b.webp": {
    "sha256": "71360cfc10f0dea598b77faa4517feccf380fe34b441a57e9d9cd36def14f88b",
    "size": 57058
  },
  "nobody-ignores.e22d37397624d9a417a65798e3e3dd66fa4c03a8840963662e1472708a8178c7.webp": {
    "sha256": "e22d37397624d9a417a65798e3e3dd66fa4c03a8840963662e1472708a8178c7",
    "size": 115122
  },
  "hospital.2d82bbe4c2d343e79c8f90859438ab41812867bef917ea024d35db27c7d8a69f.webp": {
    "sha256": "2d82bbe4c2d343e79c8f90859438ab41812867bef917ea024d35db27c7d8a69f",
    "size": 83580
  },
  "unread-messages.695c5a9cb146baf18180a21cd02c6b1839ebb152e068730bdafeec132cbf641a.webp": {
    "sha256": "695c5a9cb146baf18180a21cd02c6b1839ebb152e068730bdafeec132cbf641a",
    "size": 80454
  },
  "abroad.5b5ec32324384dba5b629d5bb22a0e988c9117b4eefe29e1e13fd06258789b01.webp": {
    "sha256": "5b5ec32324384dba5b629d5bb22a0e988c9117b4eefe29e1e13fd06258789b01",
    "size": 56442
  },
  "excess-cash.a7d420979271b442d9b9d38c784593df3dd75cec80f3716a7c828fab0116e41d.webp": {
    "sha256": "a7d420979271b442d9b9d38c784593df3dd75cec80f3716a7c828fab0116e41d",
    "size": 73424
  },
  "full-energy.732833d8b2bb9c5d8d42e713af6671aa55a61e01491cdefcd05c3de9040fe49e.webp": {
    "sha256": "732833d8b2bb9c5d8d42e713af6671aa55a61e01491cdefcd05c3de9040fe49e",
    "size": 68146
  },
  "war-victory.1615ea7ca1cdc122cb55fb63f28645b17f3ca0ca4f7b0f8a1bd9202e6467be86.webp": {
    "sha256": "1615ea7ca1cdc122cb55fb63f28645b17f3ca0ca4f7b0f8a1bd9202e6467be86",
    "size": 69330
  },
  "candy-particles.0615ec2cca09deac6770847e6d895b95443834173d0bc1a17d7ccc9254318e63.webp": {
    "sha256": "0615ec2cca09deac6770847e6d895b95443834173d0bc1a17d7ccc9254318e63",
    "size": 31610
  },
  "confetti.88652c29104a0340932d57562075620a334d909c643b7bcb3cda663b31df9d18.webp": {
    "sha256": "88652c29104a0340932d57562075620a334d909c643b7bcb3cda663b31df9d18",
    "size": 31516
  },
  "impacts.41c6da0189a995cb3c61e5e8702609a3ea04cf073e2137af612b1455801463b3.webp": {
    "sha256": "41c6da0189a995cb3c61e5e8702609a3ea04cf073e2137af612b1455801463b3",
    "size": 68846
  },
  "muzzle-flashes.fbae4760976d09aef744864da766cb77e14bfee51a36afc7f86aa72c82e8ffe0.webp": {
    "sha256": "fbae4760976d09aef744864da766cb77e14bfee51a36afc7f86aa72c82e8ffe0",
    "size": 37166
  },
  "screen-cracks.227bcfe067d52c3c82545b1a74622f603da788131af349d8e8b9ce59ebac2e08.webp": {
    "sha256": "227bcfe067d52c3c82545b1a74622f603da788131af349d8e8b9ce59ebac2e08",
    "size": 94732
  }
}));

const saintSlickArtwork = new Map(Object.entries({
  "among-your-people.a9977303500155eeaeec0d49b370c7a12aeb563f39d079d6df49ddfee47073f2.webp": {
    "sha256": "a9977303500155eeaeec0d49b370c7a12aeb563f39d079d6df49ddfee47073f2",
    "size": 228950
  },
  "christmas-town-expedition.7a5f4920cd5fbdf2c744305834b5dcf3b2c5e3e5e9536e73ff3b2f0d28592ba9.webp": {
    "sha256": "7a5f4920cd5fbdf2c744305834b5dcf3b2c5e3e5e9536e73ff3b2f0d28592ba9",
    "size": 359812
  },
  "grumpy-idle.cad976408faaeb743b04562db275a24981b79c0b5e201061a8c640f859e3c5ef.webp": {
    "sha256": "cad976408faaeb743b04562db275a24981b79c0b5e201061a8c640f859e3c5ef",
    "size": 211916
  },
  "naughty-list.ce2612d4bd9560bdac974177237a0515b859eb47c9f3d2f0fadb44bdd4ecfd91.webp": {
    "sha256": "ce2612d4bd9560bdac974177237a0515b859eb47c9f3d2f0fadb44bdd4ecfd91",
    "size": 257676
  },
  "not-for-you.f4cef2495c06d0253ddb9dcbfa253f098bf9d13f7643901baa1943700640abe7.webp": {
    "sha256": "f4cef2495c06d0253ddb9dcbfa253f098bf9d13f7643901baa1943700640abe7",
    "size": 228264
  },
  "race-crash.6946629cf927cdff37c1c7c91bdad0f87e2693b0287449468aa19f3eab4c5256.webp": {
    "sha256": "6946629cf927cdff37c1c7c91bdad0f87e2693b0287449468aa19f3eab4c5256",
    "size": 269228
  },
  "race-drive.5547a3748bd596ad9d237825c23e36a5c001ca390cc04b057524bbde10623c9c.webp": {
    "sha256": "5547a3748bd596ad9d237825c23e36a5c001ca390cc04b057524bbde10623c9c",
    "size": 270282
  }
}));

export async function serveJackArtwork(request, url, env, { permissionSession, loadPermissions, hasScope, json }) {
  const pack = url.pathname.startsWith(SAINT_SLICK_ARTWORK_PATH)
    ? { path:SAINT_SLICK_ARTWORK_PATH, name:'Saint Slick', theme:'Christmas 2026', scope:'slink.theme.christmas2026',
        prefix:'assets/companions/saint-slick/', assets:saintSlickArtwork }
    : url.pathname.startsWith(GOBFATHER_ARTWORK_PATH)
      ? { path:GOBFATHER_ARTWORK_PATH, name:'The GobFather', theme:'Candy Cartel', scope:'slink.theme.candy-cartel',
          prefix:'assets/companions/gobfather/', assets:gobfatherArtwork }
      : { path:JACK_ARTWORK_PATH, name:'Jack O’ Slink', theme:'Halloween', scope:halloweenScope, prefix:'', assets:artwork };
  const key = url.pathname.slice(pack.path.length);
  const objectKey = pack.prefix + key;
  const asset = pack.assets.get(key);
  const base64 = url.search === '?encoding=base64';
  if (!asset || (url.search && !base64)) return json({ ok:false, error:pack.name + ' artwork version is unavailable. Update SLINK and try again.' }, 404);
  if (request.method !== 'GET') return json({ ok:false, error:'Use GET to download companion artwork.' }, 405);

  try {
    const session = await permissionSession(request, env);
    if (!session) return json({ ok:false, error:'Open SLINK Access and refresh permissions to load companion artwork.' }, 401);
    const permissions = await loadPermissions(env, Number(session.user_id), Number(session.faction_id) || 0,
      Date.now(), String(session.faction_position || ''));
    if (!hasScope(permissions, pack.scope) && !hasScope(permissions, 'admin.*')) {
      return json({ ok:false, error:pack.name + ' artwork requires the ' + pack.theme + ' theme entitlement.' }, 403);
    }
    if (!env.GRAPHICS_ASSETS) return json({ ok:false, error:'The private graphics bucket is not configured on the artwork service.' }, 503);
    const object = await env.GRAPHICS_ASSETS.get(objectKey);
    if (!object) return json({ ok:false, error:'The companion image is missing from the graphics bucket.' }, 503);
    if (object.size !== asset.size || object.customMetadata?.sha256 !== asset.sha256) {
      await object.body.cancel();
      return json({ ok:false, error:'The stored companion image failed its size or checksum check.' }, 503);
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
    return json({ ok:false, error:'Could not check the companion entitlement or read the HD image. Try again later.' }, 503);
  }
}
