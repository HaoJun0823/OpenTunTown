import {readOriginalLeData} from '../resource/OriginalLeData.js';
export interface OriginalRowDisplacement{offsets:number[];initialPhase:number}
export interface RowRasterExtent{width:number;height:number;format:'raw'|'MT'}
/** DS:5B31/5B49/5B61 are byte offsets into DS:5375.
 * 22808..22824 restores the same start/limit as the initialized
 * EXE. Read the actual table, not a synthetic sine wave. */
export function readOriginalRowDisplacement(exe:Uint8Array):OriginalRowDisplacement{
 const word=(a:number)=>new DataView(readOriginalLeData(exe,a,4).buffer).getUint32(0,true);
 const cursor=word(0x55b31),limit=word(0x55b49),start=word(0x55b61);
 if(start%4||limit%4||cursor%4||start>=limit||cursor<start||cursor>limit||limit>=0x5b31-0x5375)
   throw new Error('Invalid native row displacement table registers');
 const bytes=readOriginalLeData(exe,0x55375+start,limit-start+4),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 return {offsets:Array.from({length:bytes.length/4},(_,i)=>v.getInt32(i*4,true)),initialPhase:(cursor-start)/4};
}
/** 2B97E: only a visible MT draw advances the shared phase.
 * Initial vertical clipping advances the source, NOT the wave
 * position. Each visible row advances the local wave index.
 * After the whole draw the global index advances just once. */
export function planOriginalRowDisplacement(frame:RowRasterExtent,left:number,top:number,width:number,height:number,
 wave:OriginalRowDisplacement,phase:number){
 const last=wave.offsets.length-1;
 if(!Number.isInteger(phase)||phase<0||phase>last||last<1||wave.offsets.some(x=>!Number.isSafeInteger(x))||
    ![frame.width,frame.height,left,top,width,height].every(Number.isSafeInteger)||width<1||height<1||frame.width<1||frame.height<1)
   throw new Error('Invalid native row displacement draw');
 const firstY=Math.max(0,-top),endY=Math.min(frame.height,height-top),shifts:number[]=[];
 if(frame.format!=='MT'||left>=width||left+frame.width<=0||firstY>=endY)return {firstY,shifts,nextPhase:phase};
 let row=phase;
 for(let y=firstY;y<endY;y++){shifts.push(wave.offsets[row]);row++;if(row>=last)row=0;}
 return {firstY,shifts,nextPhase:phase===last?0:phase+1};
}
