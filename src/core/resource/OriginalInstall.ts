/** Paths in one original game installation. Never extract to a filesystem. */
export const REQUIRED_INSTALL_PATHS=['MAPA.EXE','MAPZ.EXE','MAP/SMMAP.LSK','WSK/WSK.LSK'] as const;
export interface InstallEntry<T>{path:string;value:T}
export function normalizedInstallPath(path:string):string{
  const parts=path.replaceAll('\\','/').split('/');
  if(!path||path.includes('\0')||parts.some(p=>!p||p==='.'||p==='..'||p.includes(':')))
    throw new Error('Invalid installation path: '+path);
  return parts.join('/').toUpperCase();
}
export interface OriginalInstallOptions{allMovies?:boolean;excludeSaves?:boolean;includeMenu2?:boolean}
function selectedName(relative:string,options:OriginalInstallOptions):string|undefined{
  if(REQUIRED_INSTALL_PATHS.includes(relative as typeof REQUIRED_INSTALL_PATHS[number]))
    return relative.split('/').at(-1);
  if(/^MVE\/S\d{4}\.PCX$/.test(relative)||/^DEMO\/[A-Z0-9_]{1,8}\.PCX$/.test(relative))return relative;
  if(relative==='WSK/MENU.WSK')return 'MENU.WSK';
  if(options.includeMenu2&&relative==='WSK/MENU2.WSK')return 'MENU2.WSK';
  if(relative==='WAV/WAV.LSK')return 'WAV.LSK';
  if(relative==='XMI/XMI.LSK')return 'XMI.LSK';
  if(relative==="MVE/V0003.LSK"||relative==="MVE/V0004.LSK"||options.allMovies&&/^MVE\/V\d{4}\.LSK$/.test(relative))return relative.slice(4);
  if(/^(CHNA[0-9A-Z]\.EXE|CHAIN\.DSK|MAPWA?\.EXE|ORC\.EXE|TUNTOWN\.EXE)$/.test(relative))return relative;
  if(!options.excludeSaves&&/^SAVE\/(SM|MA)\d+\.SAV$/.test(relative))return relative.slice(5);
}
/** Reject incomplete/ambiguous roots and duplicate relevant paths rather
 * than mixing CHS/CHT or stale resources from a previous installation. */
export function selectOriginalInstall<T>(entries:readonly InstallEntry<T>[],options:OriginalInstallOptions={}){
  const byPath=new Map<string,InstallEntry<T>[]>();
  for(const entry of entries){
    const path=normalizedInstallPath(entry.path);
    const items=byPath.get(path)??[];items.push(entry);byPath.set(path,items);
  }
  const candidates=[...byPath.keys()].filter(p=>p==='MAPA.EXE'||p.endsWith('/MAPA.EXE')).map(p=>p.slice(0,-8));
  const roots=candidates.filter(root=>REQUIRED_INSTALL_PATHS.every(path=>byPath.has(root+path)));
  if(roots.length!==1)throw new Error(roots.length?'Multiple complete game installations; select just one TunTown folder/ZIP':'No complete game installation: need MAPA.EXE, MAPZ.EXE, MAP/SMMAP.LSK and WSK/WSK.LSK under the same root');
  const root=roots[0],files:{name:string;path:string;value:T}[]=[];
  for(const [path,matches] of byPath){
    if(!path.startsWith(root))continue;
    const name=selectedName(path.slice(root.length),options);
    if(!name)continue;
    if(matches.length!==1)throw new Error('Duplicate installation resource: '+path);
    files.push({name,path:matches[0].path,value:matches[0].value});
  }
  return {root,files:files.sort((a,b)=>a.name.localeCompare(b.name))};
}
