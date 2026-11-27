import {describe,it,expect} from 'vitest';
import {MUSEUM_ACTORS} from '../src/compat/campaign/save/MuseumPointer.js';
import {pickOriginalActor} from '../src/core/scene/OriginalActorPointer.js';
describe('Museum pointer identity and overlap',()=>{
 it('retains separate logical story ID, actual animation and drawn sprite',()=>{
   expect(MUSEUM_ACTORS.map(a=>[a.slot,a.id,a.ref,a.animation,a.sprite,a.chapter,a.entry])).toEqual([
    [6,370,463,78,370,4,0x5752],[7,1039,464,1285,1039,4,0x5a26],[10,7114,313,2267,65,2,0x8de7]
   ]);
 });
 it('resolves overlapping original expanded rectangles by slot order',()=>{
   const boxes=[{slot:6,x:214,y:115,width:40,height:64},{slot:7,x:196,y:115,width:32,height:64},{slot:10,x:178,y:130,width:32,height:48}];
   expect(pickOriginalActor(boxes,239,135)).toBe(6);
   expect(pickOriginalActor(boxes,195,122)).toBe(7);
   expect(pickOriginalActor(boxes,175,145)).toBe(10);
   expect(pickOriginalActor(boxes,210,140)).toBe(6);
   expect(pickOriginalActor(boxes,190,145)).toBe(7);
   expect(pickOriginalActor(boxes,20,20)).toBe(undefined);
 });
});
