/** B012: product-neutral reference host. No filesystem, UI or renderer dependencies. */
import { compileGraphText, decodeCatalog, inspectPortCompatibility, compileCompatibleGraphText, planGraphOperator, planGraphDependencies, planGraphTiles, planGraphFrames } from '@graphics/graph-compiler';
import { decodeDocument, snapshotJson } from '@graphics/graph-document';
import { ParameterGraph } from '@graphics/parameters';
import { Rational, TimePoint, TimeRange } from '@graphics/temporal';
import { decodeComponent, decodeInstance, resolveSlots } from '@graphics/component-contracts';
import { Journal, verifyResource } from '@graphics/recovery';
import type { JournalAdapter } from '@graphics/recovery';

export const capabilities = Object.freeze({
  protocol: 1, runtime: 'typescript-reference',
  graphValidation: 'structural', graphIR: 'resolved-structure', portCompatibility: true, compatibleIR: true, parameterEvaluation: true, slotResolution: true,
  journalRecovery: true, resourceVerification: true,
  operatorPlanning: 'one-hop', dependencyPlanning: 'transitive-request-dag', incrementalEvaluation: 'trusted-reference-artifacts', spatialPlanning: 'canonical-tile-request-dag', temporalPlanning: 'rational-frame-request-dag', rendering: true, cpuRendering: 'single-region-reference-subset', nativeTransport: false, server: false,
} as const);

export function inspectGraph(text: string) {
  const doc = decodeDocument(text);
  return Object.freeze({id: doc.id, format: doc.format, version: doc.version,
    spatial: doc.spatial, temporal: doc.temporal,
    nodes: doc.nodes.length, edges: doc.edges.length, parameters: doc.parameters.length,
    resources: doc.resources.length, outputs: doc.outputs,
    operators: Object.freeze(doc.nodes.map(n => Object.freeze({node: n.id, id: n.operator, version: n.version}))),
    validation: 'structural-only', rendering: false});
}

/** Evaluate within the document's half-open time interval, never infer a clock conversion. */
export function sampleParameters(text: string, time: unknown, parameter: string, data: unknown = {}) {
  const doc = decodeDocument(text), seconds = Rational.fromWire(snapshotJson(time));
  const point = new TimePoint(doc.temporal.clock, seconds);
  const range = new TimeRange(new TimePoint(doc.temporal.clock, Rational.fromWire(doc.temporal.start)),
    new TimePoint(doc.temporal.clock, Rational.fromWire(doc.temporal.end)));
  if (!range.contains(point)) throw new RangeError('sample outside document time range [start,end)');
  const input = snapshotJson(data);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('data must be a JSON object');
  const graph = new ParameterGraph(doc.temporal.clock, doc.parameters);
  const values = parameter === '*' ? graph.evaluateAll(point, input as Readonly<Record<string,unknown>>) :
    Object.freeze({[parameter]: graph.evaluate(parameter, point, input as Readonly<Record<string,unknown>>)});
  return Object.freeze({document: doc.id, time: seconds.toWire(), values});
}

export function resolveComponent(definitionText: string, instanceText: string) {
  const definition = decodeComponent(definitionText), instance = decodeInstance(instanceText, definition);
  return Object.freeze({component: definition.id, revision: definition.revision, instance: instance.id,
    policy: instance.component.policy, slots: resolveSlots(instance, definition), materialized: false});
}

/** Caller supplies a trusted adapter; journal data never selects executable code. */
export async function recoverJournal<S>(adapter: JournalAdapter<S>, bytes: Uint8Array) {
  const result = await Journal.recoverBytes(adapter, bytes);
  return Object.freeze({status: result.status, validRecords: result.validRecords, validBytes: result.validBytes,
    reason: result.reason ?? null, tail: result.journal?.tail ?? null,
    state: result.journal ? snapshotJson(result.journal.state) : null});
}

export async function verifyGraphResource(text: string, hash: string, bytes: Uint8Array) {
  const doc = decodeDocument(text), resource = doc.resources.find(r => r.hash === hash);
  if (!resource) throw new Error('resource not declared in document');
  return Object.freeze({hash: resource.hash, expectedBytes: resource.bytes, actualBytes: bytes.byteLength,
    verified: await verifyResource(resource, bytes)});
}

/** Lower a document with an explicitly supplied signature catalog. No execution. */
export function inspectGraphIR(text:string, catalogText:string) {
  return compileGraphText(text, decodeCatalog(catalogText)).ir;
}

export function inspectGraphPorts(text:string,catalogText:string) {
  return inspectPortCompatibility(text,decodeCatalog(catalogText));
}
export function inspectCompatibleGraphIR(text:string,catalogText:string) {
  return compileCompatibleGraphText(text,decodeCatalog(catalogText)).ir;
}

export const inspectOperatorPlan = planGraphOperator;

export const inspectDependencyPlan = planGraphDependencies;

export {IncrementalEngine} from "@graphics/incremental-engine";

export const inspectTilePlan = planGraphTiles;

export const inspectFramePlan = planGraphFrames;

import {IncrementalEngine} from '@graphics/incremental-engine';
import {CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,CPU_OPERATORS,PIXEL_FORMAT,evaluateCpu,toSrgb8} from '@graphics/cpu-reference';
export {CPU_OPERATORS,PIXEL_FORMAT,toSrgb8};
/** Reference host: explicit fixed catalog; no executable code from documents. */
export class CpuReferenceSession {
  readonly #engine=new IncrementalEngine(evaluateCpu);
  render(text:string,requestText:string,data:unknown={}) {
    const plan=planGraphDependencies(text,CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,requestText,data);
    const result=this.#engine.run(plan);
    return Object.freeze({...result,pixelFormat:PIXEL_FORMAT,region:result.produced.region});
  }
  reset(){this.#engine.reset();}
}
