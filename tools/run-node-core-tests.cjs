// Offline fallback for the synchronous core tests when Rollup's native
// platform dependency is absent. The regular test command remains Vitest.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const ts=require('typescript'),root=path.resolve(__dirname,'..');
const out=fs.mkdtempSync(path.join(os.tmpdir(),'ott-core-tests-'));
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
try {
 fs.writeFileSync(path.join(out,'package.json'),'{"type":"module"}');
 const shim=path.join(out,'node_modules','vitest');fs.mkdirSync(shim,{recursive:true});
 fs.writeFileSync(path.join(shim,'package.json'),'{"type":"module","exports":"./index.js"}');
 fs.writeFileSync(path.join(shim,'index.js'),`
 import assert from 'node:assert/strict';
 export {describe,it} from 'node:test';
 export function expect(actual){
   function make(neg=false){
     function check(fn){
       if(!neg){fn();return;}
       let failed=false;try{fn();}catch(e){if(!(e instanceof assert.AssertionError))throw e;failed=true;}
       assert.ok(failed,'Negated expectation unexpectedly passed');
     }
     return {get not(){return make(!neg);},
       toBe(expected){check(()=>assert.strictEqual(actual,expected));},
       toEqual(expected){check(()=>assert.deepStrictEqual(actual,expected));},
       toBeNull(){check(()=>assert.strictEqual(actual,null));},
       toThrow(expected){
         check(()=>{assert.equal(typeof actual,'function');let error,threw=false;
           try{actual();}catch(e){threw=true;error=e;}assert.ok(threw,'Expected function to throw');
           if(typeof expected==='string')assert.ok(String(error?.message??error).includes(expected));
           else if(expected instanceof RegExp)assert.match(String(error?.message??error),expected);
           else if(typeof expected==='function')assert.ok(error instanceof expected);
           else assert.equal(expected,undefined,'Unsupported toThrow expectation');
         });
       }};
   }
   return make();
 }
 `);
 const sources=[...walk(path.join(root,'src')), ...walk(path.join(root,'tests'))].filter(p=>p.endsWith('.ts')&&!p.endsWith('.d.ts'));
 for(const file of sources){
   const dest=path.join(out,path.relative(root,file).replace(/\.ts$/,'.js'));
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   const r=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,reportDiagnostics:true,
     compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,verbatimModuleSyntax:true}});
   const errors=r.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error)??[];
   if(errors.length)throw new Error(ts.formatDiagnosticsWithColorAndContext(errors,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>root,getNewLine:()=>os.EOL}));
   fs.writeFileSync(dest,r.outputText);
 }
 const files=walk(path.join(out,'tests')).filter(f=>f.endsWith('.test.js')).sort();
 if(!files.length)throw new Error('No tests discovered');
 const r=cp.spawnSync(process.execPath,['--test',...files],{stdio:'inherit',cwd:root});
 process.exitCode=r.status??1;
}finally{fs.rmSync(out,{recursive:true,force:true});}
