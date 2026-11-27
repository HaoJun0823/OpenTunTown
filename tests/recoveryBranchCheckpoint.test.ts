import {describe,it,expect} from 'vitest';
import {replayDefeatBattle} from '../src/compat/campaign/save/RecoveryBranchCheckpoint.js';
import type {BattleReplayCommand} from '../src/core/battle/BattleSettlement.js';
import type {BattleCatalog} from '../src/core/battle/BattleCatalog.js';
import type {BattlePartyInput} from '../src/core/battle/BattleRuntime.js';
import type {SceneEntry} from '../src/core/scene/SceneCatalog.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import {ContinuousCampaign,type CampaignResources} from '../src/compat/campaign/save/ContinuousCampaign.js';
const replay=(commands:BattleReplayCommand[])=>replayDefeatBattle(commands,{} as BattleCatalog,{} as SceneEntry,{} as BattlePartyInput,new Uint8Array(),{} as ItemCatalog);
describe('Recovery journal input bounds',()=>{
 it('rejects empty, overlong and nonordinary commands before reading game resources',()=>{
   expect(()=>replay([])).toThrow();
   expect(()=>replay(Array.from({length:129},()=>({kind:'party',source:'P0',target:'E0'})))).toThrow();
   expect(()=>replay([{kind:'teleport',source:'P0',target:'E0'} as unknown as BattleReplayCommand])).toThrow();
   expect(()=>replay([{kind:'party',source:'P9',target:'E0'}])).toThrow();
 });
 it('rejects an unknown journal format or missing original battle resources',()=>{
   expect(()=>ContinuousCampaign.restoreRecoveryBranch('{}',{} as CampaignResources)).toThrow();
   const res={randomStream:new Uint8Array(4),battleCatalog:{}} as CampaignResources;
   expect(()=>ContinuousCampaign.restoreRecoveryBranch(JSON.stringify({format:'OpenTunTown-checkpoint',version:3}),res)).toThrow();
   expect(()=>ContinuousCampaign.restoreRecoveryBranch(JSON.stringify({format:'OpenTunTown-recovery-branch',version:1,operations:[]}),res)).toThrow();
 });
});
