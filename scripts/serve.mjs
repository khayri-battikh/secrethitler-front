import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dotnet = args => execFileSync('dotnet', ['dev-certs', 'https', ...args], { stdio: 'inherit' });
try {
  dotnet(['--check', '--trust']);
} catch {
  console.error('Trust your localhost certificate with dotnet dev-certs https --trust before starting Angular.');
  process.exit(1);
}

// Keep the exported key outside the web root and never include it in a build.
const folder = mkdtempSync(join(tmpdir(), 'assembly-https-'));
const cert = join(folder, 'localhost.pem');
const key = join(folder, 'localhost.key');
try {
  dotnet(['--export-path', cert, '--format', 'PEM', '--no-password']);
  const result = spawnSync(process.execPath, [
    'node_modules/@angular/cli/bin/ng.js', 'serve', '--ssl',
    '--ssl-cert', cert, '--ssl-key', key, '--host', 'localhost',
    ...(process.argv.includes('--simulator') ? ['--configuration','simulator','--port','4300'] : [])
  ], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(key, { force: true });
  rmSync(cert, { force: true });
  rmdirSync(folder);
}
