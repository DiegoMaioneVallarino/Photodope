/** Node CLI composition root. No automatic file writes or operator execution. */
import { open, stat as statPath } from 'node:fs/promises';
import { constants } from 'node:fs';
import { capabilities, inspectGraph, inspectGraphIR, inspectGraphPorts, inspectCompatibleGraphIR, inspectOperatorPlan, inspectDependencyPlan, inspectTilePlan, inspectFramePlan, sampleParameters, resolveComponent, recoverJournal, verifyGraphResource } from '@graphics/headless';
import { LIMITS } from '@graphics/graph-document';
import { JOURNAL_LIMITS, RESOURCE_LIMITS } from '@graphics/recovery';
import { Rational } from '@graphics/temporal';
import { previewJournalAdapter } from '../products/photodope/desktop/src/core/recovery.ts';

const usage = `Graphics Platform headless (B019)
  capabilities
  validate <graph.json>
  compile-ir <graph.json> <signatures.json>
  check-ports <graph.json> <signatures.json>
  compile-compatible <graph.json> <signatures.json>
  plan-operator <graph.json> <signatures.json> <contracts.json> <request.json> [data.json]
  plan-dependencies <graph.json> <signatures.json> <contracts.json> <request.json> [data.json]
  plan-tiles <graph.json> <signatures.json> <contracts.json> <request.json> <tile-size> [data.json]
  plan-frames <graph.json> <signatures.json> <contracts.json> <sequence.json> [data.json]
  sample <graph.json> <seconds or n/d> <parameter or *> [data.json]
  resolve <component.json> <instance.json>
  recover-preview <journal.jsonl>
  verify-resource <graph.json> <sha256:hash> <blob>
Exit 0: success; 1: invalid input/error; 2: partial recovery, resource mismatch or incompatible ports.
Read-only. Structural validation and reference evaluation only; no rendering.`;

// Bound reads even if a regular file grows between stat and read.
async function readBounded(path, max) {
  const before = await statPath(path);
  if (!before.isFile() || before.size > max) throw new Error('not a regular file or file size limit exceeded');
  const file = await open(path, constants.O_RDONLY | (process.platform === 'win32' ? 0 : constants.O_NONBLOCK));
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > max) throw new Error('not a regular file or file size limit exceeded');
    const parts = []; let total = 0;
    while (true) {
      const buffer = Buffer.alloc(Math.min(65536, max + 1 - total));
      const {bytesRead} = await file.read(buffer, 0, buffer.length, null);
      if (!bytesRead) break;
      total += bytesRead;
      if (total > max) throw new Error('file size limit exceeded');
      parts.push(buffer.subarray(0, bytesRead));
    }
    return Buffer.concat(parts, total);
  } finally { await file.close(); }
}
const readText = async path => new TextDecoder('utf-8', {fatal: true}).decode(await readBounded(path, LIMITS.bytes));
function timeWire(value) {
  const match = /^(0|-?[1-9][0-9]{0,18})(?:\/([1-9][0-9]{0,18}))?(?![\s\S])/.exec(value);
  if (!match) throw new Error('time must be integer seconds or a rational n/d');
  return Rational.of(BigInt(match[1]), BigInt(match[2] ?? '1')).toWire();
}
function arity(args, min, max = min) { if (args.length < min || args.length > max) throw new Error('incorrect command arguments; use --help'); }
async function run([command, ...args]) {
  switch (command) {
    case 'capabilities': arity(args,0); return capabilities;
    case 'compile-ir': arity(args,2); return inspectGraphIR(await readText(args[0]), new TextDecoder('utf-8', {fatal:true}).decode(await readBounded(args[1], 2*1024*1024)));
    case 'check-ports': {
      arity(args,2); const report=inspectGraphPorts(await readText(args[0]),new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(args[1],2*1024*1024)));
      if(!report.compatible)process.exitCode=2;
      return report;
    }
    case 'compile-compatible': arity(args,2); return inspectCompatibleGraphIR(await readText(args[0]),new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(args[1],2*1024*1024)));
    case 'plan-dependencies': arity(args,4,5); return inspectDependencyPlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),args[4]?JSON.parse(await readText(args[4])):{});
    case 'plan-tiles': arity(args,5,6); if(!/^[1-9][0-9]{0,3}$/.test(args[4]))throw new Error('tile size must be an integer'); return inspectTilePlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),Number(args[4]),args[5]?JSON.parse(await readText(args[5])):{});
    case 'plan-frames': arity(args,4,5); return inspectFramePlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),args[4]?JSON.parse(await readText(args[4])):{});
    case 'plan-operator': arity(args,4,5); return inspectOperatorPlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),args[4]?JSON.parse(await readText(args[4])):{});
    case 'validate': arity(args,1); return inspectGraph(await readText(args[0]));
    case 'sample': arity(args,3,4); return sampleParameters(await readText(args[0]), timeWire(args[1]), args[2], args[3] ? JSON.parse(await readText(args[3])) : {});
    case 'resolve': arity(args,2); return resolveComponent(await readText(args[0]), await readText(args[1]));
    case 'recover-preview': {
      arity(args,1); const result = await recoverJournal(previewJournalAdapter, await readBounded(args[0], JOURNAL_LIMITS.totalBytes));
      if (result.status !== 'complete') process.exitCode = result.state === null ? 1 : 2;
      return result;
    }
    case 'verify-resource': {
      arity(args,3); const result = await verifyGraphResource(await readText(args[0]), args[1], await readBounded(args[2], RESOURCE_LIMITS.blobBytes));
      if (!result.verified) process.exitCode = 2;
      return result;
    }
    default: throw new Error('unknown command; use --help');
  }
}
try {
  const args = process.argv.slice(2);
  if (args.length === 1 && ['--help','help'].includes(args[0])) console.log(usage);
  else console.log(JSON.stringify({ok: true, result: await run(args)}, null, 2));
} catch (error) {
  process.exitCode = 1;
  console.error(JSON.stringify({ok: false, error: {code: typeof error?.code === 'string' ? error.code : 'HEADLESS_ERROR', message: error instanceof Error ? error.message : String(error), ...(error?.code==='PORT_COMPATIBILITY' ? {report:error.report} : {})}}));
}
