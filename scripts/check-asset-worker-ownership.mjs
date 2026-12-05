import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const legacy = JSON.parse(readFileSync(new URL('./legacy-worker-assets.json', import.meta.url), 'utf8'));
const owner = 'workers/agent-assets/';
const checker = 'scripts/check-asset-worker-ownership.mjs';
const generatedDirectories = new Set(['node_modules', 'dist', 'coverage']);
const assetFile = /\.(?:avif|gif|ico|jpe?g|png|svg|webp|woff2?|ttf|otf|mp3|wav|mp4|webm)$/i;
const sourceFile = /\.(?:[cm]?[jt]sx?|jsonc?|toml|ya?ml|html|css|sql)$/i;

const assetMarkers = [
  /\b(?:GRAPHICS_ASSETS|THEME_CATALOG_ASSETS|GRAPHICS_BUCKET|ARTWORK_BUCKET|slink-graphics-assets)\b/i,
  /\/(?:api\/(?:assets|graphics|themes)|v1\/(?:assets|stickers)|assets\/(?:themes|stickers|companions|diagnostics))\b/i,
  /\b(?:image\/(?:avif|gif|jpeg|png|svg\+xml|webp)|font\/woff2?|audio\/(?:mpeg|wav)|video\/(?:mp4|webm))\b/i,
  /\b(?:servePublicAsset|serveStickerAsset|serveJackArtwork|(?:JACK|GOBFATHER|SAINT_SLICK)_ARTWORK_PATH)\b/,
  /(?:^|\/)\b(?:public-assets|sticker-assets|jack-artwork|publish-theme-catalog|theme-catalog-source)\.(?:m?js)\b/,
  /\b(?:theme-catalog\.json|theme-packs)\b/,
  /data:(?:image|audio|video|font)\//i,
  /"assets"\s*:\s*\{/,
  /["'](?:bucket_name|bucketName)["']\s*:\s*["'][^"']*(?:graphics|artwork|stickers|theme-assets)[^"']*["']/i,
];

const hash = text => createHash('sha256').update(text).digest('hex');
const violations = [];

function inspect(path) {
  if (assetFile.test(path)) {
    if (!path.startsWith(owner)) violations.push(path + ' ships a static asset outside the Asset Worker');
    return;
  }
  if (!sourceFile.test(path) || /(?:^|\/)(?:package-lock|pnpm-lock)\.(?:json|yaml)$/.test(path)) return;

  const source = readFileSync(join(repo, path), 'utf8').replaceAll('\r\n', '\n');
  if (/\/wrangler(?:\.[^/]+)?\.(?:jsonc?|toml)$/.test(path)) {
    // Require the actual custom build command, rather than an incidental mention in a comment or variable.
    const command = path.endsWith('.toml')
      ? source.match(/^\[build\][^[]*?^\s*command\s*=\s*'([^'\n]*)'/m)?.[1]
      : JSON.parse(source.match(/"build"\s*:\s*\{[^{}]*?"command"\s*:\s*("(?:[^"\\]|\\.)*")/)?.[1] ?? 'null');
    const required = 'node "$(git rev-parse --show-toplevel)/' + checker + '"';
    if (!command || (command !== required && !command.startsWith(required + ' && '))) {
      violations.push(path + ' must run the asset ownership check first in its Wrangler build command');
    }
  }

  if (path.startsWith(owner) || /\.test\.[cm]?[jt]sx?$/.test(path) || path.includes('/test/')) return;
  if (legacy.files[path]) {
    if (hash(source) !== legacy.files[path]) violations.push(path + ' changes a frozen legacy asset implementation. Move the asset handling to the Asset Worker.');
    return;
  }

  const allowance = { ...legacy.lines[path] };
  source.split('\n').forEach((line, index) => {
    if (!assetMarkers.some(marker => marker.test(line))) return;
    const fingerprint = hash(line.trim());
    if (allowance[fingerprint] > 0) {
      allowance[fingerprint]--;
    } else {
      violations.push(`${path}:${index + 1} contains an asset route, handler or graphics binding outside the Asset Worker`);
    }
  });
}

function scan(directory) {
  for (const entry of readdirSync(join(repo, directory), { withFileTypes:true })) {
    if (entry.name.startsWith('.') || generatedDirectories.has(entry.name)) continue;
    const path = directory + '/' + entry.name;
    if (entry.isDirectory()) scan(path);
    else if (entry.isFile()) inspect(path);
    else if (entry.isSymbolicLink()) violations.push(path + ' links outside the Worker source scan');
  }
}

scan('workers');
if (violations.length) {
  console.error('Asset Worker ownership check failed. See AGENTS.md.\n' + violations.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Asset Worker ownership check passed.');
}
