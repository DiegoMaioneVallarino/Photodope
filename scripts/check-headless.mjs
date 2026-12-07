/** B012 static import closure gate. This is architecture lint, not a security sandbox. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isBuiltin} from 'node:module';
import ts from 'typescript';
const root = fileURLToPath(new URL('../',import.meta.url));
const read = file => JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const manifest = read('package.json');
const packages = new Map(manifest.workspaces.map(dir => [read(`${dir}/package.json`).name,{dir,manifest:read(`${dir}/package.json`)}]));
const rel = p => path.relative(root,p).split(path.sep).join('/');
const shared = /^shared\/(action-registry|operation-engine|temporal|parameters|graph-document|component-contracts|component-runtime|recovery|physical-input)\/src\//;
function closure(entry, cli) {
  const visited = new Set();
  function visit(file) {
    if (visited.has(file)) return;
    if (!(shared.test(file) || file.startsWith('integration/headless/src/') || file.startsWith('integration/graph-compiler/src/') || file.startsWith('kernel/graph-ir/src/') || file.startsWith('kernel/time/src/') || file.startsWith('kernel/operator-contracts/src/') || file.startsWith('kernel/dependency-planner/src/') || file.startsWith('kernel/incremental-engine/src/') || file.startsWith('kernel/evaluation-scheduler/src/') || file.startsWith('kernel/spatial-domain/src/') || file.startsWith('kernel/temporal-domain/src/') || file.startsWith('kernel/operator-library/src/') || /^operators\/(cpu-reference|pixel-core|generators|filters|compositing|color|strokes)\/src\//.test(file) || (cli && (['scripts/headless.mjs','scripts/disk-frame-cache.mjs'].includes(file) || file.startsWith('products/photodope/desktop/src/core/')))) || !/\.(ts|mjs)$/.test(file)) throw new Error(`Headless dependency outside permitted core: ${file}`);
    visited.add(file);
    const source = ts.createSourceFile(file,fs.readFileSync(path.join(root,file),'utf8'),ts.ScriptTarget.Latest,true);
    function follow(spec) {
      if (spec.startsWith('node:') && isBuiltin(spec) && ['scripts/headless.mjs','scripts/disk-frame-cache.mjs'].includes(file) && cli) return;
      if (spec.startsWith('.')) return visit(rel(path.resolve(root,path.dirname(file),spec)));
      const name=spec.startsWith('@')?spec.split('/').slice(0,2).join('/'):spec.split('/')[0];
      const key=spec===name?'.':'.'+spec.slice(name.length);
      const pkg = packages.get(name);
      if (!pkg || typeof pkg.manifest.exports?.[key] !== 'string') throw new Error(`Headless external or non-public dependency: ${file} -> ${spec}`);
      visit(rel(path.resolve(root,pkg.dir,pkg.manifest.exports[key])));
    }
    const literal = n => n && (ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n));
    function walk(n) {
      if ((ts.isImportDeclaration(n)||ts.isExportDeclaration(n)) && n.moduleSpecifier) follow(n.moduleSpecifier.text);
      if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference) && n.moduleReference.expression) follow(n.moduleReference.expression.text);
      if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument) && literal(n.argument.literal)) follow(n.argument.literal.text);
      if (ts.isCallExpression(n) && (n.expression.kind===ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression)&&n.expression.text==='require'))) {
        if (!literal(n.arguments[0])) throw new Error(`Nonliteral import in ${file}`);
        follow(n.arguments[0].text);
      }
      ts.forEachChild(n,walk);
    }
    walk(source);
  }
  visit(entry);
  return visited.size;
}
console.log(`Headless architecture OK: ${closure('integration/headless/src/index.ts',false)} neutral modules; ${closure('scripts/headless.mjs',true)} CLI modules. No React, Flowfeel, product UI or external runtime dependency in either import closure.`);
