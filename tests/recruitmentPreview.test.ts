import {describe,it,expect} from 'vitest';
import {recruitRice,type RecruitmentContext} from '../src/core/scene/RecruitmentPreview.js';
import type {EntityRecord,EntitySection} from '../src/core/scene/EntityRecords.js';
import type {AnimationCatalog,AnimationCursor} from '../src/core/scene/Animation.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const empty=():EntityRecord=>({field00:0,field02:0,signed04:0,signed05:0,field06:0,field08:3,field09:0,field10:0,field11:0,field12:0,field14:0,field16:0,field18:0,field20:0});
function fixture(){
  const section:EntitySection={prefixValues:Array(27).fill(20),records:Array.from({length:27},empty),nextOffset:0};
  section.records[26]={...empty(),field00:435,field08:0,field16:247,field10:6,field06:0x401};
  section.prefixValues[26]=28;
  const frame={spriteId:435,frameIndex:18,frameWord:18,flipX:false,offsetX:-7,offsetY:-21,
    tileOffsetX:0,tileOffsetY:0,footprintWidth:4,footprintHeight:1};
  const cursor:AnimationCursor={id:247,direction:6,party:false,start:0,nextOffset:12,steps:1,flags:0,cycleEnd:false,frame};
  const animations={begin:(_id:number,direction:number)=>({cursor:{...cursor,direction},sounds:[],skippedBattleWords:[],commands:[]})} as unknown as AnimationCatalog;
  const recruitment:RecruitmentContext={profile:{entityId:435,level:1,experience:0,field6D871:202,field6D8AD:2,hp:19,maxHp:19,mp:5,maxMp:5,
    base:[6,4,20],calculated:[6,4,20],equipment:[6,6,6,6],actionId:1,effectMask:0},skillSlots:Array(10).fill(0)};
  const grid={width:12,height:6,dataOffset:20,cells:new Uint32Array(72)} as TileGrid;
  return {section,cursor,animations,recruitment,grid};
}
describe('Original bounded Rice slot allocation',()=>{
  it('creates slot0 type17 with its own copy of original attributes, without changing the input section',()=>{
    const f=fixture(),r=recruitRice(f.section,f.recruitment,381,f.cursor,2,f.grid,f.animations);
    expect(r.follower.slot).toBe(0);expect(r.follower.sourceIndex).toBe(26);expect(r.record.field08).toBe(17);
    expect(r.record.field00).toBe(435);expect(r.record.field10).toBe(0);expect(r.record.field16).toBe(247);
    expect(r.follower.positionOffset).toBe(28);expect(f.section.records[0].field00).toBe(0);
    r.follower.skillSlots[0]=11;r.follower.profile.base[0]=99;
    expect(f.recruitment.skillSlots[0]).toBe(0);expect(f.recruitment.profile.base[0]).toBe(6);
  });
  it('rejects an occupied roster or a hidden/nonmatching source',()=>{
    const f=fixture();f.section.records[1].field00=562;
    expect(()=>recruitRice(f.section,f.recruitment,381,f.cursor,2,f.grid,f.animations)).toThrow();
    f.section.records[1].field00=0;f.section.records[26].field08=3;
    expect(()=>recruitRice(f.section,f.recruitment,381,f.cursor,2,f.grid,f.animations)).toThrow();
  });
  it('rejects inconsistent numeric defaults, animation, behavior, or geometry',()=>{
    const f=fixture();
    expect(()=>recruitRice(f.section,f.recruitment,382,f.cursor,2,f.grid,f.animations)).toThrow();
    expect(()=>recruitRice(f.section,f.recruitment,381,{...f.cursor,id:242},2,f.grid,f.animations)).toThrow();
    f.recruitment.profile.hp=20;
    expect(()=>recruitRice(f.section,f.recruitment,381,f.cursor,2,f.grid,f.animations)).toThrow();
    f.recruitment.profile.hp=19;f.section.prefixValues[26]=20+11*4;
    expect(()=>recruitRice(f.section,f.recruitment,381,f.cursor,2,f.grid,f.animations)).toThrow();
  });
});
