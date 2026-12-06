/** UI-facing capability boundary; no native transport exists in B002. */
export interface EngineBridge {
  readonly status: 'unavailable' | 'ready';
  readonly capabilities: readonly string[];
}
export const engineBridge: EngineBridge = Object.freeze({
  status: 'unavailable',
  capabilities: Object.freeze([] as string[]),
});
