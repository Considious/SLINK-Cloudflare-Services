import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import artwork from './public-pda-artwork.json' with { type: 'json' };

const [pdaRoot, flag] = process.argv.slice(2);
if (!pdaRoot || flag && flag !== '--publish') {
  throw Error('Usage: node publish-pda-artwork.mjs <Torn-Scripts/SLINK-PDA path> [--publish]');
}

const files = await Promise.all(Object.entries(artwork).map(async ([alias, entry]) => {
  const local = join(pdaRoot, 'assets', alias);
  const bytes = await readFile(local);
  if (bytes.length !== entry.size || createHash('sha256').update(bytes).digest('hex') !== entry.sha256) {
    throw Error('Artwork does not match the published registry: ' + alias);
  }
  return { local, entry };
}));
if (flag === '--publish') {
  for (const { local, entry } of files) {
    execFileSync('wrangler', ['r2', 'object', 'put', 'slink-graphics-assets/' + entry.key,
      '--remote', '--file', local, '--content-type', entry.type], { stdio:'inherit' });
  }
}
console.log('Verified ' + files.length + ' PDA artwork objects.' + (flag ? ' All objects uploaded.' : ''));
