import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const publicOrigin = 'https://assets.sharedliveintelligencenetwork.app';
const control = 'https://slink-agent-assets.richard-johnson554.workers.dev/v1/pda-build';
const repository = 'https://github.com/Considious/Torn-Scripts.git';
const branches = { stable: 'main', preview: 'cloudflare-migration' };
const commitPattern = /^[a-f0-9]{40}$/;
const buildToken = process.env.PDA_BUILD_TOKEN;
const githubToken = process.env.PDA_GITHUB_READ_TOKEN;
const subprocessEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !/TOKEN|SECRET|PASSWORD|CREDENTIAL|ACCESS_KEY|AUTHORIZATION/i.test(name)));
const gitEnv = { ...subprocessEnv, GIT_TERMINAL_PROMPT: '0' };
if (githubToken) {
  gitEnv.GIT_CONFIG_COUNT = '1';
  gitEnv.GIT_CONFIG_KEY_0 = 'http.https://github.com/.extraheader';
  gitEnv.GIT_CONFIG_VALUE_0 = 'Authorization: Basic ' + Buffer.from('x-access-token:' + githubToken).toString('base64');
}

async function controlRequest(path, body) {
  const response = await fetch(control + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + buildToken, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(60000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw Error('PDA build control ' + path + ' returned HTTP ' + response.status +
    (typeof result?.error === 'string' ? ' (' + result.error + ')' : '.'));
  return result;
}

const sha256 = text => createHash('sha256').update(text, 'utf8').digest('hex');

async function buildJob({ channel, branch, commit }) {
  if (!Object.hasOwn(branches, channel) || branches[channel] !== branch || !commitPattern.test(commit)) {
    throw Error('Build control returned an invalid PDA source job.');
  }
  console.log('PDA build requested for ' + branch + ' at ' + commit + '.');
  const work = await mkdtemp(join(tmpdir(), 'slink-pda-build-'));
  try {
    const git = (...args) => {
      try {
        return execFileSync('git', args, { cwd: work, env: gitEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
      } catch { throw Error('Git could not ' + args[0] + ' PDA source ' + commit + '. Check the read-only repository credential and revision.'); }
    };
    git('init', '--quiet');
    git('fetch', '--quiet', '--depth=1', repository, commit);
    if (git('rev-parse', 'FETCH_HEAD') !== commit) throw Error('Git returned the wrong PDA source revision.');
    git('checkout', '--quiet', '--detach', commit);
    const pda = join(work, 'SLINK-PDA');
    try { await readFile(join(pda, 'build-distribution.mjs')); }
    catch { throw Error('PDA bundle build has not reached ' + branch + ' at ' + commit + '.'); }
    const steps = [
      ['npm', ['ci', '--no-audit', '--no-fund']],
      ['npm', ['run', 'test:distribution']],
      ['npm', ['run', 'build:distribution', '--', '--out', join(work, 'compiled'), '--origin', publicOrigin]],
    ];
    for (const [command, args] of steps) {
      execFileSync(command, args, { cwd: pda, env: subprocessEnv, stdio: 'inherit' });
    }
    const compiled = join(work, 'compiled');
    const manifest = JSON.parse(await readFile(join(compiled, 'manifest.json'), 'utf8'));
    const names = [...manifest.bundles.map(bundle => bundle.path), 'dashboard.user.js'];
    const files = Object.fromEntries(await Promise.all(names.map(async name => {
      if (!/^(?:runtime-[1-9]\d*\.min\.js\.part|addons-[1-9]\d*\.min\.js|dashboard\.user\.js)$/.test(name)) {
        throw Error('PDA build produced an unexpected artifact path.');
      }
      return [name, await readFile(join(compiled, name), 'utf8')];
    })));
    if (channel === 'preview') {
      files['dashboard.user.js'] = files['dashboard.user.js']
        .replaceAll(publicOrigin + '/pda/dashboard.user.js', publicOrigin + '/pda/preview/dashboard.user.js')
        .replace(publicOrigin + '/pda/manifest.json', publicOrigin + '/pda/preview/manifest.json');
    }
    manifest.releaseId = 'sha256-' + sha256([commit, channel, manifest.revision, sha256(files['dashboard.user.js'])].join('\n'));
    const result = await controlRequest('/publish/' + channel, { commit, manifest, files });
    console.log('PDA ' + channel + ' ' + commit + ': ' + (result.published ? 'published ' + result.release : result.ignored));
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

if (buildToken) {
  const pending = await controlRequest('/jobs');
  if (!Array.isArray(pending?.jobs) || pending.jobs.length > 2) throw Error('PDA build control returned an invalid job list.');
  if (!pending.jobs.length) console.log('No pending PDA push jobs.');
  const results = await Promise.allSettled(pending.jobs.map(buildJob));
  for (const result of results) {
    if (result.status === 'rejected') {
      console.error(result.reason.message);
      process.exitCode = 1;
    }
  }
} else {
  console.log('PDA build handoff is disabled until PDA_BUILD_TOKEN is configured.');
}
