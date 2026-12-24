// Bundles everything into one file that opens with a double click: dist/index.html
import { build } from 'esbuild';
import fs from 'fs';
import { createHash } from 'crypto';
const r = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  plugins: [
    {
      name: 'fast-json',
      setup(b) {
        b.onLoad({ filter: /world\.json$/ }, (a) => ({
          loader: 'js',
          contents: `export default JSON.parse(${JSON.stringify(fs.readFileSync(a.path, 'utf8'))})`,
        }));
      },
    },
  ],
  loader: { '.webp': 'dataurl', '.png': 'dataurl' },
  legalComments: 'none',
});
const font = fs
  .readFileSync(
    'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  )
  .toString('base64');
const head = fs
  .readFileSync('node_modules/@fontsource-variable/big-shoulders/files/big-shoulders-latin-wght-normal.woff2')
  .toString('base64');
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs
  .readFileSync('index.html', 'utf8')
  .replace(
    '/*FONT*/',
    () =>
      `@font-face{font-family:Bricolage;font-weight:200 800;src:url(data:font/woff2;base64,${font}) format("woff2")}@font-face{font-family:"Big Shoulders";font-weight:100 900;src:url(data:font/woff2;base64,${head}) format("woff2")}`,
  )
  .replace('<!--BOOT-->', () => `<script>${js}</script>`);
fs.mkdirSync('dist', { recursive: true });
// headers for the host: only this exact script may run, nothing loads from anywhere else, and no other site can frame the game
const hash = createHash('sha256')
  .update(html.match(/<script>([\s\S]*)<\/script>/)[1])
  .digest('base64');
fs.writeFileSync(
  'dist/_headers',
  `/*
  Content-Security-Policy: default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'self' wss://sfusimulator.com; base-uri 'none'; form-action 'none'; frame-ancestors 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`,
);
fs.writeFileSync('dist/index.html', html);
// the server hosts the same two files
for (const f of ['index.html', '_headers']) fs.copyFileSync('dist/' + f, 'server/public/' + f);
console.log('dist/index.html', (html.length / 1e6).toFixed(2), 'MB');
