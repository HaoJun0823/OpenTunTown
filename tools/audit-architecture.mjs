import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
const root=fileURLToPath(new URL('../',import.meta.url));
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const rel=f=>path.relative(root,f).split(path.sep).join('/');
const files=walk(path.join(root,'src')).filter(f=>f.endsWith('.ts'));
const counts={},violations=[],edges={};let imports=0;
const layer=n=>n.startsWith('src/core/')?'core':n.startsWith('src/compat/')?'compat':'frontend';
for(const file of files){
 const n=rel(file),from=layer(n);counts[from]=(counts[from]??0)+1;
 const sf=ts.createSourceFile(n,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
 const check=node=>{
   if(!node||!ts.isStringLiteralLike(node))return;
   imports++;
   const spec=node.text,isLocal=spec.startsWith('.');
   const target=isLocal?rel(path.resolve(path.dirname(file),spec)):spec;
   const to=isLocal?layer(target):'external';
   const edge=from+' -> '+to;edges[edge]=(edges[edge]??0)+1;
   if(from==='core'&&to!=='core'||from==='compat'&&to!=='core'&&to!=='compat')
     violations.push({file:n,import:spec,target,reason:'Forbidden engine/compat dependency'});
   if(isLocal){
     const p=path.resolve(path.dirname(file),spec);
     if(![p,p.replace(/\.js$/,'.ts'),p+'.ts',path.join(p,'index.ts')].some(x=>fs.existsSync(x)))
       violations.push({file:n,import:spec,target,reason:'Missing local module'});
   }
 };
 const visit=node=>{
   if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node))check(node.moduleSpecifier);
   else if(ts.isImportTypeNode(node)&&ts.isLiteralTypeNode(node.argument))check(node.argument.literal);
   else if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||ts.isIdentifier(node.expression)&&node.expression.text==='require'))check(node.arguments[0]);
   ts.forEachChild(node,visit);
 };
 visit(sf);
}
const report={scope:'Static module dependency directions, not full semantic generality or DOM-global proof',counts,imports,edges,violations};
console.log(JSON.stringify(report,null,2));
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
if(violations.length)process.exitCode=1;
