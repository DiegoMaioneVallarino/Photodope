/** B030 Node host adapter. Dedicated trusted local directory, one owner at a time.
 * Cache is disposable; it is not an authenticated store or document persistence. */
import {mkdirSync,lstatSync,readdirSync,openSync,closeSync,readSync,writeFileSync,fsyncSync,renameSync,unlinkSync,rmdirSync,utimesSync,constants} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const MAGIC=Buffer.from('GFRAME01'),HEADER=72,MAX_PAYLOAD=524288*16;
const KEY=/^sha256:([0-9a-f]{64})(?![\s\S])/;
const FILE=/^[0-9a-f]{64}\.frame(?![\s\S])/;
const digest=b=>createHash('sha256').update(b).digest();
function hex(key){const m=typeof key==='string'&&KEY.exec(key);if(!m)throw new TypeError('invalid frame key');return m[1];}
function size(n){if(!Number.isSafeInteger(n)||n<16||n>MAX_PAYLOAD||n%16!==0)throw new RangeError('invalid frame payload size');return n;}
function stat(path){try{return lstatSync(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
export const DISK_FRAME_LIMITS=Object.freeze({defaultBytes:256*1024*1024,maxBytes:2*1024*1024*1024,maxEntries:4096,headerBytes:HEADER,maxPayload:MAX_PAYLOAD});
export class DiskFrameCache{
  #dir;#lock;#closed=false;#maxBytes;#maxEntries;#counts={hits:0,misses:0,corrupt:0,writes:0,evicted:0,skipped:0};
  constructor(directory,{maxBytes=DISK_FRAME_LIMITS.defaultBytes,maxEntries=DISK_FRAME_LIMITS.maxEntries}={}){
    if(!Number.isSafeInteger(maxBytes)||maxBytes<0||maxBytes>DISK_FRAME_LIMITS.maxBytes||!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>DISK_FRAME_LIMITS.maxEntries)throw new RangeError('invalid disk cache budget');
    this.#dir=resolve(directory);this.#maxBytes=maxBytes;this.#maxEntries=maxEntries;
    mkdirSync(this.#dir,{recursive:true});if(!lstatSync(this.#dir).isDirectory())throw new Error('cache must be a real directory');
    this.#lock=join(this.#dir,'.frame-cache-lock');
    try{mkdirSync(this.#lock);}catch(e){if(e.code==='EEXIST')throw new Error('frame cache locked; close other owner or inspect stale lock');throw e;}
    try{for(const name of readdirSync(this.#dir)){if(/^\.frame-tmp-[0-9a-f-]{36}(?![\s\S])/.test(name)&&stat(join(this.#dir,name))?.isFile())unlinkSync(join(this.#dir,name));}this.#trim(0,0);}catch(e){this.close();throw e;}
  }
  #assertOpen(){if(this.#closed)throw new Error('frame cache closed');}
  #entries(){return readdirSync(this.#dir).filter(n=>FILE.test(n)).flatMap(name=>{const path=join(this.#dir,name),s=stat(path);return s?.isFile()?[{name,path,bytes:s.size,mtime:s.mtimeMs}]:[];}).sort((a,b)=>a.mtime-b.mtime||a.name.localeCompare(b.name));}
  #trim(extra,count){const entries=this.#entries();let bytes=entries.reduce((n,e)=>n+e.bytes,0),n=entries.length;for(const e of entries){if(bytes+extra<=this.#maxBytes&&n+count<=this.#maxEntries)break;unlinkSync(e.path);bytes-=e.bytes;n--;this.#counts.evicted++;}}
  get statistics(){this.#assertOpen();const entries=this.#entries();return Object.freeze({...this.#counts,entries:entries.length,bytes:entries.reduce((n,e)=>n+e.bytes,0),budgetBytes:this.#maxBytes,maxEntries:this.#maxEntries});}
  async read(key,expectedBytes){return this.#read(key,expectedBytes);}
  #read(key,expectedBytes){
    this.#assertOpen();const h=hex(key),n=size(expectedBytes),path=join(this.#dir,h+'.frame'),s=stat(path);
    if(!s){this.#counts.misses++;return null;}if(!s.isFile())throw new Error('non-regular cache entry');
    let payload=null;
    if(s.size===HEADER+n){
      const fd=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
      try{const b=Buffer.alloc(HEADER+n);let offset=0;while(offset<b.length){const k=readSync(fd,b,offset,b.length-offset,null);if(!k)break;offset+=k;}
        const tail=Buffer.alloc(1);if(offset===b.length&&readSync(fd,tail,0,1,null)===0&&b.subarray(0,8).equals(MAGIC)&&b.subarray(8,40).equals(Buffer.from(h,'hex'))&&b.subarray(40,72).equals(digest(b.subarray(HEADER))))payload=new Uint8Array(b.subarray(HEADER));
      }finally{closeSync(fd);}
    }
    if(payload===null){unlinkSync(path);this.#counts.corrupt++;this.#counts.misses++;return null;}
    const now=new Date();utimesSync(path,now,now);this.#counts.hits++;return payload;
  }
  async write(key,bytes){
    this.#assertOpen();const h=hex(key);if(!(bytes instanceof Uint8Array))throw new TypeError('expected pixel bytes');const n=size(bytes.byteLength),total=HEADER+n,path=join(this.#dir,h+'.frame');
    if(total>this.#maxBytes){this.#counts.skipped++;return false;}
    const existing=stat(path);if(existing){if(!existing.isFile())throw new Error('non-regular cache entry');const old=this.#read(key,n);if(old){if(!Buffer.from(old).equals(Buffer.from(bytes)))throw new Error('frame cache identity collision');return false;}}
    this.#assertOpen();this.#trim(total,1);
    const copy=Buffer.from(bytes),header=Buffer.concat([MAGIC,Buffer.from(h,'hex'),digest(copy)]),tmp=join(this.#dir,'.frame-tmp-'+randomUUID());
    let fd;try{fd=openSync(tmp,'wx');writeFileSync(fd,header);writeFileSync(fd,copy);fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(tmp,path);this.#counts.writes++;return true;}
    finally{if(fd!==undefined)closeSync(fd);if(stat(tmp))unlinkSync(tmp);}
  }
  close(){if(!this.#closed){rmdirSync(this.#lock);this.#closed=true;}}
}
