import { cp, mkdir, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const root = process.cwd();
const output = join(root, 'www');
const excluded = new Set(['.git','.github','node_modules','www','android','ios','docs','tests','scripts','workers','migrations','.wrangler','.vscode']);
const excludedFiles = new Set(['package.json','package-lock.json','capacitor.config.ts','README.md','wrangler.jsonc','.gitignore']);
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
for (const entry of await readdir(root,{withFileTypes:true})) {
  if (entry.isDirectory()) {
    if (!excluded.has(entry.name)) await cp(join(root,entry.name),join(output,entry.name),{recursive:true});
  } else if (!excludedFiles.has(entry.name) && !entry.name.startsWith('.')) {
    await cp(join(root,entry.name),join(output,entry.name));
  }
}
console.log('Prepared EXRTN web assets in ./www for Capacitor.');
