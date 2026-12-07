// UI-only contracts. No dependency on a graphics backend or product-specific native code.
export type Workspace = 'canvas' | 'components' | 'dojo' | 'pen' | 'brush' | 'shader';
export type Tool = 'Brush' | 'Erase' | 'Smudge' | 'Warp' | 'Transform' | 'Paint' | 'Parametric' | 'Components';
import type {LayerTransform} from './layer-transform.ts';
export interface Layer { id: string; name: string; kind: string; visible: boolean; hue: number; source?: 'ribbon' | 'swirl' | 'strokes'; opacity?: number; transform?: LayerTransform }
export interface PreviewDocument { layers: Layer[]; selected: string; size: number; flow: number; blend: string; shader: boolean; pressure: number; tilt: number; turbulence: number; detail: number }

export const MAX_LAYERS=20;

export const LAYER_ALLOCATOR_LIMIT=1_000_000_000_000_000;
