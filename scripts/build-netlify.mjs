import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

await mkdir('dist/server',{recursive:true});
execFileSync(process.execPath,['scripts/embed.mjs'],{stdio:'inherit'});
const out='dist/netlify-public';
await mkdir(out,{recursive:true});
await Promise.all(['style.css','coalesce-group-logo.webp','fonts'].map(
  file=>cp('ui/'+file,out+'/'+file,{recursive:true})));
const html = (await readFile('ui/index.html','utf8'))
  .replace('<script src="/app.js" defer></script>','<link rel="stylesheet" href="/auth.css">\n  <script type="module" src="/auth.js"></script>')
  .replace('<div class="app">','<div class="app" hidden>')
  .replace('<body>','<body>\n  <main id="auth" class="auth-shell" aria-live="polite"><p>Loading Team HUB…</p></main>');
await Promise.all([
  writeFile(out+'/index.html',html),
  writeFile(out+'/app.js','const netlifyStaging=true;\n'+await readFile('ui/app.js','utf8')),
  cp('netlify/auth.css',out+'/auth.css'),
  build({entryPoints:['netlify/auth.js'],outfile:out+'/auth.js',bundle:true,format:'esm',platform:'browser',external:['/app.js'],minify:true})
]);
