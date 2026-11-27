import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {readDosPair,readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {makeCheckpoint,restoreCheckpoint,fingerprint} from '../.lsk-check/src/core/save/WebCheckpoint.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/verify-save.mjs <TunTown>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const original=new SceneCatalog(read('MAPA.EXE')),sm=read('SAVE/SM0.SAV'),ma=read('SAVE/MA0.SAV');
const {save,catalog}=readDosPair(sm,ma,original);
assert.equal(save.sceneId,498);assert.equal(save.state.money,500);
assert.deepEqual(save.state.recordIds,[62]);assert.deepEqual(save.state.variables.slice(0,2),[150,39]);
assert.equal(save.state.inventory.length,12);assert.equal(save.state.flags.length,54);
assert.equal(save.party.length,1);assert.equal(save.party[0].id,1);assert.equal(save.followers.length,1);
assert.equal(save.entities.length,88);
const e=catalog.entry(save.sceneId),maps=new LskArchive(read('MAP/SMMAP.LSK')),m=loadSceneMap(maps,e);
const player={...offsetToTile(m.grid,save.party[0].positionOffset),direction:save.party[0].direction,animation:save.party[0].animation};
const wsk=new LskArchive(read('WSK/WSK.LSK')),sprite=save.party[0];
const frame=new SpriteArchive(wsk.decode(sprite.spriteId)).frame(sprite.frameWord&0x3ff);
assert.equal(sprite.spriteId,1);assert.equal(sprite.frameWord,0x800e);
let changed=0;
for(const id of catalog.ids){
  if(JSON.stringify(catalog.entry(id).entities)!==JSON.stringify(original.entry(id).entities))changed++;
}
const world=new SceneWorld(catalog);
world.editHeader(e.headerOffset).records[16].field14=123;
const source=fingerprint(ma);
const checkpoint=makeCheckpoint(source,world,e.id,player,save.state),text=JSON.stringify(checkpoint);
const restored=restoreCheckpoint(text,source,catalog);
assert.deepEqual(restored.state,save.state);assert.deepEqual(restored.player,player);
assert.equal(restored.world.entry(498).entities.records[16].field14,123);
assert.throws(()=>restoreCheckpoint(text,'other',catalog));
assert.throws(()=>readDosState(sm.subarray(1)));
const bad=JSON.parse(text);bad.edits[0].records[0].field08=256;
assert.throws(()=>restoreCheckpoint(JSON.stringify(bad),source,catalog));
console.log(JSON.stringify({scene:save.sceneId,name:save.sceneName,player,party:save.party,followers:save.followers,
  runtimeEntities:save.entities.length,money:save.state.money,recordIds:save.state.recordIds,
  flags:save.state.flags.length,variables:save.state.variables,inventory:save.state.inventory,
  inventorySlots:save.inventorySlots,recordSlots:save.recordSlots,
  entries:catalog.ids.length,entryWeightedEntityDifferences:changed,
  checkpointRoundTrip:true,malformedInputsRejected:3},null,2));
