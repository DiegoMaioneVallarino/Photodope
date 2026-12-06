// Architectural policy, not a sandbox. Paths are repository-relative POSIX strings.
export const allowed = {
  kernel: [], operators: ['kernel'], shared: ['kernel', 'operators'],
  integration: ['kernel', 'operators', 'shared'],
  product: ['kernel', 'operators', 'shared', 'integration'],
  host: ['product'], examples: ['kernel', 'operators', 'shared', 'integration'],
};
export function layer(path) {
  const p = path.replaceAll('\\', '/').split('/');
  if (p[0] === 'products' && p.length >= 2) return 'product';
  if (p[0] === 'src' || p[0] === '.') return 'host';
  if (Object.hasOwn(allowed, p[0]) && p[0] !== 'product' && p[0] !== 'host') return p[0];
  throw new Error(`Unclassified package: ${path}`);
}
export function assertEdge(from, to) {
  if (from === to) return;
  if (from === 'kernel/operator-library' && ['kernel/graph-ir','kernel/operator-contracts','kernel/incremental-engine'].includes(to)) return;
  if (from === 'operators/cpu-reference' && ['operators/pixel-core','operators/generators','operators/filters','operators/compositing','operators/color'].includes(to)) return;
  if (['operators/generators','operators/filters','operators/compositing','operators/color','operators/strokes'].includes(from) && to === 'operators/pixel-core') return;
  if (from === 'kernel/gpu-tile' && ['kernel/gpu-device','kernel/gpu-resources'].includes(to)) return;
  if (from === 'kernel/gpu-resources' && to === 'kernel/gpu-device') return;
  if (from === 'kernel/gpu-surface' && to === 'kernel/gpu-device') return;
  if (from === 'kernel/temporal-domain' && to === 'kernel/time') return;
  if (from === 'kernel/spatial-domain' && to === 'kernel/operator-contracts') return;
  if (from === 'kernel/evaluation-scheduler' && to === 'kernel/dependency-planner') return;
  if (from === 'kernel/incremental-engine' && ['kernel/dependency-planner','kernel/operator-contracts','kernel/graph-ir','kernel/time','kernel/evaluation-scheduler'].includes(to)) return;
  if (from === 'kernel/dependency-planner' && ['kernel/graph-ir','kernel/operator-contracts'].includes(to)) return;
  if (from === 'kernel/operator-contracts' && ['kernel/time','kernel/graph-ir'].includes(to)) return;
  if (from === 'integration/headless' && to === 'integration/graph-compiler') return;
  // Explicit directed shared-package edge; do not permit arbitrary peer dependencies.
  if (from === 'shared/recovery' && to === 'shared/graph-document') return;
  if (from === 'shared/component-runtime' && ['shared/component-contracts','shared/graph-document'].includes(to)) return;
  if (from === 'shared/component-contracts' && to === 'shared/graph-document') return;
  if (from === 'shared/graph-document' && ['shared/parameters','shared/temporal'].includes(to)) return;
  if (from === 'shared/parameters' && to === 'shared/temporal') return;
  if (from === 'shared/operation-engine' && to === 'shared/action-registry') return;
  if (!allowed[layer(from)].includes(layer(to))) throw new Error(`Forbidden dependency: ${from} -> ${to}`);
}
