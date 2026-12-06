// UI-only contracts. No dependency on a graphics backend or product-specific native code.
export type Workspace = 'canvas' | 'components' | 'dojo' | 'pen' | 'brush' | 'shader';
export type Tool = 'Brush' | 'Erase' | 'Smudge' | 'Warp' | 'Transform' | 'Paint' | 'Parametric' | 'Components';
export interface Layer { id: string; name: string; kind: string; visible: boolean; hue: number }
export interface PreviewDocument { layers: Layer[]; selected: string; size: number; flow: number; blend: string; shader: boolean; pressure: number; tilt: number; turbulence: number; detail: number }
export interface EngineBridge { readonly status: 'unavailable' | 'ready'; readonly capabilities: readonly string[] }
export const engineBridge: EngineBridge = { status: 'unavailable', capabilities: [] };
