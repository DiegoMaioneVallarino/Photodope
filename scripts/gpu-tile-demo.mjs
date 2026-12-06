import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {collectCase,diagnosticCases,modelReport,summarize} from './gpu-tile-cases.mjs';
const args=process.argv.slice(2);if(args.length>1||(args.length===1&&args[0]!=='--native'))throw new Error('Usage: gpu-tile-demo.mjs [--native]');
const native=args[0]==='--native',cases=diagnosticCases();const records=(native?cases.filter((_,i)=>i%6===0):cases).flatMap(collectCase);
let report;
if(native){const result=spawnSync('cargo',['run','--quiet','-p','graphics-native-probe','--','--tile-json'],{cwd:fileURLToPath(new URL('../',import.meta.url)),input:JSON.stringify(records.map(r=>r.job)),encoding:'utf8',maxBuffer:32*1024*1024,timeout:180000});if(result.error)throw result.error;if(result.status!==0)throw new Error(result.stderr||'native GPU probe failed');const outputs=JSON.parse(result.stdout);report=summarize(records,outputs,'native-wgpu');}
else report=modelReport(records);
console.log(JSON.stringify({...report,cases:native?8:cases.length},null,2));if(!report.passed)process.exitCode=1;
