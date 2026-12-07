import { useReducer } from 'react';
import type { Invocation } from '@graphics/action-registry';
import { registry } from '../core/actions';
import { initialState } from '../core/preview-state';
import type { State } from '../core/preview-state';
export type { State } from '../core/preview-state';
import {replaceCanvasDocument} from '../core/canvas-document';
import type {CanvasDocument} from '../core/canvas-document';
export type Action=Invocation|{replacement:CanvasDocument;expectedRevision:number};
export function reducer(s:State,a:Action):State {if('replacement' in a){try{return replaceCanvasDocument(s,a.replacement,a.expectedRevision);}catch{return s;}}const result=registry.execute(s,a);return result.ok?result.value:s;}
export function useWorkspace(){return useReducer(reducer,initialState);}
