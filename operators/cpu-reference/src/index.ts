/** Compatibility facade for the six B020/B029 operators. The fixed library
 * retains their identities and semantics, including disk cache revision. */
import {OperatorLibrary} from '@graphics/operator-library';
import type {EvaluationTask} from '@graphics/incremental-engine';
import {GENERATORS} from '@graphics/generators';
import {FILTERS} from '@graphics/filters';
import {COMPOSITING} from '@graphics/compositing';
import {COLOR_ANALYSIS,COLOR_TRANSFORMS} from '@graphics/color';
export {PIXEL_FORMAT,CPU_LIMITS,CpuError,toSrgb8} from '@graphics/pixel-core';
export const REFERENCE_PACKAGES=Object.freeze([GENERATORS,FILTERS,COMPOSITING,COLOR_ANALYSIS]);
export const EXTENDED_PACKAGES=Object.freeze([...REFERENCE_PACKAGES,COLOR_TRANSFORMS]);
export const REFERENCE_LIBRARY=new OperatorLibrary(REFERENCE_PACKAGES);
export const CPU_SIGNATURES_JSON=REFERENCE_LIBRARY.signaturesJson;
export const CPU_CONTRACTS_JSON=REFERENCE_LIBRARY.contractsJson;
export const CPU_OPERATORS=REFERENCE_LIBRARY.operators;
export function evaluateCpu(task:EvaluationTask):Uint8Array{return REFERENCE_LIBRARY.evaluate(task);}
