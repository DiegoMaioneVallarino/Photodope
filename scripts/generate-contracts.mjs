import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { generateContracts } from '../integration/api-contracts/src/index.ts';
import { registry } from '../products/photodope/desktop/src/core/actions.ts';
const root=fileURLToPath(new URL('../schemas/photodope/v1/',import.meta.url));
const c=generateContracts('photodope',registry.list());
const json=v=>JSON.stringify(v,null,2)+'\n';
const outputs={'manifest.json':json(c.manifest),'action-request.schema.json':json(c.requestSchema),'action-response.schema.json':json(c.responseSchema),'actions.generated.ts':c.typescript};
const check=process.argv.includes('--check');
if(!check) fs.mkdirSync(root,{recursive:true});
for(const [name,contents] of Object.entries(outputs)) {
  const file=path.join(root,name);
  if(check) {if(!fs.existsSync(file)||fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')!==contents) throw new Error(`Contract drift: ${name}. Run npm run schema:generate and review changes.`);}
  else fs.writeFileSync(file,contents);
}
console.log(`${check?'Verified':'Generated'} ${Object.keys(outputs).length} contract artifacts for ${c.manifest.actions.length} actions.`);
