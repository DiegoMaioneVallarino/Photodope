import {openSync,readSync,closeSync,fstatSync} from 'node:fs';
import {decodeTelemetry,replayTelemetry,TELEMETRY_LIMITS} from '@graphics/physical-input/telemetry';
try{
  if(process.argv.length!==3)throw new Error('Usage: npm run inspect:telemetry -- <trace.json>');
  const fd=openSync(process.argv[2],'r');let text;
  try{const stat=fstatSync(fd);if(!stat.isFile()||stat.size>TELEMETRY_LIMITS.bytes)throw new RangeError('Expected bounded regular trace file');const buf=Buffer.alloc(TELEMETRY_LIMITS.bytes+1);let n=0;while(n<buf.length){const k=readSync(fd,buf,n,buf.length-n,null);if(!k)break;n+=k;}if(n>TELEMETRY_LIMITS.bytes)throw new RangeError('Telemetry byte limit');text=new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n));}finally{closeSync(fd);}
  const record=decodeTelemetry(text);console.log(JSON.stringify({record,replay:replayTelemetry(record)},null,2));
}catch(e){console.error(e instanceof Error?e.message:String(e));process.exitCode=1;}
