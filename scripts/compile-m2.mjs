import { spawnSync } from 'node:child_process';
import path from 'node:path';

const compilerArgs = process.argv.slice(2);
const source = 'contracts/scholarfund-v0.compact';
const target = 'contracts/managed/scholarfund-v0';

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

if (process.platform !== 'win32') {
  const result = spawnSync('compact', ['compile', ...compilerArgs, source, target], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}

// The Compact compiler is Linux-only. When this checkout is exposed through
// the WSL UNC path, translate its root and invoke the installed WSL toolchain.
const match = process.cwd().match(/^\\\\wsl(?:\.localhost|\$)\\([^\\]+)\\(.+)$/i);
if (!match) fail('M2 Compact compilation requires WSL. Open this repository through \\\\wsl.localhost\\<Distro>\\... and retry.');

const [, distro, windowsTail] = match;
const linuxRoot = `/${windowsTail.split('\\').join('/')}`;
const shellQuote = (value) => `'${value.replaceAll("'", "'\\''")}'`;
const command = [
  'compact', 'compile', ...compilerArgs,
  path.posix.join(linuxRoot, source),
  path.posix.join(linuxRoot, target),
].map(shellQuote).join(' ');
const result = spawnSync('wsl.exe', ['-d', distro, '--exec', 'bash', '-lc', command], { stdio: 'inherit' });
if (result.error) fail(`Could not start WSL Compact compiler: ${result.error.message}`);
process.exit(result.status ?? 1);
