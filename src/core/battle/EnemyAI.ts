import {OriginalRandom,type RandomDraw} from './OriginalRandom.js';

export interface EnemyStock {itemId:number;count:number}
export type StockGroup='first'|'second'|'recovery';
export interface EnemyAIProfile {
  hp:number;maxHp:number;nativeHpReset?:true;behaviorWord:number;normalAction:number;
  stocks:readonly EnemyStock[];
}
interface DecisionBase {draws:RandomDraw[];nextCursor:number;trace:string[]}
export type EnemyDecision=DecisionBase&(
  {kind:'normal';actionId:number}|
  {kind:'stock';group:StockGroup;index:number;itemId:number;before:number;after:number}|
  {kind:'retreat'|'delay';halveGauge:boolean}|
  {kind:'idle'}
);
/** @2F6C5..2F6FE: seven packed dwords: item ID in low word, count in high word.
 * Indices 0..2 -> 65B99 group, 3..4 -> 664F9 group, 5..6 -> 66B39 group. */
export function unpackEnemyStocks(rawDwords:readonly number[]):EnemyStock[]{
  if(rawDwords.length!==8||rawDwords.some(n=>!Number.isSafeInteger(n)||n<0||n>0xffffffff))
    throw new Error('Invalid ORC enemy stock words');
  return rawDwords.slice(1).map(n=>({itemId:n&65535,count:n>>>16}));
}
export function consumeEnemyStock(stocks:readonly EnemyStock[],decision:Extract<EnemyDecision,{kind:'stock'}>):EnemyStock[]{
  const slot=stocks[decision.index];
  if(!slot||slot.itemId!==decision.itemId||slot.count!==decision.before||slot.count<1||decision.after!==slot.count-1)
    throw new Error('Stale enemy stock selection');
  return stocks.map((s,i)=>i===decision.index?{...s,count:decision.after}:{...s});
}
/**
 * @352F7..35572, @35607. Eligible idle actor only. No animation, item
 * effects, target selection or state changes here. RNG fork preserves
 * the caller's cursor until the host accepts the decision.
 */
export function planEnemyAction(p:EnemyAIProfile,rng:OriginalRandom):EnemyDecision{
  if(!Number.isSafeInteger(p.hp)||!Number.isSafeInteger(p.maxHp)||p.hp<1||p.hp>0xffffffff||p.maxHp<1||!p.nativeHpReset&&p.hp>p.maxHp||p.maxHp>0xffffffff||
    !Number.isSafeInteger(p.behaviorWord)||p.behaviorWord<0||p.behaviorWord>0xffffffff||
    !Number.isSafeInteger(p.normalAction)||p.normalAction<0||p.normalAction>65535||
    p.stocks.length!==7||p.stocks.some(s=>!Number.isSafeInteger(s.count)||s.count<0||s.count>65535||
      !Number.isSafeInteger(s.itemId)||s.itemId<0||s.itemId>65535))throw new Error('Invalid enemy AI profile');
  const random=rng.fork(),draws:RandomDraw[]=[],trace:string[]=[];
  const draw=(n:number)=>{const d=random.draw(n);draws.push(d);return d.remainder;};
  const base=()=>({draws:draws.slice(),nextCursor:random.cursor,trace:trace.slice()});
  const pick=(group:StockGroup,start:number,length:number):EnemyDecision|undefined=>{
    for(let i=0;i<length;i++){
      const slot=p.stocks[start+i];
      if(!slot.count)continue;
      // @3562A: if ECX != 1 consume mod3. Odd remainder causes a
      // redundant test of the SAME already nonzero count at [ESI+2].
      // It does not advance to the next slot for immutable stock data.
      if(length-i!==1){
        const roll=draw(3);
        trace.push(`35607 ${group}: mod3=${roll}; first nonzero slot ${start+i}`);
      }
      trace.push(`355A4 ${group}: item ${slot.itemId}, ${slot.count} -> ${slot.count-1}`);
      return {...base(),kind:'stock',group,index:start+i,itemId:slot.itemId,before:slot.count,after:slot.count-1};
    }
    trace.push(`35607 ${group}: no available stock`);
  };
  const retreatRate=(p.behaviorWord>>>16)&255;
  let retreat=retreatRate>=10,halveGauge=false;
  if(retreat)trace.push('35387: retreat branch, byte >=10');
  else if(p.hp<=Math.floor(p.maxHp/3)){
    trace.push('353A5: HP <= floor(maxHP/3)');
    const healing=pick('recovery',5,2);
    if(healing)return healing;
    const roll=draw(10);
    retreat=roll<retreatRate;halveGauge=retreat;
    trace.push(`353F1 retreat roll ${roll} < ${retreatRate}: ${retreat}`);
  }
  if(retreat){
    const roll=draw(3);
    trace.push(`35440 retreat outcome roll ${roll}: ${roll===2?'exit':'delay'}`);
    return {...base(),kind:roll===2?'retreat':'delay',halveGauge};
  }
  const firstThreshold=p.behaviorWord&255,secondThreshold=(p.behaviorWord>>>8)&255;
  const r1=draw(10);
  trace.push(`35524 stock check ${r1} <= ${firstThreshold}`);
  if(r1<=firstThreshold){
    const r2=draw(10);
    trace.push(`3553F second group preference ${r2} < ${secondThreshold}`);
    if(r2>=secondThreshold){
      const first=pick('first',0,3);if(first)return first;
    }
    const second=pick('second',3,2);if(second)return second;
  }
  trace.push(`356AB normal action ${p.normalAction}`);
  return p.normalAction===0?{...base(),kind:'idle'}:{...base(),kind:'normal',actionId:p.normalAction};
}
