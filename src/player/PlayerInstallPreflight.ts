/** Check selected original resources before allocating ArrayBuffers.
 * Match the ZIP import's limits for folder imports as well. */
export function checkPlayerInstall(files:readonly {name:string;blob:{size:number}}[]){
 const names=new Set(files.map(f=>f.name));
 const required=['TUNTOWN.EXE','MAPA.EXE','MAPZ.EXE','MAPW.EXE','MAPWA.EXE','ORC.EXE','SMMAP.LSK','WSK.LSK','CHNA1.EXE','CHNA2.EXE'];
 const missing=required.filter(n=>!names.has(n));
 if(missing.length)throw new Error('游戏目录不完整，缺少 '+missing.join('、')+'。请选择完整 TunTown 原版安装目录。');
 if(names.size!==files.length)throw new Error('游戏资源存在重复文件');
 let total=0;
 for(const f of files){
   if(!Number.isSafeInteger(f.blob.size)||f.blob.size<0||f.blob.size>128*1024*1024)
     throw new Error('单个游戏资源超过128 MiB或大小无效：'+f.name);
   total+=f.blob.size;
 }
 if(total>192*1024*1024)throw new Error('所选游戏资源超过192 MiB，请选择单一原版安装目录。');
}
