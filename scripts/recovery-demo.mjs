/** Isolated disk round trip; never modifies an existing user document. */
import {mkdtemp,open,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {Journal,MemoryResourceStore,verifyResource} from '../shared/recovery/src/index.ts';
import {previewJournalAdapter} from '../products/photodope/desktop/src/core/recovery.ts';
const dir=await mkdtemp(join(tmpdir(),'photodope-recovery-'));
try{
  const path=join(dir,'journal.jsonl');
  const initial=await Journal.create(previewJournalAdapter);
  const committed=await initial.append({kind:'transaction',actorId:'local:demo',expectedRevision:0,steps:[{actionId:'preview.layer.add',actionVersion:1,payload:{},source:'macro'},{actionId:'preview.parameter.flow.set',actionVersion:1,payload:{value:45},source:'macro'}]});
  const checkpoint=await committed.checkpoint();
  const file=await open(path,'wx');
  try{await file.writeFile(checkpoint.text,'utf8');await file.sync();}finally{await file.close();}
  const append=await open(path,'a');
  try{await append.writeFile('{"body":{"sequence":4','utf8');await append.sync();}finally{await append.close();}
  const recovered=await Journal.recoverBytes(previewJournalAdapter,await readFile(path));
  assert.equal(recovered.status,'truncated');assert.equal(recovered.validRecords,3);assert.deepEqual(recovered.journal.state,checkpoint.state);
  const store=new MemoryResourceStore(),blob=new TextEncoder().encode('example texture bytes (not a decoded image)');
  const resource=await store.put(blob,'application/octet-stream');
  const blobs=join(dir,'blobs');await mkdir(blobs);const blobPath=join(blobs,resource.hash.slice(7));await writeFile(blobPath,store.get(resource.hash),{flag:'wx'});
  assert.equal(await verifyResource(resource,await readFile(blobPath)),true);
  console.log(JSON.stringify({recovery:recovered.status,verifiedRecords:recovered.validRecords,revision:recovered.journal.state.revision,flow:recovered.journal.state.doc.flow,resource:resource.hash,verified:true},null,2));
}finally{await rm(dir,{recursive:true,force:true});}
