import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { assertEdge, layer } from './policy.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = p => JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const posix = p => p.split(path.sep).join('/');
const rel = p => posix(path.relative(root,p));
const rootManifest = read('package.json');
const groups = ['kernel','operators','shared','integration','products','examples'];
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e => {
    if (['node_modules','target','dist','.git'].includes(e.name)) return [];
    const p = path.join(dir,e.name);
    return e.isDirectory() ? walk(p) : e.isFile() ? [p] : [];
  });
}
const discovered = groups.flatMap(g=>walk(path.join(root,g))).filter(p=>path.basename(p)==='package.json').map(p=>rel(path.dirname(p))).sort();
if (JSON.stringify(discovered)!==JSON.stringify([...rootManifest.workspaces].sort())) throw new Error('Workspace manifests and root workspaces differ. Register every package explicitly.');
const packages = [{dir:'.',manifest:rootManifest}, ...discovered.map(dir=>({dir,manifest:read(`${dir}/package.json`)}))];
const byName = new Map(packages.map(p=>[p.manifest.name,p]));
if (byName.size!==packages.length) throw new Error('Duplicate package names');
function declared(p) {return {...p.manifest.dependencies,...p.manifest.devDependencies,...p.manifest.peerDependencies,...p.manifest.optionalDependencies};}
for (const p of packages) {
  layer(p.dir);
  for (const [name,version] of Object.entries(declared(p))) {
    const target=byName.get(name);
    if (target) {assertEdge(p.dir,target.dir);if(version!==target.manifest.version) throw new Error(`Internal dependency must pin exact workspace version: ${p.dir} -> ${name}`);}
    else if (name.startsWith('@graphics/')||name.startsWith('@photodope/')) throw new Error(`Unknown internal package: ${name}`);
    else if (/^(file:|link:|workspace:)/.test(version)) throw new Error(`Unregistered local dependency: ${name}`);
  }
}
const owner = file => packages.filter(p=>p.dir!=='.'&&(file===p.dir||file.startsWith(p.dir+'/'))).sort((a,b)=>b.dir.length-a.dir.length)[0];
function checkImport(p,file,spec) {
  if (spec.startsWith('.')) {
    const dest=rel(path.resolve(root,path.dirname(file),spec));
    const target=owner(dest);
    if (p.dir==='.' ? !(dest==='src'||dest.startsWith('src/')) : target!==p) throw new Error(`${file}: cross-package relative import ${spec}; use a public export`);
    return;
  }
  if (spec.startsWith('/')||spec.startsWith('#')||spec.includes('\\')) throw new Error(`${file}: unsupported import ${spec}`);
  const parts=spec.split('/'), name=parts.slice(0,spec.startsWith('@')?2:1).join('/');
  if (!Object.hasOwn(declared(p),name)) throw new Error(`${file}: undeclared dependency ${name}`);
  const target=byName.get(name);
  if (target) {
    assertEdge(p.dir,target.dir);
    const sub=spec===name?'.':'.'+spec.slice(name.length);
    if (!Object.hasOwn(target.manifest.exports??{},sub)) throw new Error(`${file}: non-public export ${spec}`);
  }
}
let checked=0;
const files=[...walk(path.join(root,'src')),...groups.flatMap(g=>walk(path.join(root,g)))].filter(f=>/\.(?:[cm]?[jt]s|[jt]sx|css)$/.test(f));
for (const abs of files) {
  const file=rel(abs), p=owner(file)??(file.startsWith('src/')?packages[0]:null);
  if (!p) throw new Error(`Source outside a registered package: ${file}`);
  const source=fs.readFileSync(abs,'utf8');
  if (file.endsWith('.css')) {
    for(const m of source.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/g)) checkImport(p,file,m[1]);
  } else {
    const sf=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
    const literal=n=>n&&(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n));
    function visit(n) {
      if ((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier) checkImport(p,file,n.moduleSpecifier.text);
      if (ts.isImportEqualsDeclaration(n)&&ts.isExternalModuleReference(n.moduleReference)&&n.moduleReference.expression) checkImport(p,file,n.moduleReference.expression.text);
      if (ts.isImportTypeNode(n)&&ts.isLiteralTypeNode(n.argument)&&literal(n.argument.literal)) checkImport(p,file,n.argument.literal.text);
      if (ts.isCallExpression(n)&&(n.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(n.expression)&&n.expression.text==='require'))) {
        if (!literal(n.arguments[0])) throw new Error(`${file}: nonliteral dynamic import/require`);
        checkImport(p,file,n.arguments[0].text);
      }
      ts.forEachChild(n,visit);
    }
    visit(sf);
  }
  checked++;
}
console.log(`JS/TS boundaries OK: ${packages.length} packages, ${checked} source/style files.`);
