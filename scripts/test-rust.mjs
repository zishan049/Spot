import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve('src-tauri/Cargo.toml');
const rustcArgs = ['rustc', '--lib', '--profile', 'test', '--manifest-path', manifestPath, '--'];

if (process.platform === 'win32') {
  rustcArgs.push(
    '-C',
    'link-arg=/MANIFEST:EMBED',
    '-C',
    "link-arg=/MANIFESTDEPENDENCY:type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'"
  );
}

const build = spawnSync('cargo', rustcArgs, { stdio: 'inherit' });
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

const depsDir = path.resolve('src-tauri/target/debug/deps');
const candidates = fs
  .readdirSync(depsDir)
  .filter((name) => /^spot_desktop_lib-.*\.exe$/i.test(name))
  .map((name) => {
    const full = path.join(depsDir, name);
    return { full, mtime: fs.statSync(full).mtimeMs };
  })
  .sort((a, b) => b.mtime - a.mtime);

if (candidates.length === 0) {
  console.error('Could not locate compiled spot_desktop_lib test binary.');
  process.exit(1);
}

execFileSync(candidates[0].full, { stdio: 'inherit' });
