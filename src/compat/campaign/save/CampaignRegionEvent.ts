import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot,SceneCaption} from '../../../core/scene/SceneWorld.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {CampaignScriptSession,type CampaignScriptResources} from './CampaignScriptSession.js';

/** Existing V30–33 verified synchronous region policies. The VM result,
 * not a pre-seeded flag, is committed. Entry-order and portal handling
 * remain with the outer movement transaction. */
export function runCampaignRegion(base:SceneScriptSnapshot,state:ScriptState,id:number,grid:TileGrid,
 res:CampaignScriptResources,captions:SceneCaption[]){
 const session=new CampaignScriptSession(base,state,{kind:'region',reference:id},grid,res);
 const result=[262,138].includes(id)?session.finishSignUpdate():session.finishInstant(),end=result.snapshot;
 const flags=new Set(state.flags);
 if(id===263||id===139)flags.delete(727);
 if(id===262||id===138)flags.add(727);
 if(id===1483){flags.delete(1077);flags.add(1078);}
 if(id===242||id===1482)flags.add(1077);
 if(id===1481){flags.delete(1078);flags.add(1077);}
 if(id===1480)flags.add(1078);
 if(JSON.stringify(result.state)!==JSON.stringify({...state,flags:[...flags].sort((a,b)=>a-b)}))
   throw new Error('Unexpected campaign region state mutation');
 if(id===1483||id===1481||[263,264,139,140].includes(id))captions=[];
 if((id===262||id===138)&&!state.flags.includes(727))captions=structuredClone(end.captions??[]);
 if(id===242||id===1482||id===1480)captions=structuredClone(end.captions??[]);
 return {state:cloneScriptState(result.state),snapshot:{...base,world:end.world.fork(),
   cinematicCamera:end.cinematicCamera??base.cinematicCamera},captions,trace:result.trace};
}
