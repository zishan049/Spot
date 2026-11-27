import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve('src-tauri/Cargo.toml');
const rustcArgs = [
  'rustc',
  '--lib',
  '--profile',
  'test',
  '--manifest-path',
  manifestPath,
  '--message-format=json-render-diagnostics',
  '--',
];

if (process.platform === 'win32') {
  rustcArgs.push(
    '-C',
    'link-arg=/MANIFEST:EMBED',
    '-C',
    "link-arg=/MANIFESTDEPENDENCY:type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'"
  );
}

const build = spawnSync('cargo', rustcArgs, {
  stdio: ['inherit', 'pipe', 'inherit'],
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});

if (build.error) {
  console.error(build.error);
  process.exit(1);
}
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

function findTestExecutable(stdout) {
  const expectedManifest = manifestPath.toLowerCase();
  let executable = null;

  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const msg = JSON.parse(trimmed);
      if (
        msg.reason === 'compiler-artifact' &&
        msg.profile?.test === true &&
        typeof msg.executable === 'string' &&
        msg.executable.length > 0 &&
        (!msg.manifest_path || path.resolve(msg.manifest_path).toLowerCase() === expectedManifest)
      ) {
        executable = msg.executable;
      }
    } catch {
      // Ignore non-JSON stdout lines from build scripts
    }
  }

  return executable;
}

const executable = findTestExecutable(build.stdout ?? '');
if (!executable || !fs.existsSync(executable)) {
  console.error('Could not locate compiled Rust lib test binary from Cargo output.');
  process.exit(1);
}

const testRun = spawnSync(executable, process.argv.slice(2), { stdio: 'inherit' });
if (testRun.error) {
  console.error(testRun.error);
  process.exit(1);
}
process.exit(testRun.status ?? 1);
