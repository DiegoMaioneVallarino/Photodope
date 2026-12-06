import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { assertEdge, layer } from './policy.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const cargo=spawnSync('cargo',['metadata','--format-version','1','--no-deps'],{cwd:root,encoding:'utf8'});
if(cargo.error) throw cargo.error;
if(cargo.status!==0) throw new Error(cargo.stderr||'cargo metadata failed');
const metadata=JSON.parse(cargo.stdout);
const relative=p=>path.relative(root,p).split(path.sep).join('/');
const members=metadata.packages.filter(p=>metadata.workspace_members.includes(p.id));
const dirs=new Set(members.map(p=>relative(path.dirname(p.manifest_path))));
for(const p of members){
  const from=relative(path.dirname(p.manifest_path));layer(from);
  for(const d of p.dependencies){
    if(!d.path) continue;
    const to=relative(d.path);
    if(!dirs.has(to)) throw new Error(`Unregistered local crate: ${from} -> ${to}`);
    assertEdge(from,to);
  }
}
console.log(`Native boundaries OK: ${members.length} workspace crates.`);
