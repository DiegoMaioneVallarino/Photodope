import {openSync,closeSync,fstatSync,readSync} from 'node:fs';
import {decodeGpuReport,summarizeGpuReport} from '@graphics/gpu-device';
try{
  if(process.argv.length!==3)throw new Error('Usage: npm run inspect:gpu -- report.json');
  const fd=openSync(process.argv[2],'r');let text;
  try{const stat=fstatSync(fd);if(!stat.isFile()||stat.size>1024*1024)throw new Error('Expected a regular file of at most 1 MiB');const buf=Buffer.alloc(1024*1024+1);let n=0;while(n<buf.length){const got=readSync(fd,buf,n,buf.length-n,null);if(!got)break;n+=got;}if(n>1024*1024)throw new Error('Report too large');text=new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n));}finally{closeSync(fd);}
  console.log(JSON.stringify(summarizeGpuReport(decodeGpuReport(text)),null,2));
}catch(e){console.error(e.message);process.exitCode=1;}
