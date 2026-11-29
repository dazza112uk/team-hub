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
  .replace('<script src="/app.js" defer></script>',`<link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="stylesheet" href="/auth.css">
  <script type="module" src="/auth.js"></script>`)
  .replace('<div class="app">','<div class="app" hidden>')
  .replace('<body>',`<body>
  <main id="auth" class="auth-shell">
    <div class="auth-layout">
      <div class="auth-brand">
        <span class="brand-logo"><img src="/coalesce-group-logo.webp" width="448" height="448" alt="The Coalesce Group"></span>
        <p>Team HUB</p>
        <small>Staff Workspace</small>
      </div>
      <div class="auth-content"><p role="status">Loading Team HUB…</p></div>
    </div>
  </main>`);
await Promise.all([
  writeFile(out+'/index.html',html),
  writeFile(out+'/app.js','const netlifyStaging=true;\n'+await readFile('ui/app.js','utf8')),
  cp('netlify/auth.css',out+'/auth.css'),
  cp('netlify/favicon.svg',out+'/favicon.svg'),
  cp('netlify/favicon-32.png',out+'/favicon-32.png'),
  build({entryPoints:['netlify/auth.js'],outfile:out+'/auth.js',bundle:true,format:'esm',platform:'browser',external:['/app.js'],minify:true})
]);
