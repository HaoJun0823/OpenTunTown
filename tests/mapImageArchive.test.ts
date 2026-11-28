import {describe,it,expect} from 'vitest';
import {MapImageArchive} from '../src/core/graphics/MapImageArchive.js';
function fixture(){
  const t=new Uint8Array(4+3*64+864),tv=new DataView(t.buffer);
  tv.setUint32(0,3,true);t.fill(7,4+64,4+128);t.fill(8,4+128,4+192);
  t.fill(31,4+192,4+192+768);
  const stride=4008,terminal=12+2*stride,g=new Uint8Array(terminal+14),v=new DataView(g.buffer);
  [12,12+stride,terminal].forEach((n,i)=>v.setUint32(i*4,n,true));
  for(let i=0;i<2;i++){
    const p=12+i*stride;v.setUint32(p,25,true);v.setUint32(p+4,40,true);
    for(let j=0;j<1000;j++)v.setUint32(p+8+4*j,i+1,true);
  }
  v.setUint32(terminal,0xffffffff,true);
  return {t,g,v};
}
describe('Bounded CHNA map image archive',()=>{
  it('renders two distinct complete indexed frames from the original grid layout',()=>{
    const {t,g}=fixture(),a=new MapImageArchive(t,g);
    expect(a.count).toBe(2);expect(a.frame(0).length).toBe(64000);
    expect(a.frame(0).every(n=>n===7)).toBe(true);
    expect(a.frame(1).every(n=>n===8)).toBe(true);
  });
  it('returns independent frame and palette views',()=>{
    const {t,g}=fixture(),a=new MapImageArchive(t,g);
    a.frame(0).fill(99);a.palette6.fill(0);
    expect(a.frame(0)[0]).toBe(7);expect(a.palette6[0]).toBe(31);
  });
  it('rejects empty, fractional, negative and overflowing draw ranges',()=>{
    const {t,g}=fixture(),a=new MapImageArchive(t,g);
    a.range(0,2);expect(()=>a.range(0,0)).toThrow();expect(()=>a.range(-1,1)).toThrow();
    expect(()=>a.range(0,3)).toThrow();expect(()=>a.frame(2)).toThrow();
    expect(()=>a.frame(.5)).toThrow();
  });
  it('rejects ordinary grid flags, zero cells and out-of-range tile IDs',()=>{
    for(const cell of [0,3,0x04000001,0x40000001]){
      const {t,g,v}=fixture();v.setUint32(20,cell,true);
      expect(()=>new MapImageArchive(t,g)).toThrow('Unsupported original map image grid');
    }
  });
  it('rejects non-screen grids and invalid VGA data',()=>{
    const {t,g,v}=fixture();v.setUint32(12,20,true);v.setUint32(16,50,true);
    expect(()=>new MapImageArchive(t,g)).toThrow('Unsupported original map image grid');
    const f=fixture();f.t[4+3*64]=64;expect(()=>new MapImageArchive(f.t,f.g)).toThrow();
  });
});
