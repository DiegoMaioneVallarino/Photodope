import { useReducer } from 'react';
import type { Invocation } from '@graphics/action-registry';
import { registry } from '../core/actions';
import { initialState } from '../core/preview-state';
import type { State } from '../core/preview-state';
export type { State } from '../core/preview-state';
export type Action=Invocation;
export function reducer(s:State,a:Action):State {const result=registry.execute(s,a);return result.ok?result.value:s;}
export function useWorkspace(){return useReducer(reducer,initialState);}
