const fs = require('fs');
const { spawn, execSync } = require('child_process');
const path = require('path');

const root = process.cwd();
const indexHtml = path.join(root, 'dist', 'index.html');

if (!fs.existsSync(indexHtml)) {
  console.log('No se encontro dist/index.html. Generando frontend antes de iniciar...');
  execSync('pnpm run build', { stdio: 'inherit', cwd: root });
}

const isWindows = process.platform === 'win32';
const command = isWindows ? 'cmd.exe' : 'pnpm';
const args = isWindows ? ['/c', 'pnpm exec tsx server/src/index.ts'] : ['exec', 'tsx', 'server/src/index.ts'];
const child = spawn(command, args, {
  stdio: 'inherit',
  cwd: root,
  env: process.env
});

child.on('error', (error) => {
  console.error(error);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code || 0);
});
