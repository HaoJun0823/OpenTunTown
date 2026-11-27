export interface CameraPoint{x:number;y:number}
export interface CinematicCameraState extends CameraPoint{targetX:number;targetY:number;frame:number}
export class CinematicCamera{
  private state:CinematicCameraState;
  constructor(start:CameraPoint,private readonly bounds:CameraPoint){
    this.check('x',start.x);this.check('y',start.y);
    this.state={...start,targetX:start.x,targetY:start.y,frame:0};
  }
  static restore(s:CinematicCameraState,bounds:CameraPoint){
    const c=new CinematicCamera(s,bounds);c.target('x',s.targetX);c.target('y',s.targetY);
    if(!Number.isSafeInteger(s.frame)||s.frame<0)throw new Error('Invalid camera frame');
    c.state.frame=s.frame;return c;
  }
  private check(axis:'x'|'y',value:number){
    if(!Number.isSafeInteger(value)||value<0||value>this.bounds[axis])throw new Error('Cinematic camera target outside map: '+axis+'='+value);
  }
  target(axis:'x'|'y',value:number){
    this.check(axis,value);
    if(axis==='x')this.state.targetX=value;else this.state.targetY=value;
  }
  /** @1F41F: signed relative camera update, each axis independently
   * rejected if outside the original viewport range. The original call
   * presents a frame immediately, without the actor-update scheduler. */
  shift(dx:number,dy:number){
    if(!Number.isSafeInteger(dx)||!Number.isSafeInteger(dy)||dx< -32768||dx>32767||dy< -32768||dy>32767)
      throw new Error('Invalid signed camera displacement');
    const x=this.state.x+dx,y=this.state.y+dy;
    if(dx!==0&&x>=0&&x<this.bounds.x){this.state.x=x;this.state.targetX=x;}
    if(dy!==0&&y>=0&&y<this.bounds.y){this.state.y=y;this.state.targetY=y;}
    return this.snapshot;
  }
  /** @1F573/1F5A6 queue an axis target. @11B27/@11B0D
   * advance at most one grid cell per axis per explicit update. */
  advance(){
    this.state.x+=Math.sign(this.state.targetX-this.state.x);
    this.state.y+=Math.sign(this.state.targetY-this.state.y);
    this.state.frame++;return this.snapshot;
  }
  get snapshot():CinematicCameraState{return {...this.state};}
}
