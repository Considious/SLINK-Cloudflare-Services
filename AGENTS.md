# SLINK Worker ownership

[Worker ownership policy](WORKER-OWNERSHIP.md) applies to all deployed SLINK
Workers, clients, configuration and release tooling. Read it before changing
a Worker, a product asset URL or a graphics publishing path.

All SLINK-managed artwork and product assets belong to
`slink-agent-assets` in `workers/agent-assets/`. Use
`https://assets.sharedliveintelligencenetwork.app` for hosted assets.
This includes private and public artwork, themes, companion sprites, stickers,
GIFs, previews, icons, fonts, asset catalogs and distribution files.

Run `npm run check:asset-owner` before pushing. Keep the check in every checked-in
Wrangler build configuration. The legacy baseline can only shrink as existing
routes retire. Keep access decisions in the permissions service and keep
private delivery, the asset registry, uploads and graphics R2 access in the
Asset Worker.
