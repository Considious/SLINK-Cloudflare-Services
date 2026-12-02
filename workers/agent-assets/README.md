# SLINK agent artwork upload API

## Standalone userscripts

The assets Worker serves the Torn Profile Link Formatter at
https://assets.sharedliveintelligencenetwork.app/userscripts/Torn-Profile-Link-Formatter.user.js.
The hosted file lives in `public/userscripts/` and uses that URL for installation
and updates. The first hosted release, 1.6.30, uses the script body from
`Considious/Torn-Scripts-Public` commit `c7f248f8bc88affaa6374e1c23123fc720672c64`.
For later releases, update this file and increment its userscript version.
Push to `SLINK-Cloudflare-Services/main` and Cloudflare Builds automatically
deploys the assets Worker and its static files.

## PDA release publishing

The asset Worker continues to build from this repository. Its PDA receiver
accepts signed push events from `Considious/Torn-Scripts` for changes under
`SLINK-PDA/`. The `cloudflare-migration` branch publishes to preview, and
`main` publishes to stable when that branch contains the distribution build.

1. Set the asset Worker's Cloudflare Builds command to `npm run build` and
   keep its repository and deploy command. Create a Deploy Hook for its
   production branch. Save the hook URL as the Worker runtime secret
   `PDA_DEPLOY_HOOK_URL`.
2. Set `PDA_BUILD_TOKEN` to one private random token in both the Worker
   runtime secrets and the Cloudflare Builds secrets. A build reads pending
   jobs once per invocation and fetches each exact commit. Configure
   `PDA_GITHUB_READ_TOKEN` in both environments before making Torn-Scripts
   private. It only needs access to that repository with Contents read.
3. Set a private `PDA_GITHUB_WEBHOOK_SECRET` on the Worker. Under
   Torn-Scripts repository settings, add a webhook for push events with
   content type `application/json` and the same secret.
   Use this payload URL:

   ```text
   https://slink-agent-assets.richard-johnson554.workers.dev/v1/pda-build/github
   ```

4. Push a change under `SLINK-PDA/` after setup. Check GitHub Recent
   Deliveries for the exact queued commit, then check the asset Worker build
   logs for its release ID. If Cloudflare rejects a build trigger, redeliver
   the failed webhook after checking its Response body. Share only the
   `hookStatus` and `hookFailure` fields when troubleshooting. If the build
   starts and later fails, retry it from the Builds history. An interrupted
   or stale publication leaves the active release selected.

Stable installation and updates use `/pda/dashboard.user.js`. Preview uses
`/pda/preview/dashboard.user.js`. Each launcher checks the manifest in its
own channel. Releases are stored in the existing private graphics bucket.
Runtime bundles are immutable and served only after every file is verified.
Check the preview on Android and iOS before directing users to stable.

This Worker has one R2 binding, to the private `slink-graphics-assets` bucket.
The API only accepts WebP, PNG and JPEG uploads of up to 4 MiB. It checks
the file signature and verifies the SHA-256 in the object key before writing.
Uploads are create-only. Repeating an upload safely returns the existing upload
result when the stored metadata matches.

## One-time setup

1. Confirm the `slink-graphics-assets` bucket exists and its public access is disabled.
2. Connect a Worker named `slink-agent-assets` to this repository with the project root
   `workers/agent-assets`, build command `npm run build`, and deploy command
   `npx wrangler deploy`. The checked-in configuration supplies the R2 binding.
3. For optional password-based uploads, generate a random 32-byte token as 64 lowercase hex characters in your
   credential store. Save the SHA-256 of that exact token string as the Worker
   secret `ASSET_UPLOAD_TOKEN_SHA256`. Keep the original token in the credential
   store used by the authorized upload client.
4. For password-based uploads, supply the client environment variables `SLINK_ASSET_UPLOAD_URL` (the
   Worker HTTPS origin) and `SLINK_ASSET_UPLOAD_TOKEN` from that credential store.
   Rotate the token by replacing its hash in the Worker secret and updating
   the client credential. Never put the original token in Git or chat.

## Upload artwork

```text
npm run upload -- <path-to-image> assets/companions/jack-o-slink/animations
```

Omit the namespace to upload a versioned legacy asset to the bucket root.
The client computes the hash and prints the resulting key and byte count.
Names should be lowercase and dash-separated.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/v1/health` | Confirms the token and configured binding |
| PUT | `/v1/assets/<object-key>` | Uploads a raw image and returns its SHA-256 and key |

Send `Authorization: Bearer <token>` and the matching image MIME type.
Object keys end in `name.<sha256>.<extension>`. The supported namespaces are
`assets/themes/<pack>` and `assets/companions/<pack>`, with an optional
`animations`, `effects`, or `artwork` subfolder.
HTTP 201 means created, HTTP 200 means already present, and HTTP 409 means the
existing object's metadata does not match. The uploader never replaces that object.

This credential allows uploads only. Production asset delivery and entitlement
checks stay on the serving Worker. Torn API research uses a separate approval
and credential flow (see below).

## Browser Extension repository sync

The `sync-r2-artwork.yml` workflow in `Considious/SLINK-Browser-Extension`
can upload with a short-lived GitHub Actions identity. The Worker verifies
GitHub's signature and checks the audience, repository ID, workflow path,
branch and event. This workflow needs no upload password or Cloudflare token.

Place image files under `r2-assets/` in the Browser Extension repository and
push to `main`. The workflow adds the SHA-256 to each filename if needed and
uses the path beneath `r2-assets/` as the R2 object key. Existing objects are
retained if a file is removed from Git.


## Private Torn research API

Research routes are separate from artwork uploads; neither a GitHub Actions
identity nor an artwork upload password grants research access. Do not expose
the research token to extension users, distribute it in scripts, or commit it.

Set these **Cloudflare Worker secrets** on the existing slink-agent-assets Worker:

| Secret | Value |
| --- | --- |
| RESEARCH_TOKEN_SHA256 | SHA-256 of a separate randomly generated 64-character lowercase hex token; retain the original token privately |
| TORN_API_KEY | Dedicated Torn API key, with only the selections required for your work |
| KAL_API_KEY | Torn public API key registered with KAL, with required consent accepted |
| FFSCOUTER_API_KEY | Torn API key separately registered with FFScouter and approved under its data policy |

Use Authorization: Bearer <original research token> on requests below. Set
secrets through Cloudflare or npx wrangler secret put SECRET_NAME from this
directory. Do not pass the key through a Worker query string. A Torn v1 or
FFScouter upstream call may require the provider key in the outbound query;
do not enable full upstream URL logging. Torn v2 and KAL use ApiKey headers.
All research routes are read-only, fixed-origin, and no-store.

| GET route | Purpose |
| --- | --- |
| /v1/research/health | Shows which provider keys are configured, never their values |
| /v1/research/torn/v2/faction/46978/members?striptags=true | Official Torn v2 call; replace the path and query for other supported selections |
| /v1/research/torn/user/3853023?selections=basic | Official Torn v1 example |
| /v1/research/kal/user/3853023/loadout | KAL latest observed equipment |
| /v1/research/kal/faction/46978/loadouts | KAL stored faction roster and loadouts |
| /v1/research/ffscouter/stats?ids=3853023,2032147 | FFScouter estimates for up to 100 unique IDs |
| /v1/research/faction/46978 | Combined JSON, with current Torn member IDs and per-provider coverage |
| /v1/research/faction/46978/export.xlsx | Excel workbook, with rarity fills, stat and loadout timestamps, equipment detail and artwork URLs |

The roster sheet keeps player ID, numeric estimated stats, stats updated and loadout observed dates, Torn Stats spy total/date, six ranked-war member scores, historical loadout note, and equipped items. Missing stat estimates are blank. Dates use UTC calendar days and real Excel date cells displayed as month day, year (no time). The detailed equipment tab is retained; the artwork tab is removed.

The faction ID above is an example, not a default. The export uses Torn as
the roster source and joins by numeric player ID. KAL's faction snapshot
can lag Torn's roster; the Worker attempts up to 20 individual lookups for missing members (four at a time), stopping further batches on rate-limit errors. Any remaining unverified rows are explicitly marked and can be checked using the single-player KAL route. Partial provider failures
do not erase valid roster rows; check coverage columns and Read me warnings.
FFScouter estimates are not exact stats and fair fight depends on the key owner.

Example (shell; SLINK_RESEARCH_TOKEN must already be set locally):

```sh
curl --fail-with-body -H "Authorization: Bearer ${SLINK_RESEARCH_TOKEN}" \
  "https://YOUR-WORKER/v1/research/faction/46978/export.xlsx" \
  --output faction-46978.xlsx
```

The legacy images query option remains accepted but is ignored; no artwork tab is generated.

Run npm test before merging. The Worker does not create any new R2 bucket,
database or scheduled task. The research Workflow below is on demand; use provider quotas
and avoid concurrent export loops. The token is for a single trusted operator,
not an entitlement mechanism for a public service. A global distributed rate
limiter is not included; keep request volume within your provider limits.

Provider docs: https://www.torn.com/swagger.php, https://kalends.dev/api-docs,
https://ffscouter.com/.

## Cloudflare-authenticated research Workflow

The same Worker also exports SlinkAgentResearch, registered as
slink-agent-research. No new Worker, bucket, API key, or schedule.
Cloudflare's authenticated instance creation API is the access control;
RESEARCH_TOKEN_SHA256 is still required for direct HTTP requests only.
Do not grant public access to the Workflow binding.

Start via POST /accounts/{account_id}/workflows/slink-agent-research/instances
(Workers Scripts Write). The params property is a JSON-encoded string.
Retrieve via GET /accounts/{account_id}/workflows/slink-agent-research/instances/{instance_id}
(Workers Scripts Read); check status and the research-result step or output.
The full step output endpoint can be used if the instance summary truncates it.
Use short instance retention where supported. No API credentials belong in parameters.

Accepted JSON parameter examples:

- {"operation":"health"}
- {"operation":"torn","path":"/v2/faction/16247/members","query":{"striptags":true}}
- {"operation":"kal","path":"/faction/16247/loadouts"}
- {"operation":"ffscouter","ids":[123,456]}
- {"operation":"faction","faction_id":16247}
- {"operation":"faction_export","faction_id":16247,"images":true}

Results contain ok, format, and data; errors contain ok:false, status where
available, and descriptive error details. Ordinary JSON is returned directly.
XLSX results contain filename, bytes, download_url, and expires_at. Click the
download_url to download the original workbook; it is a random bearer link
valid for one hour, not a public bucket URL. Anyone with the link can use it
until expiry; treat it as confidential and avoid logging full download URLs.
The original workbook is temporarily stored under research-exports/v1/ in
the existing private GRAPHICS_ASSETS bucket. Configure an R2 lifecycle rule
to expire only that prefix after one day; never apply this rule to artwork.
RESEARCH_DOWNLOAD_ORIGIN is the HTTPS origin of this Worker.
Large JSON (not XLSX) is gzip+base64 encoded; if compressed JSON exceeds the
700 KiB result budget, use smaller requests. Workflow results are retained
according to Cloudflare account/instance settings.
Provider errors are not automatically retried to avoid consuming API quotas.

### Export enrichment

The existing TORNSTATS_API_KEY secret enables the faction spy lookup. Spy totals and dates are distinct from FFScouter estimates. The export retrieves up to six completed ranked wars and member scores, newest first, with the war order in Read me. A missing score is shown as an em dash, not a fabricated zero. If the only observed weapon is a Pillow, the export checks the next older distinct KAL loadout (up to eight eligible members per export to stay within the free Worker request budget). Historical selections are labeled and retain their own date. Provider failures are documented on Read me rather than preventing an otherwise valid export.

## Public themes, stickers, and PDA artwork

The public artwork surface on `assets.sharedliveintelligencenetwork.app` uses
`/api/assets/theme-catalog.json`, `/api/assets/theme-packs/<theme>.json`,
and immutable `/api/assets/files/<sha256>/<filename>` URLs. The worker ships
the catalog from `themes/catalog.json`. Configure its Workers Build watch
paths to include that file and `workers/sticker-assets.js`. War builds need
only their War Worker inputs and no graphics bucket permissions. Remove
`themes/catalog.json` from the War build watch paths if it was configured
in the dashboard for the old publisher.

Public paths are restricted to registered artwork and the public sticker
namespace. The protected HD companion gateway retains its permissions.

Deploy in this order:

1. Verify supplemental files with
   `node publish-pda-artwork.mjs /path/to/Torn-Scripts/SLINK-PDA`. Then run it
   with `--publish` using the existing Wrangler account and graphics bucket.
   This uploads 24 registered objects. Existing seasonal artwork and stickers
   use their existing keys in the same bucket.
2. Deploy the assets worker and verify the catalog, four manifests and their
   immutable files, stickers, and companion previews.
3. Publish PDA, the browser extension, and Theme Lab with the new host. Verify
   the theme picker and sticker picker in the released clients. Verify PDA
   first enable, retry, offline reuse, and inactive artwork removal on current
   Android and iOS.
4. Deploy the War Worker cleanup after the client and site releases. Its old
   asset URLs are retired on that deployment.
