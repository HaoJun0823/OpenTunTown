import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};


const {world,script}=res.seedRoom(274);
const state={...world,activeChapter:1,pendingScript:{scene:274,slot:0,reference:40000,cause:'system'}};
const game=res.diagnosticRoom(274,true);game.state=state;game.script=script;game.openScript();
assert.equal(game.event.kind,'battle');assert.deepEqual(game.event.interlude,{counter:600,reference:1013});
const b=game.beginBattle();b.enableNativeFrames();
assert.equal(b.advance(100),1);
while(b.battlePresentationEvent)game.advance();
assert.equal(b.timedBattleStatus.state.counter,599);
let rounds=0;
while(!b.snapshot.outcome&&rounds++<500){
 const s=b.snapshot;
 if(s.ready.party){const a=s.enemies.filter(x=>x.active&&x.entityType!==3&&x.hp>0&&!(x.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];assert(a);b.scriptedAttack(a.key);b.complete();}
 else if(s.ready.enemy){const t=b.scriptedEnemy(true,true);assert.equal(t.kind,'action',JSON.stringify(t));b.complete();}
 else assert(b.advance(200)>0);
}
const r=b.result(),status=b.timedBattleStatus;
assert.equal(r.outcome,1);
assert.equal(status.innerFrames,0);assert.equal(status.commands,0);
assert(status.state.counter>2);assert.equal(status.state.counter,600-status.tick);
game.resumeBattle();let n=0;
while(game.phase==='script'&&n++<500)game.advance(game.event.kind==='choice'?0:undefined);
assert.equal(game.phase,'field',game.reason);assert(game.committedScript.flags.includes(56));
console.log(JSON.stringify({outcome:r.outcome,ticks:b.snapshot.ticks,actions:r.actions,remaining:status.state.counter,
 tutorial:true,flag56:true,committed:true,inventory:game.committedScript.inventory}));
