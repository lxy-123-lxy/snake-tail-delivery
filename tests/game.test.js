import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG, Delivery, points} from '../game.js';
import {COLS,MAP,STATIONS,START,INTRO,key,open,reachable,DIR} from '../map.js';
const route=[['right',5],['up',2],['left',1],['up',4],['left',1],['up',8],['left',4],['up',2],['right',11],['down',12],['left',1]];
const start=()=>new Delivery({seed:42});
test('connected roads, accessible stations and valid initial packages',()=>{
 for(const station of Object.values(STATIONS)){
  assert.equal(reachable(station).size,MAP.join('').replaceAll('#','').length);
  assert(Object.values(DIR).filter(([dx,dy])=>open(station.x+dx,station.y+dy)).length>=2);
 }
 assert(INTRO.every(p=>open(p.x,p.y)));
 assert(MAP.every(r=>r.length===COLS));
});
test('one turn per step, only empty snake may reverse',()=>{
 const g=start();
 assert(g.turn('left'));assert(!g.turn('down'));assert(!g.turn('__proto__'));
 g.advance(CONFIG.stepMs);assert.equal(g.direction,'left');
 g.cargo=['blue'];assert(!g.turn('right'));assert(g.turn('up'));assert(!g.turn('down'));
});
test('collect both types, deliver only matching cargo and batch precisely',()=>{
 assert.deepEqual([0,1,2,3,6].map(n=>points(n)),[0,10,25,40,85]);
 const g=start();g.packages=INTRO.map(p=>({...p}));
 g.spawn=()=>{};const results=[];
 for(const [d,n] of route){g.turn(d);for(let i=0;i<n;i++){
  for(const e of g.advance(CONFIG.stepMs))if(e.kind==='deliver'){results.push({...e,cargo:[...g.cargo]});}
 }}
 assert.deepEqual(results,[{kind:'deliver',type:'blue',count:2,add:25,cargo:['orange']},{kind:'deliver',type:'orange',count:1,add:10,cargo:[]}]);
 assert.equal(g.score,35);assert.equal(g.delivered,3);assert.equal(g.maxBatch,2);
 assert.equal(g.trail.length,0);
});
test('full capacity leaves new cargo on the ground',()=>{
 const g=start();g.cargo=Array(6).fill('orange');g.head={x:4,y:18};g.trail=[];
 const ev=g.advance(CONFIG.stepMs);
 assert(ev.some(e=>e.kind==='full'));assert.equal(g.cargo.length,6);assert(g.packages.some(p=>p.x===5&&p.y===18));
});
test('wall, obstacle and body collisions keep delivered points and active timer',()=>{
 const setups=[
  {head:{x:14,y:0},direction:'right',trail:[],why:'撞到边界'},
  {head:{x:7,y:3},direction:'right',trail:[],why:'撞到障碍'},
  {head:{x:5,y:8},direction:'right',trail:[{x:5,y:7},{x:6,y:7},{x:6,y:8},{x:7,y:8}],why:'撞到自己的尾巴'}
 ];
 for(const {why,...x} of setups){const g=start();Object.assign(g,x,{score:25,delivered:2,cargo:['blue','blue','orange','blue']});
 const once=g.advance(CONFIG.stepMs);
 assert.deepEqual(once,[{kind:'crash',why,lost:4}]);assert.deepEqual(g.head,START);
 assert.equal(g.score,25);assert.equal(g.cargo.length,0);assert.equal(g.elapsed,CONFIG.stepMs);assert.equal(g.delivered,2);
 assert(!g.turn('up'));g.advance(CONFIG.crashMs+CONFIG.stepMs);assert.equal(g.head.x,START.x+1);
 }
});
test('connected respawns never overwrite dynamic or reserved cells across 200 seeds',()=>{
 for(let seed=0;seed<200;seed++){const g=new Delivery({seed});g.trail=[{x:4,y:18},{x:5,y:17}];
 for(let i=0;i<15;i++)g.spawn(i%2?'blue':'orange');
 const ks=g.packages.map(p=>key(p.x,p.y));assert.equal(ks.length,new Set(ks).size);
 assert(g.packages.every(p=>reachable(STATIONS[p.type]).has(key(p.x,p.y))));
 assert(!g.packages.some(p=>[g.head,...g.trail,...Object.values(STATIONS)].some(b=>key(p.x,p.y)===key(b.x,b.y))));
 }
});
test('active timer ends once at 180 seconds, restarts fresh',()=>{
 const g=start();assert(!g.advance(179999).some(e=>e.kind==='end'));assert(!g.end);
 assert.deepEqual(g.advance(1),[{kind:'end'}]);assert(g.end);assert.equal(g.elapsed,180000);assert.deepEqual(g.advance(1000),[]);
 assert.equal(start().elapsed,0);assert.equal(start().crashes,0);
});
