import type {SceneEntry} from '../scene/SceneCatalog.js';
export const BATTLE_ONE_SAVED_SCENE=498;
export const BATTLE_ONE_SOURCE_SCENE=200;
export const BATTLE_ONE_HEADER=58358;
export const BATTLE_ONE_LEGACY_SCENE=78;
export type BattleOneKey='78/1'|'498/1';
export function battleOneKey(sceneId:number):BattleOneKey|undefined{
  return sceneId===78?'78/1':sceneId===498?'498/1':undefined;
}
export function battleOneSlots(sceneId:number,continuous=false):readonly [number,number]{
  if(sceneId===78)return [34,35];
  if(sceneId===498||continuous&&sceneId===202)return [48,49];
  throw new Error('Unsupported battle-1 commit scene');
}
export function verifyBattleOneScene(entry:SceneEntry,continuous=false){
  const slots=battleOneSlots(entry.id,continuous);
  if((entry.id===498||continuous&&entry.id===202)&&(entry.headerOffset!==BATTLE_ONE_HEADER||entry.headerByte14!==2))
    throw new Error('Saved battle scene header differs from original CHS');
  if(entry.entities.records[slots[0]]?.field00!==465||entry.entities.records[slots[1]]?.field00!==466)
    throw new Error('Original battle-1 scene binding mismatch');
  return slots;
}
