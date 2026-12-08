import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('assets', { recursive: true });
await build({ entryPoints: ['src/app.jsx'], bundle: true, minify: true, outfile: 'assets/app.js',
  define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.jsx': 'jsx' }, target: 'es2019' });
execFileSync(process.execPath, ['node_modules/tailwindcss/lib/cli.js', '-i', 'src/input.css', '-o', 'assets/style.css', '--minify'], { stdio: 'inherit' });
copyFileSync('index.src.html', 'index.html');
console.log('built');
