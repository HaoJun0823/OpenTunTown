import { execFileSync } from 'node:child_process';
import { readFileSync,writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=mkdtempSync(path.join(tmpdir(),'tuntown-viewer-'));
try {
  const file=path.join(temp,'viewer.js');
  execFileSync(process.execPath,[path.join(root,'node_modules/typescript/bin/tsc'),
    '--strict','--skipLibCheck','--target','ES2022','--module','System','--outFile',file,
    '--rootDir',path.join(root,'src'),'--lib','ES2022,DOM,DOM.Iterable',
    path.join(root,'src/viewer/main.ts')],{stdio:'inherit',cwd:root});
  const loader = "\nconst System = (() => {\n  const registry = new Map();\n  return {\n    register(id, deps, declare) { registry.set(id,{deps,declare,exports:{},state:0}); },\n    import(id) {\n      const m=registry.get(id);\n      if(!m) throw new Error('Missing module '+id);\n      if(m.state===2)return m.exports;\n      if(m.state===1)throw new Error('Circular module '+id);\n      m.state=1;\n      const instance=m.declare((key,value)=>{\n        if(typeof key==='object')Object.assign(m.exports,key);else m.exports[key]=value;\n        return value;\n      },{id});\n      m.deps.forEach((dep,i)=>instance.setters[i]?.(System.import(dep)));\n      instance.execute();m.state=2;return m.exports;\n    }\n  };\n})();\n";
  const template=readFileSync(path.join(root,'resource-viewer.html'),'utf8');
  const marker='<script type="module" src="/src/viewer/main.ts"></script>';
  if(!template.includes(marker))throw new Error('Missing viewer template marker');
  const code=readFileSync(file,'utf8').replaceAll('</script','<\\/script');
  const html=template.replace(marker,()=>'<script>\n'+loader+'\n'+code+'\nSystem.import("viewer/main");\n</script>');
  const output=process.argv[2]||path.join(root,'OpenTunTown-resource-viewer.html');
  writeFileSync(output,html);
  console.log('Wrote '+output);
} finally {rmSync(temp,{recursive:true,force:true});}
