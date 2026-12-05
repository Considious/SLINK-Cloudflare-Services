# SLINK Worker ownership

Each Worker owns one service. Use the existing owner when adding functionality
and communicate between Workers through their service APIs or service bindings.

| Worker | Responsibility |
| --- | --- |
| Asset Worker (`slink-agent-assets`) | Owns all SLINK-managed product assets and their delivery, catalogs, upload paths, validation, and access to `slink-graphics-assets`. The public origin is `https://assets.sharedliveintelligencenetwork.app`. |
| Contribution (`slinkcontributionworker`) | Contributions and shared permission and entitlement decisions. |
| War (`slinkwarworker`) | Ranked war state, coordination, and war sessions. |
| Leveling (`slinkyleveling`) | Leveling data and feature APIs. |
| Mugging (`slinkmuggingworker`) | Mugging records and their API. |
| Faction Chat Central and faction nodes | Central chat registration and trust, with room state and chat delivery on the assigned faction node. |

The Asset Worker owns both public and paid artwork, theme definitions and
packs, seasonal media, stickers, GIFs, previews, companion animation sheets,
icons, fonts, and client distribution files. For protected assets, the Asset
Worker checks the caller's entitlement through the permissions service and
reads the private object from the existing R2 bucket. The permission service
returns an access decision. Keep asset bytes, the allowlist, and the graphics
binding with the Asset Worker. Use the branded origin in PDA, the browser
extension, and the website. Direct links to independently operated services
such as GIPHY follow those providers' contracts.

## Enforcement

Run `npm run check:asset-owner` from the repository root. The regular test
command and every checked-in Wrangler build configuration run the same check.
It rejects new asset routes, graphics bindings, common media files, and known
asset handler imports outside the owner directory. Keep the build check in
new Worker configurations too. Review generated deployments and any new asset
formats against this rule.

`scripts/legacy-worker-assets.json` pins the existing Contribution companion
delivery and War public artwork paths, including the shared sticker handler
used by War. The allowlist is limited to the checked-in code at the time of this
policy. Preserve the older endpoints during client rollout so installed clients
and previously shared links keep working. Retire their delivery code after the
branded route and updated clients are verified. Remove the corresponding
legacy entries during retirement. Any continued support for historical public
URLs should redirect to the branded URL instead of serving asset bytes from
another Worker.
