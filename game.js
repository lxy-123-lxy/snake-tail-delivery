import {COLS,ROWS,START,STATIONS,INTRO,DIR,open,key,ROADS} from './map.js';
export const CONFIG=Object.freeze({durationMs:180000,stepMs:245,crashMs:730,capacity:6,base:10,bonus:5,packagesPerType:3});
export const TYPES=Object.keys(STATIONS);
export const LABEL={blue:'蓝色',orange:'橙色'};
export const points=(count,c=CONFIG)=>count?count*c.base+(count-1)*c.bonus:0;
const same=(a,b)=>a.x===b.x&&a.y===b.y;
export function seeded(seed){
 return ()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296};
}
export class Delivery{
 constructor({seed=1,config=CONFIG}={}){
  this.c=config;this.rng=seeded(seed);this.score=0;this.delivered=0;this.maxBatch=0;this.crashes=0;this.skids=0;this.elapsed=0;this.moveAt=config.stepMs;this.end=false;this.crashUntil=0;this.packages=INTRO.map(x=>({...x}));this.resetSnake();
 }
 resetSnake(){this.head={...START};this.trail=[];this.cargo=[];this.direction='right';this.queued=null;}
 turn(dir){
  if(this.end||this.elapsed<this.crashUntil||this.queued||!Object.hasOwn(DIR,dir)||dir===this.direction)return false;
  if(this.cargo.length&&DIR[dir][0]===-DIR[this.direction][0]&&DIR[dir][1]===-DIR[this.direction][1])return false;
  this.queued=dir;return true;
 }
 spawn(type){
  const occupied=new Set([this.head,...this.trail,...this.packages,...Object.values(STATIONS)].map(p=>key(p.x,p.y)));
  const cells=[];
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
   if(!ROADS.has(key(x,y))||occupied.has(key(x,y))||y===START.y&&x>=START.x&&x<=START.x+2)continue;
   cells.push({x,y,type});
  }
  if(cells.length)this.packages.push(cells[Math.floor(this.rng()*cells.length)]);
 }
 crash(why){
  const lost=this.cargo.length;this.crashes++;this.crashUntil=this.elapsed+this.c.crashMs;
  this.resetSnake();this.moveAt=this.crashUntil+this.c.stepMs;
  return {kind:'crash',why,lost};
 }
 step(){
  if(this.queued){this.direction=this.queued;this.queued=null;}
  const [dx,dy]=DIR[this.direction],n={x:this.head.x+dx,y:this.head.y+dy};
  if(!open(n.x,n.y))return [this.crash(n.x<0||n.x>=COLS||n.y<0||n.y>=ROWS?'撞到边界':'撞到障碍')];
  const pi=this.packages.findIndex(p=>same(p,n)),pick=pi>=0&&this.cargo.length<this.c.capacity;
  const blocking=pick?this.trail:this.trail.slice(0,-1);
  if(blocking.some(p=>same(p,n)))return [this.crash('撞到自己的尾巴')];
  const events=[];
  if(pick){
   const type=this.packages.splice(pi,1)[0].type;this.cargo.push(type);events.push({kind:'pick',type});
  }else if(pi>=0){this.skids++;events.push({kind:'full'});}
  this.trail=[this.head,...this.trail];this.head=n;
  const type=TYPES.find(t=>same(STATIONS[t],n));
  if(type){
   const count=this.cargo.filter(t=>t===type).length;
   if(count){
    const add=points(count,this.c);this.score+=add;this.delivered+=count;this.maxBatch=Math.max(count,this.maxBatch);
    this.cargo=this.cargo.filter(t=>t!==type);events.push({kind:'deliver',type,count,add});
   }else events.push({kind:'empty',type});
  }
  this.trail.length=Math.min(this.cargo.length,this.trail.length);
  for(const t of TYPES)if(this.packages.filter(p=>p.type===t).length<this.c.packagesPerType)this.spawn(t);
  return events;
 }
 advance(delta){
  if(this.end||!Number.isFinite(delta)||delta<=0)return [];
  const target=Math.min(this.c.durationMs,this.elapsed+delta),events=[];
  while(this.moveAt<=target&&this.moveAt<this.c.durationMs){
   this.elapsed=this.moveAt;this.moveAt+=this.c.stepMs;events.push(...this.step());
  }
  this.elapsed=target;
  if(target===this.c.durationMs){this.end=true;events.push({kind:'end'});}
  return events;
 }
}
